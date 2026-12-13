"""Copy of the kept chat data in the Firebase Realtime Database.

Only rooms that are kept go to Firebase: permanent rooms and clubs that are
still open. Temporary rooms and disbanded rooms never leave the server.

The server signs in with a service account key, so the database rules can stay
closed to the browser. With no key set, every call does nothing.
"""

from __future__ import annotations

import asyncio
import json
import logging
import os
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any

import jwt

LOG = logging.getLogger("hush.cloud")

DB_URL = (
    os.getenv("HUSH_FIREBASE_DB_URL") or "https://hush---chat-anonymously-default-rtdb.firebaseio.com"
).rstrip("/")
ROOT_PATH = "hush"
SCOPE = "https://www.googleapis.com/auth/firebase.database https://www.googleapis.com/auth/userinfo.email"
TOKEN_URL = "https://oauth2.googleapis.com/token"

_token = {"value": "", "exp": 0.0}


def _key() -> dict[str, Any] | None:
    """The service account key: raw JSON in the env, or a path to the file."""
    raw = os.getenv("HUSH_FIREBASE_KEY", "").strip()
    if not raw:
        return None
    try:
        if raw.startswith("{"):
            return json.loads(raw)
        path = Path(raw).expanduser()
        if path.is_file():
            return json.loads(path.read_text())
    except (OSError, ValueError) as exc:
        LOG.warning("firebase key is not readable: %s", exc)
    return None


def enabled() -> bool:
    return _key() is not None


def _access_token() -> str:
    if _token["value"] and _token["exp"] > time.time() + 60:
        return _token["value"]
    info = _key()
    if not info:
        raise RuntimeError("no firebase key")
    now = int(time.time())
    claims = {
        "iss": info["client_email"],
        "scope": SCOPE,
        "aud": TOKEN_URL,
        "iat": now,
        "exp": now + 3600,
    }
    assertion = jwt.encode(claims, info["private_key"], algorithm="RS256")
    body = urllib.parse.urlencode(
        {"grant_type": "urn:ietf:params:oauth:grant-type:jwt-bearer", "assertion": assertion}
    ).encode()
    with urllib.request.urlopen(TOKEN_URL, data=body, timeout=15) as res:
        data = json.loads(res.read())
    _token["value"] = data["access_token"]
    _token["exp"] = now + int(data.get("expires_in", 3600))
    return _token["value"]


def _call(method: str, path: str, payload: Any = None) -> Any:
    url = f"{DB_URL}/{ROOT_PATH}/{path.lstrip('/')}.json?access_token={_access_token()}"
    data = None
    headers = {}
    if payload is not None:
        data = json.dumps(payload).encode()
        headers["content-type"] = "application/json"
    if method == "PATCH":
        headers["x-http-method-override"] = "PATCH"
        method = "POST"
    request = urllib.request.Request(url, data=data, headers=headers, method=method)
    with urllib.request.urlopen(request, timeout=20) as res:
        raw = res.read()
    return json.loads(raw) if raw else None


async def _run(method: str, path: str, payload: Any = None) -> None:
    await asyncio.to_thread(_call, method, path, payload)


def push(fn, *args) -> None:
    """Run a mirror call in the background. A failure never breaks a request."""
    if not enabled():
        return

    async def runner() -> None:
        try:
            await fn(*args)
        except (urllib.error.URLError, urllib.error.HTTPError, RuntimeError, ValueError) as exc:
            LOG.warning("firebase mirror failed: %s", exc)
        except Exception as exc:  # never crash the chat for a copy
            LOG.warning("firebase mirror failed: %s", exc)

    try:
        asyncio.create_task(runner())
    except RuntimeError:
        pass


async def save_user(user_id: str, data: dict) -> None:
    await _run("PUT", f"users/{user_id}", data)


async def delete_user(user_id: str) -> None:
    await _run("DELETE", f"users/{user_id}")


async def load_all() -> dict:
    """Read the whole copy back: users, rooms, members and messages."""
    data = await asyncio.to_thread(_call, "GET", "")
    return data if isinstance(data, dict) else {}


async def save_room(room_id: str, meta: dict) -> None:
    await _run("PUT", f"rooms/{room_id}/meta", meta)


async def save_member(room_id: str, user_id: str, data: dict) -> None:
    await _run("PUT", f"rooms/{room_id}/members/{user_id}", data)


async def delete_member(room_id: str, user_id: str) -> None:
    await _run("DELETE", f"rooms/{room_id}/members/{user_id}")


async def save_message(room_id: str, message_id: str, data: dict) -> None:
    await _run("PUT", f"rooms/{room_id}/messages/{message_id}", data)


async def delete_message(room_id: str, message_id: str) -> None:
    await _run("DELETE", f"rooms/{room_id}/messages/{message_id}")


async def purge_room(room_id: str) -> None:
    """Remove a room and everything under it, for a disband or a temporary room."""
    await _run("DELETE", f"rooms/{room_id}")
