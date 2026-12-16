"""
Database engine + session management.

- Async engine for FastAPI request handlers
- Sync session helper for Celery tasks (uses same DB, sync driver)
- Context manager `session_scope` for background jobs
- Health check + graceful disposal
"""

from __future__ import annotations

from collections.abc import AsyncIterator, Iterator
from contextlib import asynccontextmanager, contextmanager
from typing import Any

from sqlalchemy import text
from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy import create_engine

from app.config import settings
from app.logging import get_logger

log = get_logger(__name__)


# Async engine (FastAPI)
_engine: AsyncEngine | None = None
_session_factory: async_sessionmaker[AsyncSession] | None = None


def get_engine() -> AsyncEngine:
    """Lazily construct and cache the async engine."""
    global _engine
    if _engine is None:
        _engine = create_async_engine(
            settings.DATABASE_URL,
            echo=settings.DATABASE_ECHO,
            pool_size=settings.DATABASE_POOL_SIZE,
            max_overflow=settings.DATABASE_MAX_OVERFLOW,
            pool_pre_ping=True,
            pool_recycle=1800,
            future=True,
        )
    return _engine


def get_session_factory() -> async_sessionmaker[AsyncSession]:
    """Lazily construct and cache the async session factory."""
    global _session_factory
    if _session_factory is None:
        _session_factory = async_sessionmaker(
            bind=get_engine(),
            class_=AsyncSession,
            expire_on_commit=False,
            autoflush=False,
        )
    return _session_factory


async def get_session() -> AsyncIterator[AsyncSession]:
    """
    FastAPI dependency — yields an AsyncSession, auto-commits on success,
    rolls back on exception, always closes.

    Usage:
        async def handler(db: AsyncSession = Depends(get_session)):
            ...
    """
    factory = get_session_factory()
    async with factory() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise


@asynccontextmanager
async def session_scope() -> AsyncIterator[AsyncSession]:
    """
    Context manager for code that needs its own session outside the request
    lifecycle (e.g. WebSocket handlers, ad-hoc scripts).

    Usage:
        async with session_scope() as db:
            ...
    """
    factory = get_session_factory()
    async with factory() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise


# Sync engine (Celery workers)
_sync_engine = None
_sync_session_factory: sessionmaker[Session] | None = None


def get_sync_engine():  # type: ignore[no-untyped-def]
    global _sync_engine
    if _sync_engine is None:
        _sync_engine = create_engine(
            settings.DATABASE_SYNC_URL,
            echo=settings.DATABASE_ECHO,
            pool_size=settings.DATABASE_POOL_SIZE,
            max_overflow=settings.DATABASE_MAX_OVERFLOW,
            pool_pre_ping=True,
            pool_recycle=1800,
            future=True,
        )
    return _sync_engine


def get_sync_session_factory() -> sessionmaker[Session]:
    global _sync_session_factory
    if _sync_session_factory is None:
        _sync_session_factory = sessionmaker(
            bind=get_sync_engine(),
            expire_on_commit=False,
            autoflush=False,
        )
    return _sync_session_factory


@contextmanager
def sync_session_scope() -> Iterator[Session]:
    """
    Context manager for Celery tasks.

    Usage:
        with sync_session_scope() as db:
            ...
    """
    factory = get_sync_session_factory()
    session = factory()
    try:
        yield session
        session.commit()
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()


# Health & disposal
async def check_database_health() -> bool:
    """Return True if the async engine can execute a trivial query."""
    try:
        engine = get_engine()
        async with engine.connect() as conn:
            await conn.execute(text("SELECT 1"))
        return True
    except Exception as exc:
        log.error("database_health_check_failed", error=str(exc))
        return False


async def dispose_engine() -> None:
    """Close all pooled connections. Called on shutdown."""
    global _engine, _session_factory
    if _engine is not None:
        try:
            await _engine.dispose()
            log.info("database_engine_disposed")
        except Exception as exc:  # pragma: no cover
            log.warning("database_dispose_failed", error=str(exc))
        finally:
            _engine = None
            _session_factory = None

    global _sync_engine, _sync_session_factory
    if _sync_engine is not None:
        try:
            _sync_engine.dispose()
        except Exception:  # pragma: no cover
            pass
        finally:
            _sync_engine = None
            _sync_session_factory = None


# FastAPI dependency aliases
DbSession = AsyncSession


__all__ = [
    "get_engine",
    "get_session_factory",
    "get_session",
    "session_scope",
    "get_sync_engine",
    "get_sync_session_factory",
    "sync_session_scope",
    "check_database_health",
    "dispose_engine",
    "DbSession",
]