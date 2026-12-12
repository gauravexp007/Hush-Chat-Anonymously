"""WebSocket fan-out. One process keeps the sockets in memory, so a new
message reaches every open room in the same event loop tick."""

from __future__ import annotations

import asyncio
from collections import defaultdict
from typing import Any

from starlette.websockets import WebSocket


class Hub:
    def __init__(self) -> None:
        self.sockets: dict[WebSocket, set[str]] = {}  # socket -> room ids
        self.by_user: dict[str, set[WebSocket]] = defaultdict(set)
        self.typing: dict[str, dict[str, int]] = defaultdict(dict)  # room -> user -> ts
        self.lock = asyncio.Lock()

    async def connect(self, ws: WebSocket, user_id: str, room_ids: list[str]) -> None:
        await ws.accept()
        async with self.lock:
            self.sockets[ws] = set(room_ids)
            self.by_user[user_id].add(ws)
            targets = [
                sock
                for sock, rooms in self.sockets.items()
                if sock is not ws and rooms & set(room_ids)
            ]
        await self.broadcast_many(
            targets, {"type": "presence", "userId": user_id, "online": True}
        )

    async def disconnect(self, ws: WebSocket, user_id: str) -> None:
        rooms: list[str] = []
        async with self.lock:
            rooms = list(self.sockets.pop(ws, set()))
            sockets = self.by_user.get(user_id, set())
            sockets.discard(ws)
            if not sockets:
                self.by_user.pop(user_id, None)
        if not self.by_user.get(user_id):
            await self.broadcast_many(rooms, {"type": "presence", "userId": user_id, "online": False})

    def online(self, user_id: str) -> bool:
        return bool(self.by_user.get(user_id))

    async def subscribe(self, ws: WebSocket, room_ids: list[str]) -> None:
        async with self.lock:
            self.sockets.setdefault(ws, set()).update(room_ids)

    async def send(self, ws: WebSocket, payload: dict[str, Any]) -> None:
        try:
            await ws.send_json(payload)
        except Exception:
            pass

    async def broadcast(self, room_id: str, payload: dict[str, Any], exclude: WebSocket | None = None) -> None:
        targets = [ws for ws, rooms in list(self.sockets.items()) if room_id in rooms and ws is not exclude]
        await self.broadcast_many(targets, payload)

    async def broadcast_many(self, targets: list[WebSocket], payload: dict[str, Any]) -> None:
        if not targets:
            return
        results = await asyncio.gather(*(ws.send_json(payload) for ws in targets), return_exceptions=True)
        for ws, result in zip(targets, results):
            if isinstance(result, Exception):
                async with self.lock:
                    self.sockets.pop(ws, None)

    async def to_user(self, user_id: str, payload: dict[str, Any]) -> None:
        await self.broadcast_many(list(self.by_user.get(user_id, set())), payload)

    def set_typing(self, room_id: str, user_id: str, active: bool) -> None:
        if active:
            self.typing[room_id][user_id] = int(asyncio.get_event_loop().time())
        else:
            self.typing[room_id].pop(user_id, None)

    def typing_users(self, room_id: str) -> list[str]:
        now = int(asyncio.get_event_loop().time())
        for uid, ts in list(self.typing[room_id].items()):
            if now - ts > 6:
                self.typing[room_id].pop(uid, None)
        return list(self.typing[room_id])


hub = Hub()
