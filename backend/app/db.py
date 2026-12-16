"""Database engine and session.

Two kinds of database work without a code change:

* SQLite in WAL mode (the default). Fast local reads, one writer at a time.
  Files live in HUSH_DATA. This is the quick way to run the app yourself.
* Postgres from a free hosted service (for example Neon). Data stays after the
  server restarts, so a free web service keeps every chat.

Set HUSH_DATABASE_URL (or DATABASE_URL) to a Postgres address to use it.
"""

from __future__ import annotations

import os
from pathlib import Path

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = Path(os.getenv("HUSH_DATA", ROOT / "data"))
DATA_DIR.mkdir(parents=True, exist_ok=True)

SQLITE_URL = f"sqlite+aiosqlite:///{DATA_DIR / 'alibi.db'}"


def _normalize(raw: str) -> tuple[str, bool]:
    """Turn a copied Postgres address into one SQLAlchemy can use.

    Returns the address and whether the connection needs SSL.
    """
    url = raw.strip()
    if not url:
        return SQLITE_URL, False
    ssl = "sslmode=require" in url
    if url.startswith("postgres://"):
        url = "postgresql://" + url[len("postgres://") :]
    if url.startswith("postgresql://"):
        url = "postgresql+asyncpg://" + url[len("postgresql://") :]
    if url.startswith("postgresql+asyncpg"):
        base, _, query = url.partition("?")
        # asyncpg does not know these names. SSL is passed as a connect argument.
        drop = {"sslmode", "channel_binding", "options", "schema"}
        keep = [part for part in query.split("&") if part and part.split("=")[0] not in drop]
        url = base + ("?" + "&".join(keep) if keep else "")
        if "neon.tech" in base or "supabase" in base:
            ssl = True
    return url, ssl


DATABASE_URL, DB_SSL = _normalize(
    os.getenv("HUSH_DATABASE_URL", "") or os.getenv("DATABASE_URL", "")
)

IS_SQLITE = DATABASE_URL.startswith("sqlite")

_connect_args: dict = {}
if IS_SQLITE:
    _connect_args = {"timeout": 20}
elif DB_SSL:
    _connect_args = {"ssl": True}

engine = create_async_engine(
    DATABASE_URL,
    echo=False,
    pool_pre_ping=True,
    pool_recycle=300 if not IS_SQLITE else -1,
    connect_args=_connect_args,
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
        if IS_SQLITE:
            from sqlalchemy import text

            await conn.execute(text("PRAGMA journal_mode=WAL"))
            await conn.execute(text("PRAGMA synchronous=NORMAL"))
            await conn.execute(text("PRAGMA foreign_keys=ON"))
        await conn.run_sync(Base.metadata.create_all)
        await _add_missing_columns(conn)


async def _columns(conn, table: str) -> set[str]:
    from sqlalchemy import inspect

    def read(sync_conn) -> set[str]:
        return {column["name"] for column in inspect(sync_conn).get_columns(table)}

    return await conn.run_sync(read)


async def _add_missing_columns(conn) -> None:
    """Add the columns that older databases do not have yet. Works on both kinds."""
    from sqlalchemy import text

    if await _columns(conn, "rooms"):
        names = await _columns(conn, "rooms")
        if "lifetime" not in names:
            await conn.execute(
                text("ALTER TABLE rooms ADD COLUMN lifetime VARCHAR(12) NOT NULL DEFAULT 'permanent'")
            )
        if "disbanded_at" not in names:
            await conn.execute(text("ALTER TABLE rooms ADD COLUMN disbanded_at INTEGER"))
    if await _columns(conn, "users"):
        names = await _columns(conn, "users")
        if "phone" not in names:
            await conn.execute(text("ALTER TABLE users ADD COLUMN phone VARCHAR(20)"))
        if "nickname" not in names:
            await conn.execute(
                text("ALTER TABLE users ADD COLUMN nickname VARCHAR(24) NOT NULL DEFAULT ''")
            )
        if "nickname_mode" not in names:
            await conn.execute(
                text("ALTER TABLE users ADD COLUMN nickname_mode VARCHAR(8) NOT NULL DEFAULT 'default'")
            )
    if await _columns(conn, "memberships"):
        names = await _columns(conn, "memberships")
        if "nickname" not in names:
            await conn.execute(
                text("ALTER TABLE memberships ADD COLUMN nickname VARCHAR(24) NOT NULL DEFAULT ''")
            )
