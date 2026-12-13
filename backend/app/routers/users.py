"""Blocks, reports and the account wipe."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from .. import cloud
from ..db import get_db
from ..models import Block, Membership, Message, Reaction, Report, ResetToken, Room, Upload, User
from ..realtime import hub
from ..security import current_user
from ..serialize import blocked_ids, room_members

router = APIRouter(prefix="/api/me", tags=["me"])


@router.get("/blocks")
async def list_blocks(user: User = Depends(current_user), db: AsyncSession = Depends(get_db)) -> dict:
    ids = await blocked_ids(db, user.id)
    if not ids:
        return {"blocked": []}
    people = (await db.execute(select(User).where(User.id.in_(ids)))).scalars().all()
    return {"blocked": [{"id": u.id, "mask": u.mask, "color": u.color} for u in people]}


@router.post("/blocks/{target_id}")
async def block(
    target_id: str, user: User = Depends(current_user), db: AsyncSession = Depends(get_db)
) -> dict:
    if target_id == user.id:
        raise HTTPException(status_code=422, detail="You cannot block yourself.")
    if not await db.get(User, target_id):
        raise HTTPException(status_code=404, detail="Person not found.")
    existing = (
        await db.execute(
            select(Block).where(Block.blocker_id == user.id, Block.blocked_id == target_id)
        )
    ).scalar_one_or_none()
    if not existing:
        db.add(Block(blocker_id=user.id, blocked_id=target_id))
        await db.commit()
    return {"ok": True}


@router.delete("/blocks/{target_id}")
async def unblock(
    target_id: str, user: User = Depends(current_user), db: AsyncSession = Depends(get_db)
) -> dict:
    row = (
        await db.execute(
            select(Block).where(Block.blocker_id == user.id, Block.blocked_id == target_id)
        )
    ).scalar_one_or_none()
    if row:
        await db.delete(row)
        await db.commit()
    return {"ok": True}


class ReportIn(BaseModel):
    targetId: str | None = None
    roomId: str | None = None
    messageId: str | None = None
    reason: str = Field(default="", max_length=400)


@router.post("/report")
async def report(
    body: ReportIn, user: User = Depends(current_user), db: AsyncSession = Depends(get_db)
) -> dict:
    db.add(
        Report(
            reporter_id=user.id,
            room_id=body.roomId,
            message_id=body.messageId,
            target_id=body.targetId,
            reason=body.reason.strip()[:400],
        )
    )
    await db.commit()
    return {"ok": True}


@router.post("/wipe")
async def wipe(user: User = Depends(current_user), db: AsyncSession = Depends(get_db)) -> dict:
    """Leave every room, drop authored messages and close the account."""
    user_id = user.id
    rooms = (
        await db.execute(select(Membership.room_id).where(Membership.user_id == user.id))
    ).scalars().all()
    kept_rooms = set(
        (
            await db.execute(
                select(Room.id).where(Room.id.in_(rooms or [""]), Room.lifetime == "permanent")
            )
        ).scalars().all()
    )
    own = (
        await db.execute(select(Message.room_id, Message.id).where(Message.user_id == user.id))
    ).all()
    for room_id, message_id in own:
        if room_id in kept_rooms:
            cloud.push(cloud.delete_message, room_id, message_id)
    for room_id in rooms:
        if room_id in kept_rooms:
            cloud.push(cloud.delete_member, room_id, user.id)
    await db.execute(delete(Reaction).where(Reaction.user_id == user.id))
    await db.execute(delete(Message).where(Message.user_id == user.id))
    await db.execute(delete(Membership).where(Membership.user_id == user.id))
    await db.execute(delete(Block).where((Block.blocker_id == user.id) | (Block.blocked_id == user.id)))
    await db.execute(delete(ResetToken).where(ResetToken.user_id == user.id))
    await db.execute(delete(Upload).where(Upload.owner_id == user.id))
    await db.execute(delete(Report).where(Report.reporter_id == user.id))
    await db.delete(user)
    await db.commit()
    cloud.push(cloud.delete_user, user_id)
    for room_id in rooms:
        await hub.broadcast(room_id, {"type": "members_changed", "roomId": room_id, "action": "left"})
    return {"ok": True}


@router.get("/room/{room_id}/people")
async def people(
    room_id: str, user: User = Depends(current_user), db: AsyncSession = Depends(get_db)
) -> dict:
    return {"people": await room_members(db, room_id)}
