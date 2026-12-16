"""
Rate limiting via slowapi + Redis.

Provides:
    limiter       — global Limiter instance (used in main.py)
    rate_limit    — decorator factory for route-level limits
    user_or_ip_key — key function: user ID when authenticated, IP otherwise
"""

from __future__ import annotations

from typing import Any, Callable

from fastapi import Request
from slowapi import Limiter
from slowapi.util import get_remote_address

from app.config import settings


# Key function — prefers authenticated user ID over IP
def user_or_ip_key(request: Request) -> str:
    """
    Rate-limit key resolver.

    If the request carries a decoded user (from middleware / auth), use that.
    Otherwise fall back to the client's IP address.
    """
    # `request.state.user_id` may be set by upstream middleware
    user_id = getattr(request.state, "user_id", None)
    if user_id:
        return f"user:{user_id}"

    # Try to pull user from JWT claim if present (best-effort)
    auth = request.headers.get("Authorization") or request.headers.get(
        "X-API-Key"
    )
    if auth:
        return f"auth:{hash(auth)}"

    return f"ip:{get_remote_address(request)}"


# Limiter instance
limiter = Limiter(
    key_func=user_or_ip_key,
    default_limits=[settings.RATE_LIMIT_DEFAULT] if settings.RATE_LIMIT_ENABLED else [],
    storage_uri=settings.REDIS_URL,
    strategy="fixed-window",
    headers_enabled=True,
    enabled=settings.RATE_LIMIT_ENABLED,
    swallow_errors=True,  # don't 500 the API if Redis is down
)


# Convenience decorators
def auth_limit() -> Callable[[Callable[..., Any]], Callable[..., Any]]:
    return limiter.limit(settings.RATE_LIMIT_AUTH)


def scan_limit() -> Callable[[Callable[..., Any]], Callable[..., Any]]:
    return limiter.limit(settings.RATE_LIMIT_SCAN)


def phishing_limit() -> Callable[[Callable[..., Any]], Callable[..., Any]]:
    return limiter.limit(settings.RATE_LIMIT_PHISHING)


def default_limit() -> Callable[[Callable[..., Any]], Callable[..., Any]]:
    return limiter.limit(settings.RATE_LIMIT_DEFAULT)


__all__ = [
    "limiter",
    "user_or_ip_key",
    "auth_limit",
    "scan_limit",
    "phishing_limit",
    "default_limit",
]