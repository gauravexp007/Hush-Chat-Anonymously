"""First-run demo. Three accounts and two clubs so a new install is not a
blank screen. Nothing here is a statistic or a claim, just a room to walk into."""

from __future__ import annotations

import time

from sqlalchemy import select

from .db import SessionLocal
from .models import Membership, Message, Reaction, Room, User
from .security import hash_password

DEMO = [
    ("host", "avery@localhost", "neat-gecko-11", "#FF8FA3", "creator"),
    ("inkfox", "rowan@localhost", "ink-fox-07", "#7FC8F8", "moderator"),
    ("panda", "jules@localhost", "loud-panda-19", "#FFC46B", "member"),
]
PASSWORD = "hush-demo-2026"


async def seed() -> None:
    async with SessionLocal() as db:
        if (await db.execute(select(User).limit(1))).scalar_one_or_none():
            return

        users: dict[str, User] = {}
        for username, email, mask, color, _role in DEMO:
            user = User(
                username=username,
                email=email,
                password_hash=hash_password(PASSWORD),
                mask=mask,
                color=color,
            )
            db.add(user)
            users[username] = user
        await db.flush()

        night = Room(
            name="night shift",
            kind="club",
            topic="for the people who are awake when the rest of the house is not.",
            owner_id=users["host"].id,
        )
        memes = Room(
            name="low effort memes",
            kind="club",
            topic="one image, no context, no explanation.",
            owner_id=users["inkfox"].id,
        )
        db.add_all([night, memes])
        await db.flush()

        for room in (night, memes):
            for username, *_rest in DEMO:
                role = "creator" if users[username].id == room.owner_id else "member"
                if room is night and username == "inkfox":
                    role = "moderator"
                db.add(
                    Membership(
                        room_id=room.id,
                        user_id=users[username].id,
                        role=role,
                        status="active",
                    )
                )

        now = int(time.time() * 1000)
        script = [
            (None, "system", "This is the demo club. Say hello, or make your own room.", 52),
            ("host", "text", "room is open. one rule: do not be the reason someone leaves.", 48),
            ("inkfox", "text", "the kettle is on again", 41),
            ("panda", "text", "i am here for the 3am conversations and the bad opinions", 33),
            ("host", "text", "drawing board opens at half past. shared canvas, so behave.", 21),
            ("inkfox", "text", "code rotates on private rooms, so screenshot hunters can sit down", 12),
        ]
        created: dict[int, Message] = {}
        for author, kind, body, minutes in script:
            message = Message(
                room_id=night.id,
                user_id=users[author].id if author else None,
                kind=kind,
                body=body,
                created_at=now - minutes * 60_000,
            )
            db.add(message)
            created[minutes] = message
        await db.flush()
        db.add(Reaction(message_id=created[48].id, user_id=users["panda"].id, emoji="\U0001f91d"))
        db.add(Reaction(message_id=created[48].id, user_id=users["inkfox"].id, emoji="\U0001f91d"))
        db.add(Reaction(message_id=created[41].id, user_id=users["host"].id, emoji="\U0001f602"))

        await db.commit()
