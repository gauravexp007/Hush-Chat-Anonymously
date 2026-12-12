"""Database engine and session. SQLite in WAL mode: fast local reads, one
writer at a time, no server to run. Swap the URL for Postgres later and the
models do not change."""

from __future__ import annotations

import os
from pathlib import Path

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = Path(os.getenv("HUSH_DATA", ROOT / "data"))
DATA_DIR.mkdir(parents=True, exist_ok=True)

DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite+aiosqlite:///{DATA_DIR / 'alibi.db'}")

engine = create_async_engine(
    DATABASE_URL,
    echo=False,
    pool_pre_ping=True,
    connect_args={"timeout": 20} if DATABASE_URL.startswith("sqlite") else {},
)

SessionLocal = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)


class Base(DeclarativeBase):
    pass


async def get_db():
    async with SessionLocal() as session:
        yield session


async def init_db() -> None:
    from . import models  # noqa: F401  (registers tables)

    async with engine.begin() as conn:
        if DATABASE_URL.startswith("sqlite"):
            from sqlalchemy import text

            await conn.execute(text("PRAGMA journal_mode=WAL"))
            await conn.execute(text("PRAGMA synchronous=NORMAL"))
            await conn.execute(text("PRAGMA foreign_keys=ON"))
        await conn.run_sync(Base.metadata.create_all)
        if DATABASE_URL.startswith("sqlite"):
            await _add_missing_columns(conn)


async def _add_missing_columns(conn) -> None:
    """Add the room columns that older database files do not have yet."""
    from sqlalchemy import text

    rows = (await conn.execute(text("PRAGMA table_info(rooms)"))).all()
    names = {row[1] for row in rows}
    if "lifetime" not in names:
        await conn.execute(
            text("ALTER TABLE rooms ADD COLUMN lifetime VARCHAR(12) NOT NULL DEFAULT 'permanent'")
        )
    if "disbanded_at" not in names:
        await conn.execute(text("ALTER TABLE rooms ADD COLUMN disbanded_at INTEGER"))
