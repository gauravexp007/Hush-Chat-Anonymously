"""Public clubs: browse, join, approve requests."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from ..db import get_db
from ..models import Membership, Room, User
from ..realtime import hub
from ..security import current_user
from ..serialize import room_payload, room_members

router = APIRouter(prefix="/api/clubs", tags=["clubs"])


async def club_or_404(db: AsyncSession, room_id: str) -> Room:
    room = await db.get(Room, room_id)
    if not room or room.kind != "club":
        raise HTTPException(status_code=404, detail="Club not found.")
    return room


async def my_membership(db: AsyncSession, room_id: str, user_id: str) -> Membership | None:
    return (
        await db.execute(
            select(Membership).where(Membership.room_id == room_id, Membership.user_id == user_id)
        )
    ).scalar_one_or_none()


@router.get("")
async def browse(
    q: str = "",
    user: User = Depends(current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    stmt = select(Room).where(Room.kind == "club").order_by(Room.created_at)
    if q.strip():
        stmt = stmt.where(Room.name.ilike(f"%{q.strip()}%"))
    rooms = (await db.execute(stmt.limit(60))).scalars().all()
    counts = dict(
        (
            await db.execute(
                select(Membership.room_id, func.count(Membership.id))
                .where(Membership.status == "active")
                .group_by(Membership.room_id)
            )
        ).all()
    )
    mine = {
        row.room_id: row
        for row in (
            await db.execute(select(Membership).where(Membership.user_id == user.id))
        ).scalars().all()
    }
    out = []
    for room in rooms:
        membership = mine.get(room.id)
        out.append(
            {
                "id": room.id,
                "name": room.name,
                "topic": room.topic,
                "memberCount": int(counts.get(room.id, 0)),
                "openJoin": room.open_join,
                "joined": bool(membership and membership.status == "active"),
                "pending": bool(membership and membership.status == "pending"),
                "role": membership.role if membership and membership.status == "active" else None,
                "people": (await room_members(db, room.id))[:4],
                "createdAt": room.created_at,
            }
        )
    return {"clubs": out}


@router.post("/{room_id}/join")
async def join(
    room_id: str, user: User = Depends(current_user), db: AsyncSession = Depends(get_db)
) -> dict:
    room = await club_or_404(db, room_id)
    membership = await my_membership(db, room_id, user.id)
    if membership and membership.status == "banned":
        raise HTTPException(status_code=403, detail="You are banned from this club.")
    if membership and membership.status in {"active", "pending"}:
        return {"status": membership.status}
    if not room.open_join:
        if membership:
            membership.status = "pending"
        else:
            db.add(Membership(room_id=room_id, user_id=user.id, role="member", status="pending"))
        await db.commit()
        for host_id in [
            row.user_id
            for row in (
                await db.execute(
                    select(Membership).where(
                        Membership.room_id == room_id, Membership.role.in_(["creator", "moderator"])
                    )
                )
            ).scalars().all()
        ]:
            await hub.to_user(host_id, {"type": "join_request", "roomId": room_id})
        return {"status": "pending"}
    if membership:
        membership.status = "active"
        membership.role = "member"
    else:
        db.add(Membership(room_id=room_id, user_id=user.id, role="member", status="active"))
    await db.commit()
    return {"status": "active"}


@router.get("/{room_id}/requests")
async def requests_list(
    room_id: str, user: User = Depends(current_user), db: AsyncSession = Depends(get_db)
) -> dict:
    mine = await my_membership(db, room_id, user.id)
    if not mine or mine.role not in {"creator", "moderator"}:
        raise HTTPException(status_code=403, detail="Only hosts and mods see requests.")
    rows = (
        await db.execute(
            select(User, Membership.joined_at)
            .join(Membership, Membership.user_id == User.id)
            .where(Membership.room_id == room_id, Membership.status == "pending")
        )
    ).all()
    return {
        "requests": [
            {"id": u.id, "mask": u.mask, "color": u.color, "at": at} for u, at in rows
        ]
    }


@router.post("/{room_id}/requests/{target_id}/{action}")
async def decide(
    room_id: str,
    target_id: str,
    action: str,
    user: User = Depends(current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    mine = await my_membership(db, room_id, user.id)
    if not mine or mine.role not in {"creator", "moderator"}:
        raise HTTPException(status_code=403, detail="Only hosts and mods decide this.")
    target = await my_membership(db, room_id, target_id)
    if not target or target.status != "pending":
        raise HTTPException(status_code=404, detail="No request from that mask.")
    if action == "approve":
        target.status = "active"
        await db.commit()
        await hub.to_user(target_id, {"type": "join_approved", "roomId": room_id})
    elif action == "deny":
        await db.delete(target)
        await db.commit()
    else:
        raise HTTPException(status_code=422, detail="Unknown action.")
    return {"ok": True}


@router.get("/{room_id}/detail")
async def detail(
    room_id: str, user: User = Depends(current_user), db: AsyncSession = Depends(get_db)
) -> dict:
    room = await club_or_404(db, room_id)
    membership = await my_membership(db, room_id, user.id)
    if not membership:
        raise HTTPException(status_code=403, detail="Join this club first.")
    return {"room": await room_payload(db, room, membership), "people": await room_members(db, room_id)}
