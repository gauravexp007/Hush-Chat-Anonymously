"""alibi API.

One process: HTTP for reads and writes, WebSocket for typing, presence and
new messages. SQLite in WAL mode keeps the write path short.
"""

from __future__ import annotations

import json
import time
from contextlib import asynccontextmanager
from pathlib import Path

from dotenv import load_dotenv

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import select, text

from .db import SessionLocal, init_db
from .models import Membership
from .realtime import hub
from .restore import restore_from_cloud
from .routers import auth, clubs, media, rooms, users
from .security import user_from_token
from .seed import seed

ROOT = Path(__file__).resolve().parent.parent.parent
DIST = ROOT / "app" / "dist"

# Local secrets, such as HUSH_RESEND_KEY, stay in backend/.env.
load_dotenv(ROOT / "backend" / ".env")


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    # A free host has no disk, so the copy in Firebase rebuilds the database.
    restored = await restore_from_cloud()
    if not restored:
        await seed()
    yield


app = FastAPI(title="hush", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def timing(request, call_next):
    start = time.perf_counter()
    response = await call_next(request)
    response.headers["x-alibi-ms"] = f"{(time.perf_counter() - start) * 1000:.1f}"
    return response


@app.get("/api/health")
async def health() -> dict:
    async with SessionLocal() as db:
        await db.execute(text("SELECT 1"))
    return {"ok": True, "users": len(hub.by_user), "version": app.version}


app.include_router(auth.router)
app.include_router(rooms.router)
app.include_router(clubs.router)
app.include_router(users.router)
app.include_router(media.router)


@app.websocket("/ws")
async def socket(ws: WebSocket) -> None:
    token = ws.query_params.get("token", "")
    async with SessionLocal() as db:
        user = await user_from_token(token, db) if token else None
        if not user:
            await ws.close(code=4401)
            return
        user_id = user.id
        user_mask = user.mask
        room_ids = list(
            (
                await db.execute(
                    select(Membership.room_id).where(
                        Membership.user_id == user_id, Membership.status == "active"
                    )
                )
            ).scalars().all()
        )
    await hub.connect(ws, user_id, room_ids)
    try:
        while True:
            raw = await ws.receive_text()
            try:
                data = json.loads(raw)
            except json.JSONDecodeError:
                continue
            kind = data.get("type")
            room_id = data.get("roomId")
            subscribed = hub.sockets.get(ws, set())
            if kind == "typing" and room_id in subscribed:
                active = bool(data.get("active"))
                hub.set_typing(room_id, user_id, active)
                await hub.broadcast(
                    room_id,
                    {
                        "type": "typing",
                        "roomId": room_id,
                        "userId": user_id,
                        "mask": user_mask,
                        "active": active,
                    },
                    exclude=ws,
                )
            elif kind == "read" and room_id in subscribed:
                async with SessionLocal() as db:
                    row = (
                        await db.execute(
                            select(Membership).where(
                                Membership.room_id == room_id, Membership.user_id == user_id
                            )
                        )
                    ).scalar_one_or_none()
                    if row:
                        row.last_read_at = int(time.time() * 1000)
                        await db.commit()
            elif kind == "subscribe" and room_id:
                hub.set_typing(room_id, user_id, False)
                await hub.subscribe(ws, [room_id])
            elif kind == "ping":
                await ws.send_json({"type": "pong"})
    except WebSocketDisconnect:
        pass
    finally:
        await hub.disconnect(ws, user_id)


if DIST.exists():
    app.mount("/assets", StaticFiles(directory=DIST / "assets"), name="assets")

    @app.get("/{path:path}")
    async def spa(path: str):
        target = DIST / path
        if path and target.is_file():
            return FileResponse(target)
        return FileResponse(DIST / "index.html")
