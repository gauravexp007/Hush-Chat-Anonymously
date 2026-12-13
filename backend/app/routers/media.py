"""Small image uploads: drawings and pictures sent to a room."""

from __future__ import annotations

import secrets
from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy.ext.asyncio import AsyncSession

from ..db import DATA_DIR, get_db
from ..models import Upload, User
from ..security import current_user, limiter

router = APIRouter(prefix="/api/media", tags=["media"])

UPLOAD_DIR = Path(DATA_DIR) / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

ALLOWED = {"image/png": ".png", "image/jpeg": ".jpg", "image/webp": ".webp", "image/gif": ".gif"}
MAX_BYTES = 4 * 1024 * 1024


@router.post("")
async def upload(
    request: Request,
    file: UploadFile = File(...),
    user: User = Depends(current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    if not limiter.allow(f"upload:{user.id}", 20, 600):
        raise HTTPException(status_code=429, detail="Too many pictures. Wait a few minutes.")
    ext = ALLOWED.get(file.content_type or "")
    if not ext:
        raise HTTPException(status_code=415, detail="Use a PNG, JPEG, WebP or GIF.")
    data = await file.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise HTTPException(status_code=413, detail="Keep pictures under 4 MB.")
    if not data:
        raise HTTPException(status_code=422, detail="The file is empty.")
    name = secrets.token_hex(12) + ext
    (UPLOAD_DIR / name).write_bytes(data)
    row = Upload(owner_id=user.id, mime=file.content_type or "image/png", path=name)
    db.add(row)
    await db.commit()
    # Full address, so pictures load when the site and this server are on
    # different hosts.
    base = str(request.base_url).rstrip("/")
    return {"id": row.id, "url": f"{base}/api/media/{row.id}"}


@router.get("/{upload_id}")
async def read(upload_id: str, db: AsyncSession = Depends(get_db)):
    row = await db.get(Upload, upload_id)
    if not row:
        raise HTTPException(status_code=404, detail="Picture not found.")
    path = UPLOAD_DIR / row.path
    if not path.exists():
        raise HTTPException(status_code=404, detail="Picture not found.")
    return FileResponse(path, media_type=row.mime, headers={"Cache-Control": "private, max-age=86400"}})
