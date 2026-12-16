"""
Database initialization helpers — run once at startup or from CLI.

- ensure_extensions: create required Postgres extensions
- ensure_seed_data: insert idempotent seed rows (demo user, etc.)
- ensure_schema: create tables in dev/test (prod uses Alembic)
"""

from __future__ import annotations

from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.db.session import get_engine, session_scope
from app.logging import get_logger

log = get_logger(__name__)


# Postgres extensions
REQUIRED_EXTENSIONS = (
    "uuid-ossp",
    "pgcrypto",
    "pg_trgm",
)


async def ensure_extensions() -> None:
    """Create Postgres extensions if missing."""
    try:
        engine = get_engine()
        async with engine.begin() as conn:
            for ext in REQUIRED_EXTENSIONS:
                await conn.execute(text(f'CREATE EXTENSION IF NOT EXISTS "{ext}"'))
        log.info("postgres_extensions_ready", extensions=list(REQUIRED_EXTENSIONS))
    except Exception as exc:
        log.warning("postgres_extensions_failed", error=str(exc))


# Schema (dev/test only — production uses Alembic)
async def ensure_schema() -> None:
    """Create all tables from ORM metadata. Idempotent."""
    if settings.is_production:
        log.info("ensure_schema_skipped_production")
        return

    # Importing models triggers registration with Base.metadata
    from app import models  # noqa: F401
    from app.db.base import Base

    engine = get_engine()
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    log.info(
        "schema_ensured",
        tables=sorted(Base.metadata.tables.keys()),
    )


# Seed data
async def ensure_seed_data() -> None:
    """Insert idempotent seed rows."""
    await _seed_demo_user()


async def _seed_demo_user() -> None:
    """Create the demo user if DEMO_MODE is enabled."""
    if not settings.DEMO_MODE:
        return

    from app.core.security import hash_password
    from app.models.user import User

    async with session_scope() as db:
        existing = await _find_user_by_email(db, settings.DEMO_USER_EMAIL)
        if existing:
            log.info("demo_user_exists", email=settings.DEMO_USER_EMAIL)
            return

        user = User(
            email=settings.DEMO_USER_EMAIL,
            name="Demo User",
            hashed_password=hash_password(settings.DEMO_USER_PASSWORD),
            is_active=True,
            is_superuser=False,
        )
        db.add(user)
        await db.flush()

        log.info(
            "demo_user_created",
            email=settings.DEMO_USER_EMAIL,
            user_id=str(user.id),
        )


async def _find_user_by_email(db: AsyncSession, email: str):  # type: ignore[no-untyped-def]
    from app.models.user import User

    result = await db.execute(select(User).where(User.email == email))
    return result.scalar_one_or_none()


# Orchestrator
async def init_database() -> None:
    """
    Full initialization sequence. Safe to call repeatedly.

    Order matters: extensions → schema → seed data.
    """
    await ensure_extensions()
    await ensure_schema()
    await ensure_seed_data()
    log.info("database_init_complete")


# CLI entrypoint
async def _cli() -> None:
    from app.logging import configure_logging

    configure_logging()
    await init_database()


if __name__ == "__main__":
    import asyncio

    asyncio.run(_cli())


__all__ = [
    "init_database",
    "ensure_extensions",
    "ensure_schema",
    "ensure_seed_data",
]