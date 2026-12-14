"""Rooms, messages, reactions, moderation."""

from __future__ import annotations

import secrets
import time

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from .. import cloud
from ..db import get_db
from ..models import Block, Membership, Message, Reaction, Report, Room, User
from ..realtime import hub
from ..security import current_user, limiter
from ..serialize import (
    blocked_ids,
    message_payload,
    messages_payload,
    person_out,
    reactions_for,
    room_members,
    room_payload,
    rooms_for_user,
)

router = APIRouter(prefix="/api/rooms", tags=["rooms"])

CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


def make_code() -> str:
    return "".join(secrets.choice(CODE_ALPHABET) for _ in range(8))


class CreateIn(BaseModel):
    name: str = Field(min_length=2, max_length=60)
    kind: str = "room"
    topic: str = Field(default="", max_length=200)
    approval: bool = False
    lifetime: str = "permanent"


class JoinIn(BaseModel):
    code: str = Field(min_length=4, max_length=12)
    nickname: str = Field(default="", max_length=24)


class NicknameIn(BaseModel):
    nickname: str = Field(min_length=1, max_length=24)


class MessageIn(BaseModel):
    body: str = Field(min_length=1, max_length=4000)
    kind: str = "text"
    replyToId: str | None = None


class ReactionIn(BaseModel):
    emoji: str = Field(min_length=1, max_length=24)


class ReportIn(BaseModel):
    userId: str | None = None
    messageId: str | None = None
    reason: str = Field(default="", max_length=400)


async def member(db: AsyncSession, room_id: str, user_id: str, active: bool = True) -> Membership:
    row = (
        await db.execute(
            select(Membership).where(
                Membership.room_id == room_id, Membership.user_id == user_id
            )
        )
    ).scalar_one_or_none()
    if not row or (active and row.status != "active"):
        raise HTTPException(status_code=403, detail="You are not in this room.")
    return row


async def room_or_404(db: AsyncSession, room_id: str) -> Room:
    room = await db.get(Room, room_id)
    if not room:
        raise HTTPException(status_code=404, detail="Room not found.")
    return room


def kept(room: Room) -> bool:
    """True when the room is kept and so belongs in the cloud database."""
    return room.lifetime == "permanent" and room.disbanded_at is None


def mirror_room(room: Room) -> None:
    if not kept(room):
        return
    cloud.push(
        cloud.save_room,
        room.id,
        {
            "id": room.id,
            "name": room.name,
            "kind": room.kind,
            "code": room.code,
            "topic": room.topic,
            "ownerId": room.owner_id,
            "createdAt": room.created_at,
            "lifetime": room.lifetime,
        },
    )


def mirror_message(room: Room, message: Message) -> None:
    if not kept(room):
        return
    cloud.push(
        cloud.save_message,
        room.id,
        message.id,
        {
            "id": message.id,
            "authorId": message.user_id,
            "kind": message.kind,
            "body": message.body,
            "sentAt": message.created_at,
            "replyToId": message.reply_to_id,
        },
    )


def mirror_member(room: Room, membership: Membership) -> None:
    if not kept(room):
        return
    cloud.push(
        cloud.save_member,
        room.id,
        membership.user_id,
        {
            "userId": membership.user_id,
            "role": membership.role,
            "nickname": membership.nickname or "",
            "status": membership.status,
            "joinedAt": membership.joined_at,
            "mutedUntil": membership.muted_until,
        },
    )


async def broadcast_message(
    db: AsyncSession, message: Message, author: User, nickname: str = ""
) -> None:
    await hub.broadcast(
        message.room_id,
        {
            "type": "message",
            "roomId": message.room_id,
            "message": message_payload(message),
            "author": person_out(author, online=True, nickname=nickname or ""),
        },
    )


@router.get("")
async def list_rooms(user: User = Depends(current_user), db: AsyncSession = Depends(get_db)) -> dict:
    return {"rooms": await rooms_for_user(db, user.id)}


@router.post("")
async def create_room(
    body: CreateIn, user: User = Depends(current_user), db: AsyncSession = Depends(get_db)
) -> dict:
    if not limiter.allow(f"create:{user.id}", 6, 3600):
        raise HTTPException(status_code=429, detail="That is a lot of rooms. Try again later.")
    kind = "club" if body.kind == "club" else "room"
    code = make_code()
    while (
        await db.execute(select(Room).where(Room.code == code))
    ).scalar_one_or_none():
        code = make_code()
    room = Room(
        name=body.name.strip(),
        kind=kind,
        lifetime="temporary" if body.lifetime == "temporary" else "permanent",
        code=code,
        topic=body.topic.strip(),
        owner_id=user.id,
        open_join=kind == "club" and not body.approval,
    )
    db.add(room)
    await db.flush()
    membership = Membership(room_id=room.id, user_id=user.id, role="creator", status="active")
    db.add(membership)
    await db.commit()
    mirror_room(room)
    mirror_member(room, membership)
    return {"room": await room_payload(db, room, membership), "roomId": room.id}


@router.post("/join")
async def join_room(
    body: JoinIn, user: User = Depends(current_user), db: AsyncSession = Depends(get_db)
) -> dict:
    code = body.code.strip().upper()
    nickname = " ".join(body.nickname.split())[:24]
    room = (await db.execute(select(Room).where(Room.code == code))).scalar_one_or_none()
    if not room or room.disbanded_at is not None:
        raise HTTPException(status_code=404, detail="No room has that code.")
    existing = (
        await db.execute(
            select(Membership).where(Membership.room_id == room.id, Membership.user_id == user.id)
        )
    ).scalar_one_or_none()
    if existing and existing.status == "banned":
        raise HTTPException(status_code=403, detail="You cannot rejoin this room.")
    # A club that asks first puts the new person in a waiting list.
    waiting = room.kind == "club" and not room.open_join
    if existing:
        if existing.status == "active":
            if nickname:
                existing.nickname = nickname
                await db.commit()
            return {
                "room": await room_payload(db, room, existing),
                "roomId": room.id,
                "status": "active",
            }
        existing.status = "pending" if waiting else "active"
        existing.role = "member"
        if nickname:
            existing.nickname = nickname
    else:
        db.add(
            Membership(
                room_id=room.id,
                user_id=user.id,
                role="member",
                nickname=nickname,
                status="pending" if waiting else "active",
            )
        )
    await db.commit()
    membership = await member(db, room.id, user.id, active=False)
    mirror_member(room, membership)
    if waiting:
        hosts = (
            await db.execute(
                select(Membership.user_id).where(
                    Membership.room_id == room.id,
                    Membership.role.in_(["creator", "moderator"]),
                )
            )
        ).scalars().all()
        for host_id in hosts:
            await hub.to_user(host_id, {"type": "join_request", "roomId": room.id})
        return {
            "room": await room_payload(db, room, membership),
            "roomId": room.id,
            "status": "pending",
        }
    system = Message(
        room_id=room.id,
        user_id=None,
        kind="system",
        body=f"{membership.nickname or user.mask} joined the room.",
    )
    db.add(system)
    await db.commit()
    await db.refresh(system)
    mirror_message(room, system)
    await hub.broadcast(room.id, {"type": "system", "roomId": room.id, "message": message_payload(system)})
    return {"room": await room_payload(db, room, membership), "roomId": room.id, "status": "active"}


@router.get("/{room_id}")
async def room_detail(
    room_id: str, user: User = Depends(current_user), db: AsyncSession = Depends(get_db)
) -> dict:
    room = await room_or_404(db, room_id)
    mine = await member(db, room_id, user.id)
    return {
        "room": await room_payload(db, room, mine),
        "people": await room_members(db, room_id),
        "typingUserIds": hub.typing_users(room_id),
        "muted": mine.muted_until > int(time.time() * 1000),
    }


@router.get("/{room_id}/messages")
async def list_messages(
    room_id: str,
    before: int | None = None,
    limit: int = 60,
    user: User = Depends(current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    await member(db, room_id, user.id)
    limit = max(1, min(limit, 100))
    stmt = select(Message).where(Message.room_id == room_id)
    if before:
        stmt = stmt.where(Message.created_at < before)
    rows = (
        await db.execute(stmt.order_by(Message.created_at.desc()).limit(limit + 1))
    ).scalars().all()
    has_more = len(rows) > limit
    rows = list(reversed(rows[:limit]))
    return {
        "messages": await messages_payload(db, rows, user.id),
        "hasMore": has_more,
        "people": await room_members(db, room_id),
    }


@router.post("/{room_id}/messages")
async def send_message(
    room_id: str,
    body: MessageIn,
    user: User = Depends(current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    mine = await member(db, room_id, user.id)
    if mine.muted_until > int(time.time() * 1000):
        raise HTTPException(status_code=403, detail="You are muted in this room.")
    if not limiter.allow(f"msg:{user.id}", 15, 10):
        raise HTTPException(status_code=429, detail="Slow down a little.")
    text = body.body.strip()
    if not text:
        raise HTTPException(status_code=422, detail="Write something first.")
    kind = body.kind if body.kind in {"text", "sticker", "image"} else "text"
    reply_id = None
    if body.replyToId:
        parent = await db.get(Message, body.replyToId)
        if parent and parent.room_id == room_id:
            reply_id = parent.id
    message = Message(
        room_id=room_id,
        user_id=user.id,
        kind=kind,
        body=text,
        reply_to_id=reply_id,
    )
    db.add(message)
    mine.last_read_at = int(time.time() * 1000)
    await db.commit()
    await db.refresh(message)
    room = await room_or_404(db, room_id)
    mirror_message(room, message)
    await broadcast_message(db, message, user, mine.nickname or "")
    return {"message": message_payload(message)}


@router.delete("/{room_id}/messages/{message_id}")
async def delete_message(
    room_id: str,
    message_id: str,
    user: User = Depends(current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    mine = await member(db, room_id, user.id)
    message = await db.get(Message, message_id)
    if not message or message.room_id != room_id:
        raise HTTPException(status_code=404, detail="Message not found.")
    if message.user_id != user.id and mine.role not in {"creator", "moderator"}:
        raise HTTPException(status_code=403, detail="You can delete your own messages only.")
    room = await room_or_404(db, room_id)
    if kept(room):
        cloud.push(cloud.delete_message, room_id, message_id)
    await db.delete(message)
    await db.commit()
    await hub.broadcast(room_id, {"type": "message_deleted", "roomId": room_id, "messageId": message_id})
    return {"ok": True}


@router.post("/{room_id}/messages/{message_id}/reactions")
async def toggle_reaction(
    room_id: str,
    message_id: str,
    body: ReactionIn,
    user: User = Depends(current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    await member(db, room_id, user.id)
    message = await db.get(Message, message_id)
    if not message or message.room_id != room_id:
        raise HTTPException(status_code=404, detail="Message not found.")
    existing = (
        await db.execute(
            select(Reaction).where(
                Reaction.message_id == message_id,
                Reaction.user_id == user.id,
                Reaction.emoji == body.emoji,
            )
        )
    ).scalar_one_or_none()
    if existing:
        await db.delete(existing)
    else:
        db.add(Reaction(message_id=message_id, user_id=user.id, emoji=body.emoji))
    await db.commit()
    reactions = (await reactions_for(db, [message_id], user.id)).get(message_id, [])
    await hub.broadcast(
        room_id,
        {"type": "reactions", "roomId": room_id, "messageId": message_id, "reactions": reactions},
    )
    return {"reactions": reactions}


@router.post("/{room_id}/nickname")
async def set_nickname(
    room_id: str,
    body: NicknameIn,
    user: User = Depends(current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    """Choose the name other people in this room see."""
    room = await room_or_404(db, room_id)
    mine = await member(db, room_id, user.id, active=False)
    name = " ".join(body.nickname.split())[:24]
    if not name:
        raise HTTPException(status_code=422, detail="Write a name first.")
    mine.nickname = name
    await db.commit()
    mirror_member(room, mine)
    await hub.broadcast(
        room_id,
        {"type": "members_changed", "roomId": room_id, "action": "nickname", "userId": user.id},
    )
    return {"nickname": name}


@router.post("/{room_id}/read")
async def mark_read(
    room_id: str, user: User = Depends(current_user), db: AsyncSession = Depends(get_db)
) -> dict:
    mine = await member(db, room_id, user.id)
    mine.last_read_at = int(time.time() * 1000)
    await db.commit()
    return {"ok": True}


@router.get("/{room_id}/search")
async def search_messages(
    room_id: str,
    q: str,
    user: User = Depends(current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    await member(db, room_id, user.id)
    term = q.strip()
    if not term:
        return {"messageIds": []}
    rows = (
        await db.execute(
            select(Message.id)
            .where(Message.room_id == room_id, Message.body.ilike(f"%{term}%"))
            .order_by(Message.created_at.desc())
            .limit(50)
        )
    ).scalars().all()
    return {"messageIds": list(rows)}


@router.post("/{room_id}/leave")
async def leave_room(
    room_id: str, user: User = Depends(current_user), db: AsyncSession = Depends(get_db)
) -> dict:
    mine = await member(db, room_id, user.id)
    room = await room_or_404(db, room_id)
    await db.delete(mine)
    await db.commit()
    if kept(room):
        cloud.push(cloud.delete_member, room_id, user.id)
    await hub.broadcast(room_id, {"type": "member_left", "roomId": room_id, "userId": user.id})
    return {"ok": True}


@router.post("/{room_id}/disband")
async def disband_room(
    room_id: str, user: User = Depends(current_user), db: AsyncSession = Depends(get_db)
) -> dict:
    """End a room: drop its messages and remove its copy from the cloud."""
    room = await room_or_404(db, room_id)
    mine = await member(db, room_id, user.id)
    if mine.role != "creator":
        raise HTTPException(status_code=403, detail="Only the host can end this room.")
    await db.execute(delete(Message).where(Message.room_id == room_id))
    room.disbanded_at = int(time.time() * 1000)
    await db.commit()
    cloud.push(cloud.purge_room, room_id)
    await hub.broadcast(room_id, {"type": "room_disbanded", "roomId": room_id})
    return {"ok": True}


@router.post("/{room_id}/members/{target_id}/{action}")
async def moderate_member(
    room_id: str,
    target_id: str,
    action: str,
    user: User = Depends(current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    mine = await member(db, room_id, user.id)
    if mine.role not in {"creator", "moderator"}:
        raise HTTPException(status_code=403, detail="Only hosts and mods can do that.")
    room = await room_or_404(db, room_id)
    target = await member(db, room_id, target_id, active=False)
    if target.role == "creator":
        raise HTTPException(status_code=403, detail="The host cannot be removed.")
    if action == "mute":
        target.muted_until = int(time.time() * 1000) + 15 * 60 * 1000
    elif action == "unmute":
        target.muted_until = 0
    elif action == "kick":
        await db.delete(target)
    elif action == "ban":
        target.status = "banned"
        target.muted_until = 0
    elif action == "unban":
        target.status = "active"
    else:
        raise HTTPException(status_code=422, detail="Unknown action.")
    await db.commit()
    if kept(room):
        if action == "kick":
            cloud.push(cloud.delete_member, room_id, target_id)
        else:
            mirror_member(room, target)
    await hub.broadcast(
        room_id, {"type": "members_changed", "roomId": room_id, "action": action, "userId": target_id}
    )
    return {"ok": True, "people": await room_members(db, room_id)}


@router.post("/{room_id}/report")
async def report(
    room_id: str,
    body: ReportIn,
    user: User = Depends(current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    await member(db, room_id, user.id)
    db.add(
        Report(
            reporter_id=user.id,
            room_id=room_id,
            message_id=body.messageId,
            target_id=body.userId,
            reason=body.reason.strip()[:400],
        )
    )
    await db.commit()
    return {"ok": True}


@router.post("/{room_id}/block/{target_id}")
async def block_user(
    room_id: str,
    target_id: str,
    user: User = Depends(current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    await member(db, room_id, user.id)
    if target_id == user.id:
        raise HTTPException(status_code=422, detail="You cannot block yourself.")
    existing = (
        await db.execute(
            select(Block).where(Block.blocker_id == user.id, Block.blocked_id == target_id)
        )
    ).scalar_one_or_none()
    if not existing:
        db.add(Block(blocker_id=user.id, blocked_id=target_id))
        await db.commit()
    return {"blocked": list(await blocked_ids(db, user.id))}


@router.delete("/{room_id}/block/{target_id}")
async def unblock_user(
    room_id: str,
    target_id: str,
    user: User = Depends(current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    row = (
        await db.execute(
            select(Block).where(Block.blocker_id == user.id, Block.blocked_id == target_id)
        )
    ).scalar_one_or_none()
    if row:
        await db.delete(row)
        await db.commit()
    return {"blocked": list(await blocked_ids(db, user.id))}
