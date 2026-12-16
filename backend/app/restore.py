"""Rebuild the local database from the Firebase copy.

A free web host has no disk, so the local database file starts empty after each
restart. Every write already goes to Firebase. This module reads the Firebase
copy back at startup: accounts, rooms, members and messages. Rows that are
already here are left alone, so a restart with a disk changes nothing.
"""

from __future__ import annotations

import logging

from sqlalchemy import select

from . import cloud
from .db import SessionLocal
from .models import Membership, Message, Room, User, now_ms

LOG = logging.getLogger("hush.restore")


async def restore_from_cloud() -> int:
    """Copy the Firebase data into the local database. Returns rows added."""
    if not cloud.enabled():
        return 0
    try:
        data = await cloud.load_all()
    except Exception as exc:  # a restart must not fail because of the copy
        LOG.warning("restore skipped: %s", exc)
        return 0

    users = data.get("users") or {}
    rooms = data.get("rooms") or {}
    if not isinstance(users, dict) or not isinstance(rooms, dict):
        return 0
    if not users and not rooms:
        return 0

    added = 0
    async with SessionLocal() as db:
        have = set((await db.execute(select(User.id))).scalars().all())
        names = set((await db.execute(select(User.username))).scalars().all())
        mails = {m for m in (await db.execute(select(User.email))).scalars().all() if m}
        phones = {p for p in (await db.execute(select(User.phone))).scalars().all() if p}

        for user_id, raw in users.items():
            if user_id in have or not isinstance(raw, dict):
                continue
            name = str(raw.get("username") or "")[:24]
            mail = str(raw.get("email") or "")[:254] or None
            phone = str(raw.get("phone") or "")[:20] or None
            digest = str(raw.get("passwordHash") or "")
            if not name or not digest or (not mail and not phone):
                continue
            if name in names or (mail and mail in mails) or (phone and phone in phones):
                continue
            db.add(
                User(
                    id=user_id,
                    username=name,
                    email=mail,
                    phone=phone,
                    password_hash=digest,
                    mask=str(raw.get("mask") or "quiet-otter-10")[:40],
                    color=str(raw.get("color") or "#C6F24E")[:9],
                    theme=str(raw.get("theme") or "midnight")[:20],
                    wallpaper=str(raw.get("wallpaper") or "plain")[:20],
                    nickname=str(raw.get("nickname") or "")[:24],
                    nickname_mode="ask" if raw.get("nicknameMode") == "ask" else "default",
                    created_at=int(raw.get("createdAt") or now_ms()),
                )
            )
            have.add(user_id)
            names.add(name)
            if mail:
                mails.add(mail)
            if phone:
                phones.add(phone)
            added += 1
        await db.flush()

        have_rooms = set((await db.execute(select(Room.id))).scalars().all())
        codes = set((await db.execute(select(Room.code).where(Room.code.isnot(None)))).scalars().all())

        for room_id, raw in rooms.items():
            if room_id in have_rooms or not isinstance(raw, dict):
                continue
            meta = raw.get("meta") or {}
            owner = str(meta.get("ownerId") or "")
            if not owner or not await db.get(User, owner):
                continue
            code = meta.get("code")
            if code and code in codes:
                code = None
            db.add(
                Room(
                    id=room_id,
                    name=str(meta.get("name") or "untitled")[:60],
                    kind=str(meta.get("kind") or "room")[:8],
                    lifetime=str(meta.get("lifetime") or "permanent")[:12],
                    code=code,
                    topic=str(meta.get("topic") or "")[:200],
                    owner_id=owner,
                    created_at=int(meta.get("createdAt") or now_ms()),
                )
            )
            if code:
                codes.add(code)
            have_rooms.add(room_id)
            added += 1
        await db.flush()

        pairs = set(
            (
                await db.execute(select(Membership.room_id, Membership.user_id))
            ).all()
        )
        for room_id, raw in rooms.items():
            if room_id not in have_rooms or not isinstance(raw, dict):
                continue
            members = raw.get("members") or {}
            if not isinstance(members, dict):
                continue
            for user_id, mem in members.items():
                if (room_id, user_id) in pairs or not isinstance(mem, dict):
                    continue
                if not await db.get(User, user_id):
                    continue
                db.add(
                    Membership(
                        room_id=room_id,
                        user_id=user_id,
                        role=str(mem.get("role") or "member")[:10],
                        nickname=str(mem.get("nickname") or "")[:24],
                        status=str(mem.get("status") or "active")[:10],
                        joined_at=int(mem.get("joinedAt") or now_ms()),
                        muted_until=int(mem.get("mutedUntil") or 0),
                    )
                )
                pairs.add((room_id, user_id))
                added += 1
        await db.flush()

        seen = set((await db.execute(select(Message.id))).scalars().all())
        for room_id, raw in rooms.items():
            if room_id not in have_rooms or not isinstance(raw, dict):
                continue
            messages = raw.get("messages") or {}
            if not isinstance(messages, dict):
                continue
            for message_id, msg in messages.items():
                if message_id in seen or not isinstance(msg, dict):
                    continue
                author = msg.get("authorId")
                if author and not await db.get(User, author):
                    author = None
                db.add(
                    Message(
                        id=message_id,
                        room_id=room_id,
                        user_id=author,
                        kind=str(msg.get("kind") or "text")[:10],
                        body=str(msg.get("body") or "")[:4000],
                        reply_to_id=(str(msg["replyToId"])[:32] if msg.get("replyToId") else None),
                        created_at=int(msg.get("sentAt") or now_ms()),
                    )
                )
                seen.add(message_id)
                added += 1

        await db.commit()

    if added:
        LOG.info("restored %s rows from firebase", added)
    return added
