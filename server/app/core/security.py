"""
Security primitives — password hashing, JWT tokens, API key generation.

- Password hashing: bcrypt via passlib
- JWT: python-jose, HS256 by default, issuer + audience claims enforced
- API keys: `wg_live_<32-byte-urlsafe>` format; only SHA-256 hash persisted
"""

from __future__ import annotations

import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from typing import Any, Literal

from jose import JWTError, jwt
from passlib.context import CryptContext

from app.config import settings
from app.core.exceptions import InvalidTokenError, TokenExpiredError

# Password hashing
_pwd_context = CryptContext(
    schemes=["bcrypt"],
    deprecated="auto",
    bcrypt__rounds=settings.BCRYPT_ROUNDS,
)


def hash_password(password: str) -> str:
    """Hash a plaintext password. Returns a bcrypt hash string."""
    return _pwd_context.hash(password)


def verify_password(plain: str, hashed: str) -> bool:
    """Verify a plaintext password against a bcrypt hash."""
    try:
        return _pwd_context.verify(plain, hashed)
    except Exception:
        return False


def needs_rehash(hashed: str) -> bool:
    """True if the stored hash uses outdated parameters and should be rehashed."""
    try:
        return _pwd_context.needs_update(hashed)
    except Exception:
        return False


# JWT
TokenType = Literal["access", "refresh", "reset"]

JWT_ISSUER = "webguard-ai"
JWT_AUDIENCE = "webguard-ai-client"


def _create_token(
    subject: str,
    token_type: TokenType,
    expires_delta: timedelta,
    extra_claims: dict[str, Any] | None = None,
) -> str:
    now = datetime.now(tz=timezone.utc)
    payload: dict[str, Any] = {
        "sub": subject,
        "type": token_type,
        "iat": int(now.timestamp()),
        "nbf": int(now.timestamp()),
        "exp": int((now + expires_delta).timestamp()),
        "iss": JWT_ISSUER,
        "aud": JWT_AUDIENCE,
        "jti": secrets.token_urlsafe(16),
    }
    if extra_claims:
        payload.update(extra_claims)
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def create_access_token(
    subject: str,
    expires_minutes: int | None = None,
    extra_claims: dict[str, Any] | None = None,
) -> str:
    minutes = expires_minutes or settings.ACCESS_TOKEN_EXPIRE_MINUTES
    return _create_token(
        subject=subject,
        token_type="access",
        expires_delta=timedelta(minutes=minutes),
        extra_claims=extra_claims,
    )


def create_refresh_token(
    subject: str,
    expires_days: int | None = None,
) -> str:
    days = expires_days or settings.REFRESH_TOKEN_EXPIRE_DAYS
    return _create_token(
        subject=subject,
        token_type="refresh",
        expires_delta=timedelta(days=days),
    )


def create_password_reset_token(subject: str, expires_minutes: int = 15) -> str:
    """Create a short-lived password reset token."""
    return _create_token(
        subject=subject,
        token_type="reset",
        expires_delta=timedelta(minutes=expires_minutes),
    )


async def revoke_token(redis: Any, jti: str | None, ttl_seconds: int = 3600) -> None:
    """Record a revoked JWT JTI in Redis until expiry."""
    if redis is None or not jti:
        return
    try:
        await redis.set(f"revoked_jwt:{jti}", "1", ex=max(60, ttl_seconds))
    except Exception:
        pass


async def is_token_revoked(redis: Any, jti: str | None) -> bool:
    """Return True if a JWT JTI has been explicitly revoked."""
    if redis is None or not jti:
        return False
    try:
        return bool(await redis.exists(f"revoked_jwt:{jti}"))
    except Exception:
        return False


def decode_token(token: str, expected_type: TokenType | None = None) -> dict[str, Any]:
    """
    Decode and validate a JWT. Raises `TokenExpiredError` or `InvalidTokenError`.
    """
    try:
        payload = jwt.decode(
            token,
            settings.SECRET_KEY,
            algorithms=[settings.JWT_ALGORITHM],
            audience=JWT_AUDIENCE,
            issuer=JWT_ISSUER,
            options={"require": ["exp", "iat", "sub", "type"]},
        )
    except JWTError as exc:
        msg = str(exc).lower()
        if "expired" in msg:
            raise TokenExpiredError() from exc
        raise InvalidTokenError() from exc

    if expected_type is not None and payload.get("type") != expected_type:
        raise InvalidTokenError(f"Expected {expected_type} token")

    return payload


def get_token_expiry_seconds(token_type: TokenType) -> int:
    """Return configured lifetime in seconds for the given token type."""
    if token_type == "access":
        return settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60
    return settings.REFRESH_TOKEN_EXPIRE_DAYS * 86400


# API Keys
API_KEY_BYTES = 32


def generate_api_key(live: bool = True) -> tuple[str, str, str]:
    """
    Generate a new API key.

    Returns:
        (plaintext_key, prefix, sha256_hash)

    The plaintext is shown to the user once. Only the hash is persisted.
    """
    prefix = "wg_live_" if live else "wg_test_"
    secret = secrets.token_urlsafe(API_KEY_BYTES)
    plaintext = f"{prefix}{secret}"
    display_prefix = plaintext[: len(prefix) + 4]
    key_hash = hash_api_key(plaintext)
    return plaintext, display_prefix, key_hash


def hash_api_key(plaintext: str) -> str:
    """SHA-256 hex digest of the API key."""
    return hashlib.sha256(plaintext.encode("utf-8")).hexdigest()


def constant_time_compare(a: str, b: str) -> bool:
    """Constant-time string comparison to prevent timing attacks."""
    return secrets.compare_digest(a, b)


__all__ = [
    "hash_password",
    "verify_password",
    "needs_rehash",
    "create_access_token",
    "create_refresh_token",
    "create_password_reset_token",
    "decode_token",
    "get_token_expiry_seconds",
    "revoke_token",
    "is_token_revoked",
    "generate_api_key",
    "hash_api_key",
    "constant_time_compare",
    "TokenType",
]