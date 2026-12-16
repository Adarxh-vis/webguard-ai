"""
Pytest fixtures — shared setup for unit and integration tests.

Provides:
    - Event loop policy
    - Test settings override (env vars)
    - Async DB engine + session + transaction rollback per test
    - FastAPI TestClient with dependency overrides
    - Auth fixtures (user, headers, tokens)
    - Factory fixtures
"""

from __future__ import annotations

import asyncio
import os
from collections.abc import AsyncIterator, Iterator
from typing import Any
from uuid import uuid4

import pytest
import pytest_asyncio
from fastapi.testclient import TestClient
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.pool import NullPool

# ─────────────────────────────────────────────
# Force test environment BEFORE importing app
# ─────────────────────────────────────────────
os.environ.setdefault("ENVIRONMENT", "test")
os.environ.setdefault("DEBUG", "false")
os.environ.setdefault("LOG_LEVEL", "WARNING")
os.environ.setdefault("SECRET_KEY", "test-secret-key-" + "a" * 32)
os.environ.setdefault("RATE_LIMIT_ENABLED", "false")
os.environ.setdefault("SCANNER_REQUIRE_AUTHORIZATION", "false")
os.environ.setdefault(
    "DATABASE_URL",
    "postgresql+asyncpg://webguard:webguard@localhost:5432/webguard_test",
)
os.environ.setdefault(
    "DATABASE_SYNC_URL",
    "postgresql://webguard:webguard@localhost:5432/webguard_test",
)
os.environ.setdefault("REDIS_URL", "redis://localhost:6379/15")
os.environ.setdefault("REDIS_BROKER_URL", "redis://localhost:6379/14")
os.environ.setdefault("REDIS_RESULT_BACKEND", "redis://localhost:6379/13")


from app.config import settings  # noqa: E402
from app.core.security import (  # noqa: E402
    create_access_token,
    hash_password,
)
from app.db.base import Base  # noqa: E402
from app.db.session import get_session  # noqa: E402
from app.main import app as fastapi_app  # noqa: E402
from app.models.user import User  # noqa: E402


# ─────────────────────────────────────────────
# Event loop
# ─────────────────────────────────────────────
@pytest.fixture(scope="session")
def event_loop() -> Iterator[asyncio.AbstractEventLoop]:
    loop = asyncio.new_event_loop()
    yield loop
    loop.close()


# ─────────────────────────────────────────────
# Database engine + schema
# ─────────────────────────────────────────────
@pytest_asyncio.fixture(scope="session")
async def test_engine() -> AsyncIterator[Any]:
    engine = create_async_engine(
        settings.DATABASE_URL,
        poolclass=NullPool,
        future=True,
    )

    # Create schema once for the whole session
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)

    yield engine

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)

    await engine.dispose()


@pytest_asyncio.fixture
async def db_session(test_engine: Any) -> AsyncIterator[AsyncSession]:
    """
    Yield a session bound to a transaction that is rolled back after the test.
    Every test starts from a clean DB state.
    """
    connection = await test_engine.connect()
    transaction = await connection.begin()

    session_factory = async_sessionmaker(
        bind=connection,
        expire_on_commit=False,
        autoflush=False,
    )
    session = session_factory()

    try:
        yield session
    finally:
        await session.close()
        await transaction.rollback()
        await connection.close()


# ─────────────────────────────────────────────
# FastAPI dependency override
# ─────────────────────────────────────────────
@pytest.fixture
def app(db_session: AsyncSession) -> Any:
    async def _override_get_session() -> AsyncIterator[AsyncSession]:
        yield db_session

    fastapi_app.dependency_overrides[get_session] = _override_get_session
    yield fastapi_app
    fastapi_app.dependency_overrides.clear()


@pytest.fixture
def client(app: Any) -> Iterator[TestClient]:
    with TestClient(app) as c:
        yield c


@pytest_asyncio.fixture
async def async_client(app: Any) -> AsyncIterator[AsyncClient]:
    from httpx import ASGITransport

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac


# ─────────────────────────────────────────────
# User fixtures
# ─────────────────────────────────────────────
@pytest_asyncio.fixture
async def test_user(db_session: AsyncSession) -> User:
    user = User(
        email=f"test-{uuid4().hex[:8]}@example.com",
        name="Test User",
        hashed_password=hash_password("Password123"),
        is_active=True,
        is_superuser=False,
    )
    db_session.add(user)
    await db_session.flush()
    await db_session.refresh(user)
    return user


@pytest_asyncio.fixture
async def admin_user(db_session: AsyncSession) -> User:
    user = User(
        email=f"admin-{uuid4().hex[:8]}@example.com",
        name="Admin User",
        hashed_password=hash_password("Password123"),
        is_active=True,
        is_superuser=True,
    )
    db_session.add(user)
    await db_session.flush()
    await db_session.refresh(user)
    return user


# ─────────────────────────────────────────────
# Auth headers
# ─────────────────────────────────────────────
@pytest.fixture
def auth_headers(test_user: User) -> dict[str, str]:
    token = create_access_token(str(test_user.id))
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def admin_headers(admin_user: User) -> dict[str, str]:
    token = create_access_token(str(admin_user.id))
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def auth_token(test_user: User) -> str:
    return create_access_token(str(test_user.id))


# ─────────────────────────────────────────────
# Misc
# ─────────────────────────────────────────────
@pytest.fixture
def sample_url() -> str:
    return "https://example.com"


@pytest.fixture
def phishing_url() -> str:
    return "https://shady-login.tk/verify"