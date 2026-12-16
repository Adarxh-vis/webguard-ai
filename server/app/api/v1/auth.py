"""
Authentication endpoints — register, login, refresh, me.

Uses JWT access + refresh tokens. Passwords are hashed with bcrypt.
"""

from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Request, status
from sqlalchemy import select

from app.config import settings
from app.core.deps import CurrentUser, DbSession
from app.core.exceptions import (
    AuthenticationError,
    EmailAlreadyRegisteredError,
    InvalidCredentialsError,
    InvalidTokenError,
)
from app.core.rate_limit import limiter
from app.core.security import (
    create_access_token,
    create_password_reset_token,
    create_refresh_token,
    decode_token,
    get_token_expiry_seconds,
    hash_password,
    is_token_revoked,
    revoke_token,
    verify_password,
)
from app.logging import get_logger
from app.models.user import User
from app.schemas.auth import (
    AuthResponse,
    ForgotPasswordRequest,
    ForgotPasswordResponse,
    LoginRequest,
    RefreshRequest,
    RegisterRequest,
    ResetPasswordRequest,
    UserResponse,
)
from app.schemas.common import MessageResponse
from app.services.audit_log_service import record_audit_event

log = get_logger(__name__)
router = APIRouter()


# Helpers
def _user_to_response(user: User) -> UserResponse:
    return UserResponse(
        id=user.id,
        email=user.email,
        name=user.name,
        avatar_url=user.avatar_url,
        role="admin" if user.is_superuser else "user",
        created_at=user.created_at,
    )


def _build_auth_response(user: User) -> AuthResponse:
    access = create_access_token(str(user.id))
    refresh = create_refresh_token(str(user.id))
    return AuthResponse(
        access_token=access,
        refresh_token=refresh,
        token_type="bearer",
        expires_in=get_token_expiry_seconds("access"),
        user=_user_to_response(user),
    )


async def _find_user_by_email(db: DbSession, email: str) -> User | None:
    result = await db.execute(
        select(User).where(User.email == email.lower().strip())
    )
    return result.scalar_one_or_none()


# Register
@router.post(
    "/register",
    response_model=AuthResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new account",
)
async def register(
    payload: RegisterRequest,
    request: Request,
    db: DbSession,
) -> AuthResponse:
    email = payload.email.lower().strip()

    existing = await _find_user_by_email(db, email)
    if existing is not None:
        raise EmailAlreadyRegisteredError()

    user = User(
        email=email,
        name=payload.name.strip(),
        hashed_password=hash_password(payload.password),
        is_active=True,
        is_superuser=False,
    )
    db.add(user)
    await db.flush()
    await db.refresh(user)

    await record_audit_event(
        db,
        event_type="REGISTER",
        status="SUCCESS",
        user_id=user.id,
        user_email=user.email,
        request=request,
        details={"name": user.name},
    )

    log.info("user_registered", user_id=str(user.id), email=user.email)

    return _build_auth_response(user)


# Login
@router.post(
    "/login",
    response_model=AuthResponse,
    summary="Authenticate and receive JWT tokens",
)
async def login(
    payload: LoginRequest,
    request: Request,
    db: DbSession,
) -> AuthResponse:
    email = payload.email.lower().strip()
    user = await _find_user_by_email(db, email)

    if user is None or not verify_password(payload.password, user.hashed_password):
        # Generic error to prevent user enumeration
        await record_audit_event(
            db,
            event_type="LOGIN_FAILED",
            status="FAILURE",
            user_id=user.id if user else None,
            user_email=email,
            request=request,
            details={"reason": "invalid_credentials"},
        )
        await db.commit()
        log.info("login_failed", email=email)
        raise InvalidCredentialsError()

    if not user.is_active:
        await record_audit_event(
            db,
            event_type="LOGIN_FAILED",
            status="WARNING",
            user_id=user.id,
            user_email=user.email,
            request=request,
            details={"reason": "account_disabled"},
        )
        await db.commit()
        raise AuthenticationError("Account is disabled")

    await record_audit_event(
        db,
        event_type="LOGIN_SUCCESS",
        status="SUCCESS",
        user_id=user.id,
        user_email=user.email,
        request=request,
        details={"role": "admin" if user.is_superuser else "user"},
    )

    log.info("user_login", user_id=str(user.id), email=user.email)

    return _build_auth_response(user)


# Refresh
@router.post(
    "/refresh",
    response_model=AuthResponse,
    summary="Exchange a refresh token for new tokens",
)
async def refresh(payload: RefreshRequest, db: DbSession) -> AuthResponse:
    claims = decode_token(payload.refresh_token, expected_type="refresh")
    sub = claims.get("sub")
    if not sub:
        raise InvalidTokenError()

    from uuid import UUID

    try:
        user_id = UUID(sub)
    except (ValueError, TypeError) as exc:
        raise InvalidTokenError() from exc

    user = await db.get(User, user_id)
    if user is None or not user.is_active:
        raise InvalidTokenError("User is not available")

    return _build_auth_response(user)


# Me
@router.get(
    "/me",
    response_model=UserResponse,
    summary="Get the authenticated user",
)
async def me(current_user: CurrentUser) -> UserResponse:
    return _user_to_response(current_user)


# Logout (revokes JWT in Redis when available)
@router.post(
    "/logout",
    response_model=MessageResponse,
    summary="Log out and revoke active access token",
)
async def logout(
    request: Request,
    db: DbSession,
    current_user: CurrentUser,
) -> MessageResponse:
    auth_header = request.headers.get("authorization", "")
    if auth_header.lower().startswith("bearer "):
        raw_token = auth_header[7:].strip()
        try:
            claims = decode_token(raw_token, expected_type="access")
            jti = claims.get("jti")
            exp = claims.get("exp")
            ttl = max(60, int(exp - datetime.now(tz=timezone.utc).timestamp())) if exp else 3600
            redis = getattr(request.app.state, "redis", None)
            await revoke_token(redis, jti, ttl_seconds=ttl)
        except Exception:
            pass

    await record_audit_event(
        db,
        event_type="LOGOUT",
        status="SUCCESS",
        user_id=current_user.id,
        user_email=current_user.email,
        request=request,
    )
    log.info("user_logout", user_id=str(current_user.id))
    return MessageResponse(message="Logged out", code="OK")


# Password Reset Flow
@router.post(
    "/forgot-password",
    response_model=ForgotPasswordResponse,
    summary="Request a password reset token",
)
async def forgot_password(
    payload: ForgotPasswordRequest,
    request: Request,
    db: DbSession,
) -> ForgotPasswordResponse:
    email = payload.email.lower().strip()
    user = await _find_user_by_email(db, email)

    dev_token: str | None = None
    if user is not None and user.is_active:
        token = create_password_reset_token(str(user.id), expires_minutes=15)
        await record_audit_event(
            db,
            event_type="PASSWORD_RESET_REQUESTED",
            status="SUCCESS",
            user_id=user.id,
            user_email=user.email,
            request=request,
        )
        log.info("password_reset_requested", user_id=str(user.id), email=user.email)
        if not settings.is_production:
            dev_token = token

    return ForgotPasswordResponse(
        message="If an account with that email exists, a password reset link has been generated.",
        reset_token=dev_token,
    )


@router.post(
    "/reset-password",
    response_model=MessageResponse,
    summary="Reset password using a short-lived reset token",
)
async def reset_password(
    payload: ResetPasswordRequest,
    request: Request,
    db: DbSession,
) -> MessageResponse:
    claims = decode_token(payload.token, expected_type="reset")
    redis = getattr(request.app.state, "redis", None)
    jti = claims.get("jti")
    if await is_token_revoked(redis, jti):
        raise InvalidTokenError("This password reset token has already been used.")

    sub = claims.get("sub")
    if not sub:
        raise InvalidTokenError()

    from uuid import UUID

    try:
        user_id = UUID(sub)
    except (ValueError, TypeError) as exc:
        raise InvalidTokenError() from exc

    user = await db.get(User, user_id)
    if user is None or not user.is_active:
        raise InvalidTokenError("Account is unavailable")

    user.hashed_password = hash_password(payload.new_password)
    db.add(user)
    await db.flush()

    await revoke_token(redis, jti, ttl_seconds=900)
    await record_audit_event(
        db,
        event_type="PASSWORD_RESET_COMPLETED",
        status="SUCCESS",
        user_id=user.id,
        user_email=user.email,
        request=request,
    )
    log.info("password_reset_completed", user_id=str(user.id))
    return MessageResponse(message="Your password has been reset successfully. You can now sign in.", code="OK")


__all__ = ["router"]