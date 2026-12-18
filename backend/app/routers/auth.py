"""Sign in, sign out, password reset by email."""

from __future__ import annotations

import asyncio
import hashlib
import hmac
import logging
import os
import random
import re
import secrets
import time

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, EmailStr, Field, TypeAdapter
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from ..db import get_db
from .. import cloud
from ..firebase_auth import verify_id_token
from ..mail import mail_ready, send_code_mail, send_reset_mail
from ..models import DeviceToken, Membership, ResetToken, Room, SignupCode, User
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


MAIL = TypeAdapter(EmailStr)
PHONE_NOISE = re.compile(r"[\s\-().]")
CODE_TTL = 600  # ten minutes
DEVICE_TTL = 60 * 60 * 24 * 90  # ninety days for one-click sign in
MAX_TRIES = 5
# A Google account has no password of its own. Login asks for Google instead.
GOOGLE_ONLY = "google"


def read_contact(raw: str) -> tuple[str, str]:
    """Read the sign-up contact: a mail address or a phone number."""
    value = raw.strip()
    if "@" in value:
        try:
            return "email", str(MAIL.validate_python(value.lower()))
        except Exception:
            raise HTTPException(status_code=422, detail="That mail address is not right.") from None
    digits = PHONE_NOISE.sub("", value)
    if not re.fullmatch(r"\+?\d{7,15}", digits):
        raise HTTPException(status_code=422, detail="Give a Gmail address or a phone number.")
    return "phone", digits


def make_code() -> str:
    return f"{secrets.randbelow(1_000_000):06d}"


def device_hash(raw: str) -> str:
    return hashlib.sha256(raw.encode()).hexdigest()


async def issue_device_token(db: AsyncSession, user: User) -> str:
    """Make a long-lived key for this browser. Only its hash is kept."""
    raw = secrets.token_urlsafe(32)
    now = int(time.time())
    await db.execute(
        delete(DeviceToken).where(DeviceToken.user_id == user.id, DeviceToken.expires_at < now)
    )
    db.add(
        DeviceToken(
            user_id=user.id,
            token_hash=device_hash(raw),
            token_version=user.token_version,
            expires_at=now + DEVICE_TTL,
        )
    )
    await db.commit()
    return raw


def code_hash(contact: str, code: str) -> str:
    return hashlib.sha256(f"{contact}:{code}".encode()).hexdigest()


def user_out(user: User) -> dict:
    return {
        "id": user.id,
        "username": user.username,
        "email": user.email,
        "phone": user.phone,
        "mask": user.mask,
        "color": user.color,
        "theme": user.theme,
        "wallpaper": user.wallpaper,
        "nickname": user.nickname,
        "nicknameMode": user.nickname_mode,
        # False when the account was made with Google and has no password yet.
        "hasPassword": user.password_hash != GOOGLE_ONLY,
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
            "phone": user.phone,
            "passwordHash": user.password_hash,
            "mask": user.mask,
            "color": user.color,
            "theme": user.theme,
            "wallpaper": user.wallpaper,
            "nickname": user.nickname,
            "nicknameMode": user.nickname_mode,
            "createdAt": user.created_at,
        },
    )


class SignupStartIn(BaseModel):
    contact: str = Field(min_length=3, max_length=254)
    username: str = Field(min_length=3, max_length=24)
    password: str = Field(min_length=8, max_length=128)


class SignupVerifyIn(BaseModel):
    contact: str = Field(min_length=3, max_length=254)
    code: str = Field(min_length=4, max_length=8)


class LoginIn(BaseModel):
    username: str
    password: str


class GoogleIn(BaseModel):
    idToken: str = Field(min_length=20)
    username: str | None = None
    password: str | None = Field(default=None, max_length=128)


class PasswordIn(BaseModel):
    current: str
    next: str = Field(min_length=8, max_length=128)


class ForgotIn(BaseModel):
    email: EmailStr


class ResetIn(BaseModel):
    token: str
    password: str = Field(min_length=8, max_length=128)


class OneTapIn(BaseModel):
    deviceToken: str = Field(min_length=20, max_length=200)


class StyleIn(BaseModel):
    theme: str | None = None
    wallpaper: str | None = None
    username: str | None = None
    nickname: str | None = None
    nicknameMode: str | None = None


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


async def contact_taken(db: AsyncSession, kind: str, contact: str) -> bool:
    column = User.email if kind == "email" else User.phone
    row = (await db.execute(select(User.id).where(column == contact))).scalar_one_or_none()
    return row is not None


@router.post("/signup/start")
async def signup_start(
    body: SignupStartIn, request: Request, db: AsyncSession = Depends(get_db)
) -> dict:
    """Step 1: check the details and send one code to the mail address or phone."""
    if not limiter.allow(f"code:{request.client.host}", 8, 600):
        raise HTTPException(status_code=429, detail="Too many codes from here. Wait a few minutes.")
    kind, contact = read_contact(body.contact)
    name = clean_username(body.username)
    if (
        await db.execute(select(User.id).where(User.username == name))
    ).scalar_one_or_none():
        raise HTTPException(status_code=409, detail="That username is taken.")
    if await contact_taken(db, kind, contact):
        raise HTTPException(
            status_code=409,
            detail="That mail is already used. Sign in with your username."
            if kind == "email"
            else "That number is already used. Sign in with your username.",
        )

    code = make_code()
    # One open code per contact. A new request replaces the old one.
    await db.execute(delete(SignupCode).where(SignupCode.contact == contact))
    db.add(
        SignupCode(
            contact=contact,
            kind=kind,
            code_hash=code_hash(contact, code),
            username=name,
            password_hash=hash_password(body.password),
            expires_at=int(time.time()) + CODE_TTL,
        )
    )
    await db.commit()

    # No SMS sender is set up, so a phone number gets the code on the screen.
    # A mail that fails to go out does the same, so a sign-up never stops.
    sent = False
    if kind == "email" and mail_ready():
        try:
            sent = await asyncio.to_thread(send_code_mail, contact, code)
        except Exception as error:
            logging.getLogger("hush.mail").warning("code mail failed: %s", error)
            sent = False
    return {
        "contact": contact,
        "kind": kind,
        "sent": bool(sent),
        "devCode": None if sent else code,
    }


@router.post("/signup/verify")
async def signup_verify(
    body: SignupVerifyIn, request: Request, db: AsyncSession = Depends(get_db)
) -> dict:
    """Step 2: check the code, then make the account and copy it to Firebase."""
    if not limiter.allow(f"verify:{request.client.host}", 15, 600):
        raise HTTPException(status_code=429, detail="Too many tries. Wait a few minutes.")
    _, contact = read_contact(body.contact)
    row = (
        await db.execute(select(SignupCode).where(SignupCode.contact == contact))
    ).scalar_one_or_none()
    if not row or row.expires_at < int(time.time()) or row.attempts >= MAX_TRIES:
        raise HTTPException(status_code=400, detail="That code is old. Ask for a new one.")
    if not hmac.compare_digest(row.code_hash, code_hash(contact, body.code.strip())):
        row.attempts += 1
        await db.commit()
        raise HTTPException(status_code=400, detail="That code is wrong. Try again.")
    if (
        await db.execute(select(User.id).where(User.username == row.username))
    ).scalar_one_or_none() or await contact_taken(db, row.kind, contact):
        await db.delete(row)
        await db.commit()
        raise HTTPException(status_code=409, detail="That username or mail is taken now.")

    user = User(
        username=row.username,
        email=contact if row.kind == "email" else None,
        phone=contact if row.kind == "phone" else None,
        password_hash=row.password_hash,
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
    await db.delete(row)
    await db.commit()
    mirror_user(user)
    limiter.reset(f"verify:{request.client.host}")
    device = await issue_device_token(db, user)
    return {
        "token": create_token(user),
        "user": user_out(user),
        "rooms": await rooms_for_user(db, user.id),
        "deviceToken": device,
    }


@router.post("/google")
async def google_sign_in(
    body: GoogleIn, request: Request, db: AsyncSession = Depends(get_db)
) -> dict:
    """Sign in with a Google account. A new account picks a username and a password."""
    if not limiter.allow(f"google:{request.client.host}", 20, 600):
        raise HTTPException(status_code=429, detail="Too many tries. Wait a few minutes.")
    try:
        claims = await asyncio.to_thread(verify_id_token, body.idToken)
    except Exception as error:
        logging.getLogger("hush.auth").warning("google token rejected: %s", error)
        raise HTTPException(
            status_code=401, detail="Google could not sign you in. Try again."
        ) from error
    email = str(claims.get("email") or "").strip().lower()
    if not email:
        raise HTTPException(status_code=400, detail="That Google account has no mail address.")

    user = (
        await db.execute(select(User).where(User.email == email))
    ).scalar_one_or_none()
    if user:
        limiter.reset(f"google:{request.client.host}")
        device = await issue_device_token(db, user)
        return {
            "token": create_token(user),
            "user": user_out(user),
            "rooms": await rooms_for_user(db, user.id),
            "deviceToken": device,
        }

    if not body.username:
        # A new person: ask for the name only they see.
        return {"needsUsername": True, "email": email}

    name = clean_username(body.username)
    if len(name) < 3:
        raise HTTPException(status_code=422, detail="Use at least 3 characters.")
    if len((body.password or "").strip()) < 8:
        raise HTTPException(status_code=422, detail="Use at least 8 characters for the password.")
    if (
        await db.execute(select(User.id).where(User.username == name))
    ).scalar_one_or_none():
        raise HTTPException(status_code=409, detail="That username is taken.")

    # The password is kept, so the person can also sign in with the name and
    # password later. Mail is not needed for that.
    user = User(
        username=name,
        email=email,
        password_hash=hash_password(body.password.strip()),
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
    limiter.reset(f"google:{request.client.host}")
    device = await issue_device_token(db, user)
    return {
        "token": create_token(user),
        "user": user_out(user),
        "rooms": await rooms_for_user(db, user.id),
        "deviceToken": device,
    }


@router.post("/login")
async def login(body: LoginIn, request: Request, db: AsyncSession = Depends(get_db)) -> dict:
    key = f"login:{request.client.host}:{body.username.lower()}"
    if not limiter.allow(key, 10, 300):
        raise HTTPException(status_code=429, detail="Too many tries. Wait five minutes.")
    user = (
        await db.execute(select(User).where(User.username == body.username.strip().lower()))
    ).scalar_one_or_none()
    if user and user.password_hash == GOOGLE_ONLY:
        # The account was made with Google and has no password yet.
        # The password typed here becomes its password, so the next sign-in
        # needs only the username and the password.
        typed = (body.password or "").strip()
        if len(typed) < 8:
            raise HTTPException(
                status_code=400,
                detail="This account has no password yet. Type 8 characters or more to set one now.",
            )
        user.password_hash = hash_password(typed)
        await db.commit()
        mirror_user(user)
        limiter.reset(key)
        device = await issue_device_token(db, user)
        return {
            "token": create_token(user),
            "user": user_out(user),
            "rooms": await rooms_for_user(db, user.id),
            "deviceToken": device,
        }
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Wrong username or password.")
    limiter.reset(key)
    device = await issue_device_token(db, user)
    return {
        "token": create_token(user),
        "user": user_out(user),
        "rooms": await rooms_for_user(db, user.id),
        "deviceToken": device,
    }


@router.post("/one-tap")
async def one_tap(body: OneTapIn, request: Request, db: AsyncSession = Depends(get_db)) -> dict:
    """Sign in with the key this browser kept from the last visit."""
    if not limiter.allow(f"onetap:{request.client.host}", 30, 600):
        raise HTTPException(status_code=429, detail="Too many tries. Wait a few minutes.")
    row = (
        await db.execute(
            select(DeviceToken).where(DeviceToken.token_hash == device_hash(body.deviceToken))
        )
    ).scalar_one_or_none()
    now = int(time.time())
    user = await db.get(User, row.user_id) if row else None
    if not row or not user or row.expires_at < now or row.token_version != user.token_version:
        if row:
            await db.delete(row)
            await db.commit()
        raise HTTPException(
            status_code=401, detail="The saved sign-in ended. Type your password once."
        )
    # Swap the key for a fresh one on every use.
    await db.delete(row)
    await db.commit()
    device = await issue_device_token(db, user)
    limiter.reset(f"onetap:{request.client.host}")
    return {
        "token": create_token(user),
        "user": user_out(user),
        "rooms": await rooms_for_user(db, user.id),
        "deviceToken": device,
    }


@router.post("/one-tap/forget")
async def forget_one_tap(body: OneTapIn, db: AsyncSession = Depends(get_db)) -> dict:
    """Drop the key for this browser, so one tap stops working here."""
    await db.execute(
        delete(DeviceToken).where(DeviceToken.token_hash == device_hash(body.deviceToken))
    )
    await db.commit()
    return {"ok": True}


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
    if body.username is not None:
        name = clean_username(body.username)
        if len(name) < 3:
            raise HTTPException(status_code=422, detail="Use at least 3 characters.")
        if len(name) > 24:
            raise HTTPException(status_code=422, detail="Use at most 24 characters.")
        taken = (
            await db.execute(select(User.id).where(User.username == name, User.id != user.id))
        ).scalar_one_or_none()
        if taken:
            raise HTTPException(status_code=409, detail="That username is taken.")
        user.username = name
    if body.nickname is not None:
        nick = body.nickname.strip()
        if nick and (len(nick) < 2 or len(nick) > 24):
            raise HTTPException(status_code=422, detail="Use 2 to 24 characters for the nickname.")
        user.nickname = nick
    if body.nicknameMode is not None:
        user.nickname_mode = "ask" if body.nicknameMode == "ask" else "default"
    await db.commit()
    mirror_user(user)
    return {"user": user_out(user)}


@router.post("/password")
async def change_password(
    body: PasswordIn, user: User = Depends(current_user), db: AsyncSession = Depends(get_db)
) -> dict:
    # An account made with Google has no password yet, so it has nothing to check.
    if user.password_hash != GOOGLE_ONLY and not verify_password(body.current, user.password_hash):
        raise HTTPException(status_code=403, detail="Current password is wrong.")
    user.password_hash = hash_password(body.next)
    user.token_version += 1
    await db.commit()
    mirror_user(user)
    device = await issue_device_token(db, user)
    return {"token": create_token(user), "deviceToken": device}


@router.post("/forgot")
async def forgot(body: ForgotIn, request: Request, db: AsyncSession = Depends(get_db)) -> dict:
    if not limiter.allow(f"forgot:{request.client.host}", 5, 600):
        raise HTTPException(status_code=429, detail="Too many reset mails. Wait a few minutes.")
    if not body.email:
        return {"sent": True}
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
    device = await issue_device_token(db, user)
    return {"token": create_token(user), "user": user_out(user), "deviceToken": device}
