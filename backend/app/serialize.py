"""Shape rows for the client. All ids are strings, all times are epoch ms."""

from __future__ import annotations

from collections import defaultdict

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from .models import Block, Membership, Message, Reaction, Room, User
from .realtime import hub


def person_out(user: User, role: str = "member", online: bool = False, nickname: str = "") -> dict:
    return {
        "id": user.id,
        "mask": user.mask,
        "nickname": nickname,
        "color": user.color,
        "role": role,
        "online": online,
    }


async def blocked_ids(db: AsyncSession, me_id: str) -> set[str]:
    rows = (
        await db.execute(
            select(Block.blocker_id, Block.blocked_id).where(
                (Block.blocker_id == me_id) | (Block.blocked_id == me_id)
            )
        )
    ).all()
    out: set[str] = set()
    for a, b in rows:
        out.add(b if a == me_id else a)
    return out


async def room_members(db: AsyncSession, room_id: str, include_pending: bool = False) -> list[dict]:
    stmt = (
        select(User, Membership.role, Membership.status, Membership.nickname)
        .join(Membership, Membership.user_id == User.id)
        .where(Membership.room_id == room_id)
    )
    if not include_pending:
        stmt = stmt.where(Membership.status == "active")
    stmt = stmt.order_by(Membership.joined_at)
    rows = (await db.execute(stmt)).all()
    return [
        {
            **person_out(user, role, hub.online(user.id), nickname),
            "status": status,
            "joinedAt": 0,
        }
        for user, role, status, nickname in rows
    ]


async def reactions_for(db: AsyncSession, message_ids: list[str], me_id: str) -> dict[str, list[dict]]:
    if not message_ids:
        return {}
    rows = (
        await db.execute(
            select(Reaction.message_id, Reaction.emoji, Reaction.user_id).where(
                Reaction.message_id.in_(message_ids)
            )
        )
    ).all()
    grouped: dict[str, dict[str, dict]] = defaultdict(dict)
    for message_id, emoji, user_id in rows:
        slot = grouped[message_id].setdefault(emoji, {"emoji": emoji, "count": 0, "mine": False})
        slot["count"] += 1
        if user_id == me_id:
            slot["mine"] = True
    return {mid: list(items.values()) for mid, items in grouped.items()}


async def messages_payload(db: AsyncSession, messages: list[Message], me_id: str) -> list[dict]:
    if not messages:
        return []
    hidden = await blocked_ids(db, me_id)
    ids = [m.id for m in messages]
    reactions = await reactions_for(db, ids, me_id)
    payload = []
    for m in messages:
        if m.user_id in hidden:
            continue
        payload.append(
            {
                "id": m.id,
                "authorId": m.user_id,
                "kind": m.kind,
                "body": m.body,
                "sentAt": m.created_at,
                "replyToId": m.reply_to_id,
                "reactions": reactions.get(m.id, []),
            }
        )
    return payload


def message_payload(message: Message, reactions: list[dict] | None = None) -> dict:
    return {
        "id": message.id,
        "authorId": message.user_id,
        "kind": message.kind,
        "body": message.body,
        "sentAt": message.created_at,
        "replyToId": message.reply_to_id,
        "reactions": reactions or [],
        "fresh": True,
    }


async def room_payload(db: AsyncSession, room: Room, membership: Membership) -> dict:
    last = (
        await db.execute(
            select(Message).where(Message.room_id == room.id).order_by(Message.created_at.desc()).limit(1)
        )
    ).scalar_one_or_none()
    author_mask = ""
    if last and last.user_id:
        author = await db.get(User, last.user_id)
        author_mask = author.mask if author else "someone"
    unread = (
        await db.execute(
            select(func.count(Message.id)).where(
                Message.room_id == room.id,
                Message.created_at > membership.last_read_at,
                Message.user_id != membership.user_id,
            )
        )
    ).scalar_one()
    member_count = (
        await db.execute(
            select(func.count(Membership.id)).where(
                Membership.room_id == room.id, Membership.status == "active"
            )
        )
    ).scalar_one()
    last_line = ""
    if last:
        if last.kind == "sticker":
            last_line = f"{author_mask}: sent a sticker"
        elif last.kind == "image":
            last_line = f"{author_mask}: sent a picture"
        elif last.kind == "system":
            last_line = last.body
        else:
            last_line = f"{author_mask}: {last.body}" if author_mask else last.body
    return {
        "id": room.id,
        "name": room.name,
        "kind": room.kind,
        "lifetime": room.lifetime,
        "code": room.code,
        "topic": room.topic,
        "memberCount": member_count,
        "unread": int(unread or 0),
        "lastLine": last_line[:140],
        "lastAt": last.created_at if last else 0,
        "role": membership.role,
        "status": membership.status,
        "nickname": membership.nickname or "",
    }


async def rooms_for_user(db: AsyncSession, me_id: str) -> list[dict]:
    rows = (
        await db.execute(
            select(Room, Membership)
            .join(Membership, Membership.room_id == Room.id)
            .where(
                Membership.user_id == me_id,
                Membership.status == "active",
                Room.disbanded_at.is_(None),
            )
        )
    ).all()
    out = [await room_payload(db, room, membership) for room, membership in rows]
    out.sort(key=lambda r: r["lastAt"], reverse=True)
    return out
