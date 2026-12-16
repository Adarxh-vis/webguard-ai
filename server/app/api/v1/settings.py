"""
Settings endpoints — profile, password, API keys, preferences.

All routes are user-scoped. API keys are shown once on creation; only the
SHA-256 hash is persisted.
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any
from uuid import UUID

from fastapi import APIRouter, HTTPException, Request, Response, status
from pydantic import Field, HttpUrl
from sqlalchemy import desc, select

from app.core.deps import CurrentUser, DbSession
from app.core.exceptions import (
    AuthorizationError,
    InvalidCredentialsError,
    NotFoundError,
)
from app.core.security import (
    generate_api_key,
    hash_password,
    verify_password,
)
from app.logging import get_logger
from app.models.api_key import ApiKey
from app.models.webhook import WebhookEndpoint
from app.schemas.auth import (
    ApiKeyCreateRequest,
    ApiKeyCreateResponse,
    ApiKeyResponse,
    ChangePasswordRequest,
    UpdateProfileRequest,
    UserResponse,
)
from app.schemas.common import ORMModel, StrictModel
from app.services.audit_log_service import record_audit_event
from app.services.webhook_service import send_webhook_request

log = get_logger(__name__)
router = APIRouter()


# Helpers
def _to_user_response(user) -> UserResponse:  # type: ignore[no-untyped-def]
    return UserResponse(
        id=user.id,
        email=user.email,
        name=user.name,
        avatar_url=user.avatar_url,
        role="admin" if user.is_superuser else "user",
        created_at=user.created_at,
    )


def _to_api_key_response(key: ApiKey) -> ApiKeyResponse:
    return ApiKeyResponse(
        id=key.id,
        name=key.name,
        prefix=key.prefix,
        created_at=key.created_at,
        last_used_at=key.last_used_at,
        expires_at=key.expires_at,
    )


# Profile
@router.get(
    "/profile",
    response_model=UserResponse,
    summary="Get the current user's profile",
)
async def get_profile(current_user: CurrentUser) -> UserResponse:
    return _to_user_response(current_user)


@router.patch(
    "/profile",
    response_model=UserResponse,
    summary="Update the current user's profile",
)
async def update_profile(
    payload: UpdateProfileRequest,
    db: DbSession,
    current_user: CurrentUser,
) -> UserResponse:
    if payload.name is not None:
        current_user.name = payload.name.strip()
    if payload.avatar_url is not None:
        current_user.avatar_url = payload.avatar_url.strip() or None

    db.add(current_user)
    await db.flush()
    await db.refresh(current_user)

    log.info("profile_updated", user_id=str(current_user.id))
    return _to_user_response(current_user)


# Change password
@router.post(
    "/profile/password",
    status_code=status.HTTP_204_NO_CONTENT,
    response_class=Response,
    response_model=None,
    summary="Change the current user's password",
)
async def change_password(
    payload: ChangePasswordRequest,
    request: Request,
    db: DbSession,
    current_user: CurrentUser,
) -> None:
    if not verify_password(payload.current_password, current_user.hashed_password):
        raise InvalidCredentialsError("Current password is incorrect")

    if payload.new_password == payload.current_password:
        raise AuthorizationError("New password must differ from the current one")

    current_user.hashed_password = hash_password(payload.new_password)
    db.add(current_user)
    await db.flush()

    await record_audit_event(
        db,
        event_type="PASSWORD_CHANGED",
        status="SUCCESS",
        user_id=current_user.id,
        user_email=current_user.email,
        request=request,
    )
    log.info("password_changed", user_id=str(current_user.id))


# API keys
@router.get(
    "/api-keys",
    response_model=list[ApiKeyResponse],
    summary="List API keys for the current user",
)
async def list_api_keys(
    db: DbSession,
    current_user: CurrentUser,
) -> list[ApiKeyResponse]:
    rows = await db.execute(
        select(ApiKey)
        .where(ApiKey.user_id == current_user.id)
        .order_by(desc(ApiKey.created_at))
    )
    keys = list(rows.scalars().all())
    return [_to_api_key_response(k) for k in keys]


@router.post(
    "/api-keys",
    response_model=ApiKeyCreateResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new API key",
)
async def create_api_key(
    payload: ApiKeyCreateRequest,
    request: Request,
    db: DbSession,
    current_user: CurrentUser,
) -> ApiKeyCreateResponse:
    plaintext, prefix, key_hash = generate_api_key(live=True)

    expires_at: datetime | None = None
    if payload.expires_in_days:
        expires_at = datetime.now(tz=timezone.utc) + timedelta(
            days=payload.expires_in_days
        )

    key = ApiKey(
        user_id=current_user.id,
        name=payload.name.strip(),
        prefix=prefix,
        key_hash=key_hash,
        is_active=True,
        expires_at=expires_at,
    )
    db.add(key)
    await db.flush()
    await db.refresh(key)

    await record_audit_event(
        db,
        event_type="API_KEY_CREATED",
        status="SUCCESS",
        user_id=current_user.id,
        user_email=current_user.email,
        request=request,
        details={"key_name": key.name, "prefix": prefix},
    )

    log.info(
        "api_key_created",
        user_id=str(current_user.id),
        key_id=str(key.id),
        prefix=prefix,
    )

    return ApiKeyCreateResponse(
        api_key=_to_api_key_response(key),
        key=plaintext,
    )


@router.delete(
    "/api-keys/{key_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    response_class=Response,
    response_model=None,
    summary="Revoke an API key",
)
async def revoke_api_key(
    key_id: UUID,
    request: Request,
    db: DbSession,
    current_user: CurrentUser,
) -> None:
    key = await db.get(ApiKey, key_id)
    if key is None or key.user_id != current_user.id:
        raise NotFoundError("API key not found")

    key_name = key.name
    await db.delete(key)
    await record_audit_event(
        db,
        event_type="API_KEY_REVOKED",
        status="SUCCESS",
        user_id=current_user.id,
        user_email=current_user.email,
        request=request,
        details={"key_name": key_name, "key_id": str(key_id)},
    )
    log.info("api_key_revoked", user_id=str(current_user.id), key_id=str(key_id))


# Webhooks & Alert Integrations
class WebhookCreateRequest(StrictModel):
    name: str = Field(min_length=1, max_length=100)
    url: HttpUrl
    secret: str | None = Field(default=None, max_length=128)
    events: list[str] = Field(
        default_factory=lambda: ["critical_finding", "phishing_detected", "scan_completed"]
    )


class WebhookResponse(ORMModel):
    id: UUID
    name: str
    url: str
    has_secret: bool
    events: list[str]
    is_active: bool
    last_triggered_at: datetime | None = None
    last_status_code: int | None = None
    created_at: datetime


class WebhookTestResponse(StrictModel):
    success: bool
    status_code: int | None = None
    error: str | None = None


def _to_webhook_response(w: WebhookEndpoint) -> WebhookResponse:
    return WebhookResponse(
        id=w.id,
        name=w.name,
        url=w.url,
        has_secret=bool(w.secret),
        events=list(w.events or []),
        is_active=w.is_active,
        last_triggered_at=w.last_triggered_at,
        last_status_code=w.last_status_code,
        created_at=w.created_at,
    )


@router.get("/webhooks", response_model=list[WebhookResponse], summary="List alert webhooks")
async def list_webhooks(db: DbSession, current_user: CurrentUser) -> list[WebhookResponse]:
    rows = await db.execute(
        select(WebhookEndpoint)
        .where(WebhookEndpoint.user_id == current_user.id)
        .order_by(desc(WebhookEndpoint.created_at))
    )
    return [_to_webhook_response(w) for w in rows.scalars().all()]


@router.post(
    "/webhooks",
    response_model=WebhookResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new alert webhook",
)
async def create_webhook(
    payload: WebhookCreateRequest,
    request: Request,
    db: DbSession,
    current_user: CurrentUser,
) -> WebhookResponse:
    hook = WebhookEndpoint(
        user_id=current_user.id,
        name=payload.name.strip(),
        url=str(payload.url),
        secret=(payload.secret or "").strip() or None,
        events=payload.events,
        is_active=True,
    )
    db.add(hook)
    await db.flush()
    await db.refresh(hook)

    await record_audit_event(
        db,
        event_type="WEBHOOK_CREATED",
        status="SUCCESS",
        user_id=current_user.id,
        user_email=current_user.email,
        request=request,
        details={"webhook_name": hook.name},
    )
    return _to_webhook_response(hook)


@router.delete(
    "/webhooks/{webhook_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    response_class=Response,
    response_model=None,
    summary="Delete a webhook endpoint",
)
async def delete_webhook(
    webhook_id: UUID,
    db: DbSession,
    current_user: CurrentUser,
) -> None:
    hook = await db.get(WebhookEndpoint, webhook_id)
    if hook is None or hook.user_id != current_user.id:
        raise NotFoundError("Webhook not found")
    await db.delete(hook)


@router.post(
    "/webhooks/{webhook_id}/test",
    response_model=WebhookTestResponse,
    summary="Send a test alert payload to a webhook",
)
async def test_webhook(
    webhook_id: UUID,
    db: DbSession,
    current_user: CurrentUser,
) -> WebhookTestResponse:
    hook = await db.get(WebhookEndpoint, webhook_id)
    if hook is None or hook.user_id != current_user.id:
        raise NotFoundError("Webhook not found")

    ok, code, err = await send_webhook_request(
        hook,
        "test_alert",
        {
            "summary": "Test security alert from WebGuard AI",
            "user": current_user.email,
            "severity": "info",
        },
    )
    db.add(hook)
    await db.flush()
    return WebhookTestResponse(success=ok, status_code=code, error=err)


# Preferences (stateless — persisted client-side)
@router.get(
    "/preferences",
    summary="Get user preferences (stateless — persisted client-side)",
)
async def get_preferences(current_user: CurrentUser) -> dict[str, object]:
    return {
        "emailNotifications": True,
        "scanCompleteAlerts": True,
        "weeklyDigest": False,
        "compactMode": False,
    }


__all__ = ["router"]