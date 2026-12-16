"""
Admin endpoints — system statistics, user management, global scan inspections,
and operational controls with full administrative access.
"""

from __future__ import annotations

import asyncio
import os
import platform
import sys
import time
from datetime import datetime, timezone
from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from pydantic import EmailStr, Field
from redis.asyncio import Redis
from sqlalchemy import delete, func, select, update
from sqlalchemy.orm import selectinload

from app import __version__
from app.config import settings
from app.core.deps import CurrentUser, DbSession
from app.core.exceptions import AuthorizationError
from app.core.security import hash_password
from app.logging import get_logger
from app.models.api_key import ApiKey
from app.models.audit_finding import AuditFinding, FindingSeverity
from app.models.audit_log import SecurityAuditLog
from app.models.scan import Scan, ScanStatus, ScanType
from app.models.target import Target
from app.models.user import User
from app.schemas.common import MessageResponse, StrictModel
from app.services.audit_log_service import record_audit_event
from app.tasks.celery_app import celery_app

log = get_logger(__name__)
router = APIRouter()


# Access Gate
def require_admin(current_user: CurrentUser) -> User:
    """Enforce that the requesting user is a superuser / admin."""
    if not current_user.is_superuser:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrative privileges required to access this endpoint.",
        )
    return current_user


AdminUser = Annotated[User, Depends(require_admin)]


# Request / Response Schemas
class AdminStatsResponse(StrictModel):
    total_users: int
    active_users: int
    admin_users: int
    total_scans: int
    audit_scans: int
    phishing_scans: int
    running_scans: int
    completed_scans: int
    failed_scans: int
    critical_findings: int
    high_findings: int
    system_status: dict[str, Any]


class AdminUserItem(StrictModel):
    id: UUID
    name: str
    email: str
    role: str
    is_active: bool
    is_superuser: bool
    created_at: datetime
    scans_count: int
    api_keys_count: int


class AdminCreateUserRequest(StrictModel):
    name: str = Field(min_length=2, max_length=64)
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)
    role: str = "user"  # "admin" | "user"
    is_active: bool = True


class AdminUpdateUserRequest(StrictModel):
    name: str | None = Field(default=None, min_length=2, max_length=64)
    email: EmailStr | None = None
    role: str | None = None  # "admin" | "user"
    is_active: bool | None = None


class AdminResetPasswordRequest(StrictModel):
    new_password: str = Field(min_length=6, max_length=128)


class AdminScanItem(StrictModel):
    id: UUID
    user_id: UUID | None
    user_name: str | None
    user_email: str | None
    scan_type: str
    status: str
    target_url: str
    score: int | None
    verdict: str | None
    duration_ms: int | None
    created_at: datetime
    findings_count: int


# Statistics & System Health
@router.get("/stats", response_model=AdminStatsResponse, summary="Get full administrative system metrics")
async def get_admin_stats(
    request: Request,
    admin: AdminUser,
    db: DbSession,
) -> AdminStatsResponse:
    # User counts
    total_users = await db.scalar(select(func.count(User.id))) or 0
    active_users = await db.scalar(select(func.count(User.id)).where(User.is_active.is_(True))) or 0
    admin_users = await db.scalar(select(func.count(User.id)).where(User.is_superuser.is_(True))) or 0

    # Scan counts
    total_scans = await db.scalar(select(func.count(Scan.id))) or 0
    audit_scans = await db.scalar(
        select(func.count(Scan.id)).where(Scan.scan_type.in_([ScanType.AUDIT, ScanType.COMPREHENSIVE]))
    ) or 0
    phishing_scans = await db.scalar(
        select(func.count(Scan.id)).where(Scan.scan_type == ScanType.PHISHING)
    ) or 0
    running_scans = await db.scalar(
        select(func.count(Scan.id)).where(Scan.status.in_([ScanStatus.QUEUED, ScanStatus.RUNNING]))
    ) or 0
    completed_scans = await db.scalar(
        select(func.count(Scan.id)).where(Scan.status == ScanStatus.COMPLETED)
    ) or 0
    failed_scans = await db.scalar(
        select(func.count(Scan.id)).where(Scan.status == ScanStatus.FAILED)
    ) or 0

    # Finding severities
    crit_count = await db.scalar(
        select(func.count(AuditFinding.id)).where(AuditFinding.severity == FindingSeverity.CRITICAL)
    ) or 0
    high_count = await db.scalar(
        select(func.count(AuditFinding.id)).where(AuditFinding.severity == FindingSeverity.HIGH)
    ) or 0

    # Redis ping
    redis = getattr(request.app.state, "redis", None)
    redis_alive = False
    redis_keys_count = 0
    if redis is not None:
        try:
            await redis.ping()
            redis_alive = True
            redis_keys_count = await redis.dbsize()
        except Exception:
            pass

    # Celery ping
    celery_alive = False
    celery_workers: list[str] = []
    try:
        loop = asyncio.get_running_loop()
        pings = await loop.run_in_executor(None, lambda: celery_app.control.ping(timeout=0.3))
        if pings:
            celery_alive = True
            for p in pings:
                celery_workers.extend(list(p.keys()))
    except Exception:
        pass

    system_status = {
        "version": __version__,
        "environment": settings.ENVIRONMENT,
        "demo_mode": settings.DEMO_MODE,
        "python_version": sys.version.split()[0],
        "platform": platform.platform(),
        "database_connected": True,
        "redis_connected": redis_alive,
        "redis_keys_count": redis_keys_count,
        "celery_connected": celery_alive,
        "active_celery_workers": celery_workers,
        "active_queues": ["audit", "phishing", "reports", "default"],
    }

    return AdminStatsResponse(
        total_users=total_users,
        active_users=active_users,
        admin_users=admin_users,
        total_scans=total_scans,
        audit_scans=audit_scans,
        phishing_scans=phishing_scans,
        running_scans=running_scans,
        completed_scans=completed_scans,
        failed_scans=failed_scans,
        critical_findings=crit_count,
        high_findings=high_count,
        system_status=system_status,
    )


# User Management
@router.get("/users", response_model=list[AdminUserItem], summary="List all platform users")
async def list_users(
    admin: AdminUser,
    db: DbSession,
    search: str | None = None,
) -> list[AdminUserItem]:
    stmt = (
        select(
            User,
            func.count(func.distinct(Scan.id)).label("scans_count"),
            func.count(func.distinct(ApiKey.id)).label("api_keys_count"),
        )
        .outerjoin(Scan, Scan.user_id == User.id)
        .outerjoin(ApiKey, ApiKey.user_id == User.id)
        .group_by(User.id)
        .order_by(User.created_at.desc())
    )

    if search:
        s = f"%{search.strip().lower()}%"
        stmt = stmt.where((User.email.ilike(s)) | (User.name.ilike(s)))

    result = await db.execute(stmt)
    rows = result.all()

    items: list[AdminUserItem] = []
    for user, scans_count, api_keys_count in rows:
        items.append(
            AdminUserItem(
                id=user.id,
                name=user.name,
                email=user.email,
                role="admin" if user.is_superuser else "user",
                is_active=user.is_active,
                is_superuser=user.is_superuser,
                created_at=user.created_at,
                scans_count=scans_count or 0,
                api_keys_count=api_keys_count or 0,
            )
        )
    return items


@router.post("/users", response_model=AdminUserItem, status_code=status.HTTP_201_CREATED, summary="Create a new user")
async def create_user(
    payload: AdminCreateUserRequest,
    admin: AdminUser,
    db: DbSession,
) -> AdminUserItem:
    email = payload.email.lower().strip()
    existing = await db.scalar(select(User).where(User.email == email))
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email is already registered")

    new_user = User(
        name=payload.name.strip(),
        email=email,
        hashed_password=hash_password(payload.password),
        is_superuser=(payload.role == "admin"),
        is_active=payload.is_active,
    )
    db.add(new_user)
    await db.flush()

    return AdminUserItem(
        id=new_user.id,
        name=new_user.name,
        email=new_user.email,
        role="admin" if new_user.is_superuser else "user",
        is_active=new_user.is_active,
        is_superuser=new_user.is_superuser,
        created_at=new_user.created_at,
        scans_count=0,
        api_keys_count=0,
    )


@router.patch("/users/{user_id}", response_model=AdminUserItem, summary="Update user status or permissions")
async def update_user(
    user_id: UUID,
    payload: AdminUpdateUserRequest,
    admin: AdminUser,
    db: DbSession,
) -> AdminUserItem:
    user = await db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    if payload.name is not None:
        user.name = payload.name.strip()
    if payload.email is not None:
        new_email = payload.email.lower().strip()
        if new_email != user.email:
            existing = await db.scalar(select(User).where(User.email == new_email))
            if existing:
                raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already taken")
            user.email = new_email
    if payload.role is not None:
        user.is_superuser = (payload.role == "admin")
    if payload.is_active is not None:
        user.is_active = payload.is_active

    await db.flush()

    await record_audit_event(
        db,
        event_type="ADMIN_USER_UPDATED",
        status="SUCCESS",
        user_id=admin.id,
        user_email=admin.email,
        details={"target_user": user.email, "role": "admin" if user.is_superuser else "user", "is_active": user.is_active},
    )

    scans_count = await db.scalar(select(func.count(Scan.id)).where(Scan.user_id == user.id)) or 0
    api_keys_count = await db.scalar(select(func.count(ApiKey.id)).where(ApiKey.user_id == user.id)) or 0

    return AdminUserItem(
        id=user.id,
        name=user.name,
        email=user.email,
        role="admin" if user.is_superuser else "user",
        is_active=user.is_active,
        is_superuser=user.is_superuser,
        created_at=user.created_at,
        scans_count=scans_count,
        api_keys_count=api_keys_count,
    )


@router.post("/users/{user_id}/reset-password", response_model=MessageResponse, summary="Reset user password")
async def reset_password(
    user_id: UUID,
    payload: AdminResetPasswordRequest,
    admin: AdminUser,
    db: DbSession,
) -> MessageResponse:
    user = await db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    user.hashed_password = hash_password(payload.new_password)
    await db.flush()

    return MessageResponse(message=f"Password for {user.email} successfully updated.", code="OK")


@router.delete("/users/{user_id}", response_model=MessageResponse, summary="Delete user account")
async def delete_user(
    user_id: UUID,
    admin: AdminUser,
    db: DbSession,
) -> MessageResponse:
    if user_id == admin.id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="You cannot delete your own account.")

    user = await db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    target_email = user.email
    await db.delete(user)
    await db.flush()

    await record_audit_event(
        db,
        event_type="ADMIN_USER_DELETED",
        status="WARNING",
        user_id=admin.id,
        user_email=admin.email,
        details={"deleted_email": target_email},
    )

    return MessageResponse(message=f"User {target_email} permanently removed.", code="OK")


# Global Scans Inspector (Full Access)
@router.get("/scans", response_model=list[AdminScanItem], summary="List all scans across all users")
async def list_global_scans(
    admin: AdminUser,
    db: DbSession,
    scan_type: ScanType | None = None,
    scan_status: ScanStatus | None = None,
    limit: int = Query(default=50, ge=1, le=200),
) -> list[AdminScanItem]:
    stmt = (
        select(
            Scan,
            Target.base_url.label("target_url"),
            User.name.label("user_name"),
            User.email.label("user_email"),
            func.count(AuditFinding.id).label("findings_count"),
        )
        .join(Target, Target.id == Scan.target_id)
        .outerjoin(User, User.id == Scan.user_id)
        .outerjoin(AuditFinding, AuditFinding.scan_id == Scan.id)
        .group_by(Scan.id, Target.base_url, User.name, User.email)
        .order_by(Scan.created_at.desc())
        .limit(limit)
    )

    if scan_type:
        stmt = stmt.where(Scan.scan_type == scan_type)
    if scan_status:
        stmt = stmt.where(Scan.status == scan_status)

    result = await db.execute(stmt)
    rows = result.all()

    items: list[AdminScanItem] = []
    for scan, target_url, user_name, user_email, findings_count in rows:
        duration_ms = None
        if scan.started_at and scan.completed_at:
            duration_ms = int((scan.completed_at - scan.started_at).total_seconds() * 1000)

        items.append(
            AdminScanItem(
                id=scan.id,
                user_id=scan.user_id,
                user_name=user_name,
                user_email=user_email,
                scan_type=scan.scan_type.value,
                status=scan.status.value,
                target_url=target_url,
                score=scan.safety_score,
                verdict=scan.phishing_verdict.value if scan.phishing_verdict else None,
                duration_ms=duration_ms,
                created_at=scan.created_at,
                findings_count=findings_count or 0,
            )
        )
    return items


@router.delete("/scans/{scan_id}", response_model=MessageResponse, summary="Delete any scan platform-wide")
async def delete_scan(
    scan_id: UUID,
    admin: AdminUser,
    db: DbSession,
) -> MessageResponse:
    scan = await db.get(Scan, scan_id)
    if not scan:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scan not found")

    await db.delete(scan)
    await db.flush()

    return MessageResponse(message=f"Scan {scan_id} deleted successfully.", code="OK")


# Maintenance Operations
@router.post("/maintenance/clear-cache", response_model=MessageResponse, summary="Purge Redis operational cache")
async def clear_cache(
    request: Request,
    admin: AdminUser,
    db: DbSession,
) -> MessageResponse:
    redis = getattr(request.app.state, "redis", None)
    if redis is None:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Redis is not available")
    try:
        await redis.flushdb()
        await record_audit_event(
            db,
            event_type="ADMIN_CACHE_PURGED",
            status="WARNING",
            user_id=admin.id,
            user_email=admin.email,
            request=request,
        )
        return MessageResponse(message="Redis cache successfully purged.", code="OK")
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=f"Cache flush failed: {exc}")


# Security Audit Logs
class AdminAuditLogItem(StrictModel):
    id: UUID
    user_id: UUID | None
    user_email: str | None
    event_type: str
    status: str
    ip_address: str | None
    user_agent: str | None
    details: dict[str, Any] | None
    created_at: datetime


@router.get("/audit-logs", response_model=list[AdminAuditLogItem], summary="List recent platform security audit logs")
async def list_audit_logs(
    admin: AdminUser,
    db: DbSession,
    limit: int = Query(default=100, ge=1, le=300),
    event_type: str | None = None,
) -> list[AdminAuditLogItem]:
    stmt = select(SecurityAuditLog).order_by(SecurityAuditLog.created_at.desc()).limit(limit)
    if event_type:
        stmt = stmt.where(SecurityAuditLog.event_type == event_type)
    rows = await db.execute(stmt)
    logs = list(rows.scalars().all())
    return [
        AdminAuditLogItem(
            id=item.id,
            user_id=item.user_id,
            user_email=item.user_email,
            event_type=item.event_type,
            status=item.status,
            ip_address=item.ip_address,
            user_agent=item.user_agent,
            details=item.details,
            created_at=item.created_at,
        )
        for item in logs
    ]
