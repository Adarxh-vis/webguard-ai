"""
Helper to persist security audit log events consistently across routes.
"""

from __future__ import annotations

from typing import Any
from uuid import UUID

from fastapi import Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.logging import get_logger
from app.models.audit_log import SecurityAuditLog

log = get_logger(__name__)


def extract_client_meta(request: Request | None) -> tuple[str | None, str | None]:
    """Return (ip_address, user_agent) safely from a FastAPI Request."""
    if request is None:
        return None, None
    forwarded = request.headers.get("x-forwarded-for")
    ip = forwarded.split(",")[0].strip() if forwarded else (
        request.client.host if request.client else None
    )
    ua = request.headers.get("user-agent")
    if ua and len(ua) > 250:
        ua = ua[:250]
    return ip, ua


async def record_audit_event(
    db: AsyncSession,
    *,
    event_type: str,
    status: str = "SUCCESS",
    user_id: UUID | None = None,
    user_email: str | None = None,
    request: Request | None = None,
    details: dict[str, Any] | None = None,
) -> None:
    """Insert a SecurityAuditLog row without breaking the caller on logging errors."""
    try:
        ip, ua = extract_client_meta(request)
        async with db.begin_nested():
            entry = SecurityAuditLog(
                user_id=user_id,
                user_email=user_email,
                event_type=event_type,
                status=status,
                ip_address=ip,
                user_agent=ua,
                details=details,
            )
            db.add(entry)
            await db.flush()
    except Exception as exc:
        log.warning("audit_log_write_failed", event_type=event_type, error=str(exc))


__all__ = ["record_audit_event", "extract_client_meta"]
