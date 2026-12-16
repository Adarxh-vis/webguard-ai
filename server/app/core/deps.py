"""
FastAPI dependency injectors — current user, optional user, API key auth.

All auth-related dependencies live here so routes stay declarative.
"""

from __future__ import annotations

from typing import Annotated
from uuid import UUID

from fastapi import Depends, Header, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import (
    AuthenticationError,
    AuthorizationError,
    InvalidTokenError,
)
from app.core.security import decode_token, hash_api_key, is_token_revoked
from app.db.session import get_session
from app.logging import user_id_ctx
from app.models.api_key import ApiKey
from app.models.user import User


# Bearer token extractor (auto_error=False so we can handle missing gracefully)
_bearer_scheme = HTTPBearer(auto_error=False, scheme_name="JWTBearer")


# Session dependency alias
DbSession = Annotated[AsyncSession, Depends(get_session)]


# Internal helpers
async def _get_user_by_id(db: AsyncSession, user_id: UUID) -> User | None:
    result = await db.execute(select(User).where(User.id == user_id))
    return result.scalar_one_or_none()


async def _get_user_by_api_key(db: AsyncSession, raw_key: str) -> User | None:
    key_hash = hash_api_key(raw_key)
    result = await db.execute(
        select(ApiKey).where(ApiKey.key_hash == key_hash, ApiKey.is_active.is_(True))
    )
    api_key = result.scalar_one_or_none()
    if api_key is None or not api_key.is_usable:
        return None

    # Touch last_used_at without blocking the request
    from datetime import datetime, timezone

    api_key.last_used_at = datetime.now(tz=timezone.utc)
    await db.flush()

    result = await db.execute(select(User).where(User.id == api_key.user_id))
    return result.scalar_one_or_none()


# Current user (required)
async def get_current_user(
    request: Request,
    db: DbSession,
    credentials: Annotated[
        HTTPAuthorizationCredentials | None, Depends(_bearer_scheme)
    ] = None,
    x_api_key: Annotated[str | None, Header(alias="X-API-Key")] = None,
) -> User:
    """
    Resolve the current user from either:
      - Bearer JWT in the Authorization header, or
      - X-API-Key header for programmatic access.

    Raises AuthenticationError if neither is present or valid.
    """

    # API key auth takes precedence
    if x_api_key:
        user = await _get_user_by_api_key(db, x_api_key)
        if user is None:
            raise InvalidTokenError("Invalid or inactive API key")
        if not user.is_active:
            raise AuthorizationError("Account is disabled")
        user_id_ctx.set(str(user.id))
        return user

    if credentials is None or not credentials.credentials:
        raise AuthenticationError("Missing authentication credentials")

    payload = decode_token(credentials.credentials, expected_type="access")
    redis = getattr(request.app.state, "redis", None)
    if await is_token_revoked(redis, payload.get("jti")):
        raise InvalidTokenError("Session has been revoked. Please sign in again.")

    sub = payload.get("sub")
    if not sub:
        raise InvalidTokenError()

    try:
        user_id = UUID(sub)
    except (ValueError, TypeError) as exc:
        raise InvalidTokenError("Malformed subject claim") from exc

    user = await _get_user_by_id(db, user_id)
    if user is None:
        raise InvalidTokenError("User no longer exists")
    if not user.is_active:
        raise AuthorizationError("Account is disabled")

    user_id_ctx.set(str(user.id))
    return user


# Current user (optional)
async def get_optional_user(
    request: Request,
    db: DbSession,
    credentials: Annotated[
        HTTPAuthorizationCredentials | None, Depends(_bearer_scheme)
    ] = None,
    x_api_key: Annotated[str | None, Header(alias="X-API-Key")] = None,
) -> User | None:
    """Like get_current_user but returns None instead of raising."""
    try:
        return await get_current_user(
            request=request, db=db, credentials=credentials, x_api_key=x_api_key
        )
    except Exception:
        return None


# Superuser
async def get_current_superuser(
    current_user: Annotated[User, Depends(get_current_user)],
) -> User:
    if not current_user.is_superuser:
        raise AuthorizationError("Superuser access required")
    return current_user


# Redis dependency
async def get_redis(request: Request):  # type: ignore[no-untyped-def]
    """Return the shared Redis client attached during lifespan startup."""
    redis = getattr(request.app.state, "redis", None)
    if redis is None:
        from app.core.exceptions import RedisError

        raise RedisError("Redis is not available")
    return redis


# Phishing engine dependency
async def get_phishing_engine(request: Request):  # type: ignore[no-untyped-def]
    """Return the loaded PhishingEngine or None if not initialized."""
    return getattr(request.app.state, "phishing_engine", None)


# Type aliases for route signatures
CurrentUser = Annotated[User, Depends(get_current_user)]
OptionalUser = Annotated[User | None, Depends(get_optional_user)]
SuperUser = Annotated[User, Depends(get_current_superuser)]


__all__ = [
    "DbSession",
    "CurrentUser",
    "OptionalUser",
    "SuperUser",
    "get_current_user",
    "get_optional_user",
    "get_current_superuser",
    "get_redis",
    "get_phishing_engine",
]