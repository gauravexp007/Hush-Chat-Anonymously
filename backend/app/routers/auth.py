"""Sign in, sign out, password reset by email."""

from __future__ import annotations

import asyncio
import hashlib
import logging
import os
import random
import secrets
import time

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from .. import cloud
from ..db import get_db
from ..mail import mail_ready, send_reset_mail
from ..models import Membership, ResetToken, Room, User
from ..realtime import hub
from ..security import (
    current_user,
    create_token,
    hash_password,
    limiter,
    verify_password,
)
from ..serialize import rooms_for_user

router = APIRouter(prefix="/api/auth", tags=["auth"])

ADJECTIVES = [
    "calm", "quiet", "slow", "neat", "ink", "loud", "soft", "grey", "amber", "salt",
    "moss", "pale", "sharp", "warm", "blue", "odd", "plain", "far", "still", "brave",
    "sly", "dusty", "early", "hollow", "north", "paper", "rapid", "thin",
]
ANIMALS = [
    "otter", "fox", "panda", "moth", "gecko", "heron", "lynx", "koi", "crow", "ibis",
    "yak", "seal", "hare", "wasp", "crab", "loon", "mole", "newt", "pike", "quail",
    "raven", "shrew", "tern", "vole", "wren", "marmot", "badger", "finch",
]
COLORS = ["#C6F24E", "#7FC8F8", "#FFC46B", "#8CE0C8", "#FF8FA3", "#B9A7FF", "#9BE07B", "#F0A868"]


def make_mask() -> str:
    return f"{random.choice(ADJECTIVES)}-{random.choice(ANIMALS)}-{random.randint(10, 97)}"


def user_out(user: User) -> dict:
    return {
        "id": user.id,
        "username": user.username,
        "email": user.email,
        "mask": user.mask,
        "color": user.color,
        "theme": user.theme,
        "wallpaper": user.wallpaper,
    }


def mirror_user(user: User) -> None:
    """Keep the account in Firebase, so a restart does not lose it."""
    cloud.push(
        cloud.save_user,
        user.id,
        {
            "id": user.id,
            "username": user.username,
            "email": user.email,
            "passwordHash": user.password_hash,
            "mask": user.mask,
            "color": user.color,
            "theme": user.theme,
            "wallpaper": user.wallpaper,
            "createdAt": user.created_at,
        },
    )


class RegisterIn(BaseModel):
    username: str = Field(min_length=3, max_length=24)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class LoginIn(BaseModel):
    username: str
    password: str


class PasswordIn(BaseModel):
    current: str
    next: str = Field(min_length=8, max_length=128)


class ForgotIn(BaseModel):
    email: EmailStr


class ResetIn(BaseModel):
    token: str
    password: str = Field(min_length=8, max_length=128)


class StyleIn(BaseModel):
    theme: str | None = None
    wallpaper: str | None = None


def clean_username(raw: str) -> str:
    name = raw.strip().lower()
    if not name.replace("-", "").replace("_", "").isalnum():
        raise HTTPException(status_code=422, detail="Use letters, numbers, - and _ only.")
    return name


@router.get("/check")
async def check_username(username: str, db: AsyncSession = Depends(get_db)) -> dict:
    name = username.strip().lower()
    if len(name) < 3:
        return {"available": False, "reason": "Use at least 3 characters."}
    if len(name) > 24:
        return {"available": False, "reason": "Use at most 24 characters."}
    if not name.replace("-", "").replace("_", "").isalnum():
        return {"available": False, "reason": "Letters, numbers, - and _ only."}
    taken = (
        await db.execute(select(User.id).where(User.username == name))
    ).scalar_one_or_none()
    return {"available": taken is None, "reason": "That name is taken." if taken else ""}


@router.post("/register")
async def register(body: RegisterIn, request: Request, db: AsyncSession = Depends(get_db)) -> dict:
    if not limiter.allow(f"reg:{request.client.host}", 8, 600):
        raise HTTPException(status_code=429, detail="Too many accounts from here. Wait a few minutes.")
    name = clean_username(body.username)
    email = body.email.lower()
    if (
        await db.execute(select(User).where((User.username == name) | (User.email == email)))
    ).scalar_one_or_none():
        raise HTTPException(status_code=409, detail="That username or email is taken.")
    user = User(
        username=name,
        email=email,
        password_hash=hash_password(body.password),
        mask=make_mask(),
        color=random.choice(COLORS),
    )
    db.add(user)
    await db.flush()

    welcome = (
        await db.execute(select(Room).where(Room.kind == "club").order_by(Room.created_at))
    ).scalars().first()
    if welcome:
        db.add(Membership(room_id=welcome.id, user_id=user.id, role="member", status="active"))
    await db.commit()
    mirror_user(user)
    return {"token": create_token(user), "user": user_out(user), "rooms": await rooms_for_user(db, user.id)}


@router.post("/login")
async def login(body: LoginIn, request: Request, db: AsyncSession = Depends(get_db)) -> dict:
    key = f"login:{request.client.host}:{body.username.lower()}"
    if not limiter.allow(key, 10, 300):
        raise HTTPException(status_code=429, detail="Too many tries. Wait five minutes.")
    user = (
        await db.execute(select(User).where(User.username == body.username.strip().lower()))
    ).scalar_one_or_none()
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Wrong username or password.")
    limiter.reset(key)
    return {"token": create_token(user), "user": user_out(user), "rooms": await rooms_for_user(db, user.id)}


@router.get("/me")
async def me(user: User = Depends(current_user)) -> dict:
    return {"user": user_out(user), "online": hub.online(user.id)}


@router.patch("/me")
async def update_style(
    body: StyleIn, user: User = Depends(current_user), db: AsyncSession = Depends(get_db)
) -> dict:
    if body.theme:
        user.theme = body.theme[:20]
    if body.wallpaper:
        user.wallpaper = body.wallpaper[:20]
    await db.commit()
    mirror_user(user)
    return {"user": user_out(user)}


@router.post("/password")
async def change_password(
    body: PasswordIn, user: User = Depends(current_user), db: AsyncSession = Depends(get_db)
) -> dict:
    if not verify_password(body.current, user.password_hash):
        raise HTTPException(status_code=403, detail="Current password is wrong.")
    user.password_hash = hash_password(body.next)
    user.token_version += 1
    await db.commit()
    mirror_user(user)
    return {"token": create_token(user)}


@router.post("/forgot")
async def forgot(body: ForgotIn, request: Request, db: AsyncSession = Depends(get_db)) -> dict:
    if not limiter.allow(f"forgot:{request.client.host}", 5, 600):
        raise HTTPException(status_code=429, detail="Too many reset mails. Wait a few minutes.")
    user = (
        await db.execute(select(User).where(User.email == body.email.lower()))
    ).scalar_one_or_none()
    response: dict = {"sent": True}
    if user:
        token = secrets.token_urlsafe(32)
        db.add(
            ResetToken(
                user_id=user.id,
                token_hash=hashlib.sha256(token.encode()).hexdigest(),
                expires_at=int(time.time()) + 1800,
            )
        )
        await db.commit()
        origin = (
            os.getenv("HUSH_PUBLIC_URL")
            or request.headers.get("origin")
            or str(request.base_url).rstrip("/")
        ).rstrip("/")
        if mail_ready():
            try:
                await asyncio.to_thread(send_reset_mail, user.email, f"{origin}/?reset={token}")
                response["mailSent"] = True
            except Exception as error:
                logging.getLogger("hush.mail").warning("reset mail failed for %s: %s", user.id, error)
                # Do not show the address or the reason to the form.
                response["sent"] = False
                raise HTTPException(status_code=502, detail="The mail could not be sent. Try again.")
        else:
            # No mail server: hand the link back so a local install can still reset.
            response["mailSent"] = False
            response["devLink"] = f"/?reset={token}"
    return response


@router.post("/reset")
async def reset(body: ResetIn, db: AsyncSession = Depends(get_db)) -> dict:
    digest = hashlib.sha256(body.token.encode()).hexdigest()
    row = (
        await db.execute(select(ResetToken).where(ResetToken.token_hash == digest))
    ).scalar_one_or_none()
    if not row or row.used or row.expires_at < int(time.time()):
        raise HTTPException(status_code=400, detail="This reset link is used or expired.")
    user = await db.get(User, row.user_id)
    if not user:
        raise HTTPException(status_code=400, detail="This reset link is used or expired.")
    user.password_hash = hash_password(body.password)
    user.token_version += 1
    row.used = True
    await db.commit()
    mirror_user(user)
    return {"token": create_token(user), "user": user_out(user)}
