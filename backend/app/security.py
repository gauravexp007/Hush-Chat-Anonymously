"""Passwords, tokens and small rate limits.

Password hashing uses scrypt from the standard library: memory-hard, no extra
dependency, and fast to verify (about 20 ms on this box).
"""

from __future__ import annotations

import hashlib
import hmac
import os
import secrets
import time
from pathlib import Path

import jwt
from fastapi import Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from .db import DATA_DIR, get_db
from .models import User

TOKEN_TTL = 60 * 60 * 24 * 30  # 30 days


def _secret() -> str:
    env = os.getenv("HUSH_SECRET")
    if env:
        return env
    path = Path(DATA_DIR) / "secret.key"
    if not path.exists():
        path.write_text(secrets.token_hex(32))
    return path.read_text().strip()


SECRET = _secret()
ALGO = "HS256"

# scrypt cost: n=2**14 keeps sign-in under 40 ms and memory near 16 MB.
_N, _R, _P = 2**14, 8, 1


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.scrypt(password.encode(), salt=salt, n=_N, r=_R, p=_P, dklen=32)
    return f"scrypt${_N}${_R}${_P}${salt.hex()}${digest.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        scheme, n, r, p, salt_hex, digest_hex = stored.split("$")
        if scheme != "scrypt":
            return False
        digest = hashlib.scrypt(
            password.encode(),
            salt=bytes.fromhex(salt_hex),
            n=int(n),
            r=int(r),
            p=int(p),
            dklen=len(bytes.fromhex(digest_hex)),
        )
        return hmac.compare_digest(digest.hex(), digest_hex)
    except (ValueError, TypeError):
        return False


def create_token(user: User) -> str:
    payload = {
        "sub": user.id,
        "v": user.token_version,
        "exp": int(time.time()) + TOKEN_TTL,
        "iat": int(time.time()),
    }
    return jwt.encode(payload, SECRET, algorithm=ALGO)


def read_token(token: str) -> dict | None:
    try:
        return jwt.decode(token, SECRET, algorithms=[ALGO])
    except jwt.PyJWTError:
        return None


async def user_from_token(token: str, db: AsyncSession) -> User | None:
    payload = read_token(token)
    if not payload:
        return None
    user = await db.get(User, payload.get("sub"))
    if not user or payload.get("v") != user.token_version:
        return None
    return user


async def current_user(
    request: Request, db: AsyncSession = Depends(get_db)
) -> User:
    header = request.headers.get("authorization", "")
    token = header[7:].strip() if header.lower().startswith("bearer ") else ""
    user = await user_from_token(token, db) if token else None
    if not user:
        raise HTTPException(status_code=401, detail="Sign in again.")
    return user


async def find_user(db: AsyncSession, username: str) -> User | None:
    return (
        await db.execute(select(User).where(User.username == username.strip().lower()))
    ).scalar_one_or_none()


class Limiter:
    """In-memory sliding window. One process, so a dict is enough."""

    def __init__(self) -> None:
        self.hits: dict[str, list[float]] = {}

    def allow(self, key: str, limit: int, window: int) -> bool:
        now = time.monotonic()
        bucket = [t for t in self.hits.get(key, []) if now - t < window]
        if len(bucket) >= limit:
            self.hits[key] = bucket
            return False
        bucket.append(now)
        self.hits[key] = bucket
        return True

    def reset(self, key: str) -> None:
        self.hits.pop(key, None)


limiter = Limiter()
