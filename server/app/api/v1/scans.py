"""
Scan endpoints — create, status, results, list, export.

Handles vulnerability audits. Phishing scans are handled by `/phishing`.

Flow:
    1. POST /scans          → create + enqueue Celery task → return scan_id
    2. GET  /scans/{id}/status → poll progress (WS preferred)
    3. GET  /scans/{id}/results → full findings + summary
    4. GET  /scans/{id}/export → PDF or JSON blob
    5. GET  /scans          → paginated history
"""

from __future__ import annotations

from datetime import datetime
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, HTTPException, Query, status
from fastapi.responses import StreamingResponse
from sqlalchemy import desc, func, or_, select

from app.core.deps import CurrentUser, DbSession
from app.core.exceptions import (
    AuthorizationRequiredError,
    NotFoundError,
    ScannerError,
    TargetNotAllowedError,
)
from app.core.rate_limit import limiter
from app.engines.vuln.http_client import validate_target
from app.logging import get_logger
from app.models.audit_finding import AuditFinding
from app.models.scan import Scan, ScanStatus, ScanType
from app.models.target import Target
from app.schemas.finding import FindingResponse
from app.schemas.scan import (
    AuditMode,
    BulkDeleteScansRequest,
    CreateScanRequest,
    CreateScanResponse,
    ScanComparisonResponse,
    ScanDetailResponse,
    ScanListResponse,
    ScanResponse,
    ScanStatusResponse,
    ScanSummaryResponse,
    TargetInventoryItem,
    TargetInventoryResponse,
)
from app.schemas.common import MessageResponse
from app.tasks.scan_tasks import generate_report_task, run_audit_task

log = get_logger(__name__)
router = APIRouter()


# Helpers
def _root_url(url: str) -> str:
    from urllib.parse import urlparse

    parsed = urlparse(url)
    return f"{parsed.scheme}://{parsed.netloc}"


def _domain_of(url: str) -> str:
    from urllib.parse import urlparse

    return (urlparse(url).hostname or "").lower()


def _to_response(scan: Scan) -> ScanResponse:
    summary = None
    if scan.summary:
        summary = ScanSummaryResponse(**scan.summary)

    return ScanResponse(
        id=scan.id,
        target_id=scan.target_id,
        target_url=scan.target_url,
        domain=scan.domain,
        scan_type=scan.scan_type,  # type: ignore[arg-type]
        status=scan.status,  # type: ignore[arg-type]
        safety_score=scan.safety_score,
        phishing_verdict=scan.phishing_verdict,  # type: ignore[arg-type]
        phishing_confidence=scan.phishing_confidence,
        summary=summary,
        error_message=scan.error_message,
        created_at=scan.created_at,
        started_at=scan.started_at,
        completed_at=scan.completed_at,
    )


async def _get_scan_or_404(db: DbSession, scan_id: UUID) -> Scan:
    scan = await db.get(Scan, scan_id)
    if scan is None:
        raise NotFoundError("Scan not found")
    return scan


async def _get_owned_scan(db: DbSession, scan_id: UUID, user_id: UUID) -> Scan:
    scan = await _get_scan_or_404(db, scan_id)
    if scan.user_id is not None and scan.user_id != user_id:
        raise NotFoundError("Scan not found")  # do not leak existence
    return scan


# Create
@router.post(
    "",
    response_model=CreateScanResponse,
    status_code=status.HTTP_202_ACCEPTED,
    summary="Create and enqueue a vulnerability scan",
)
async def create_scan(
    payload: CreateScanRequest,
    db: DbSession,
    current_user: CurrentUser,
) -> CreateScanResponse:
    if not payload.authorized:
        raise AuthorizationRequiredError()

    url = str(payload.target_url)

    # Safety validation
    try:
        validate_target(url)
    except TargetNotAllowedError as exc:
        raise exc

    if payload.scan_type != ScanType.AUDIT:
        raise ScannerError("This endpoint only accepts AUDIT scan type")

    mode = (payload.mode or AuditMode.STANDARD).value

    domain = _domain_of(url)
    base_url = _root_url(url)

    # Upsert target
    result = await db.execute(select(Target).where(Target.base_url == base_url))
    target = result.scalar_one_or_none()
    if target is None:
        target = Target(domain=domain, base_url=base_url, scan_count=1)
        db.add(target)
        await db.flush()
    else:
        target.scan_count += 1

    scan = Scan(
        user_id=current_user.id,
        target_id=target.id,
        target_url=url,
        domain=domain,
        scan_type=ScanType.AUDIT,
        status=ScanStatus.QUEUED,
        safety_score=100,
    )
    db.add(scan)
    await db.flush()
    await db.refresh(scan)

    # Enqueue after commit
    run_audit_task.apply_async(
        args=[str(scan.id), url, mode],
        queue="audit",
    )

    log.info(
        "scan_created",
        scan_id=str(scan.id),
        user_id=str(current_user.id),
        target=url,
        mode=mode,
    )

    return CreateScanResponse(
        scan_id=scan.id,
        status=ScanStatus.QUEUED,
        message="Scan queued successfully",
    )


# Targets Inventory & Scan Comparison
@router.get(
    "/targets",
    response_model=TargetInventoryResponse,
    summary="List monitored domains and their latest security posture",
)
async def list_targets(
    db: DbSession,
    current_user: CurrentUser,
) -> TargetInventoryResponse:
    from app.engines.vuln.scoring import grade_for

    rows = await db.execute(
        select(Scan)
        .where(Scan.user_id == current_user.id)
        .order_by(desc(Scan.created_at))
    )
    scans = list(rows.scalars().all())

    by_domain: dict[str, dict] = {}
    for s in scans:
        dom = s.domain.lower()
        if dom not in by_domain:
            summary = s.summary or {}
            grade, _ = grade_for(s.safety_score)
            by_domain[dom] = {
                "domain": s.domain,
                "latest_url": s.target_url,
                "latest_scan_id": s.id,
                "scan_count": 1,
                "latest_score": s.safety_score,
                "latest_grade": grade,
                "latest_status": s.status,
                "critical_count": int(summary.get("critical_count", 0) or 0),
                "high_count": int(summary.get("high_count", 0) or 0),
                "phishing_flagged": str(getattr(s.phishing_verdict, "value", s.phishing_verdict) or "")
                in ("PHISHING", "SUSPICIOUS"),
                "last_scanned_at": s.created_at,
            }
        else:
            by_domain[dom]["scan_count"] += 1
            if str(getattr(s.phishing_verdict, "value", s.phishing_verdict) or "") in (
                "PHISHING",
                "SUSPICIOUS",
            ):
                by_domain[dom]["phishing_flagged"] = True

    items = [TargetInventoryItem(**v) for v in by_domain.values()]
    return TargetInventoryResponse(items=items, total=len(items))


@router.get(
    "/compare",
    response_model=ScanComparisonResponse,
    summary="Compare two scans to identify fixed and newly introduced vulnerabilities",
)
async def compare_scans(
    base_id: UUID,
    target_id: UUID,
    db: DbSession,
    current_user: CurrentUser,
) -> ScanComparisonResponse:
    base_scan = await _get_owned_scan(db, base_id, current_user.id)
    target_scan = await _get_owned_scan(db, target_id, current_user.id)

    base_findings = list(
        (
            await db.execute(
                select(AuditFinding).where(AuditFinding.scan_id == base_scan.id)
            )
        )
        .scalars()
        .all()
    )
    target_findings = list(
        (
            await db.execute(
                select(AuditFinding).where(AuditFinding.scan_id == target_scan.id)
            )
        )
        .scalars()
        .all()
    )

    def _sig(f: AuditFinding) -> tuple[str, str]:
        return (f.title.strip().lower(), f.affected_item.strip().lower())

    base_map = {_sig(f): f for f in base_findings}
    target_map = {_sig(f): f for f in target_findings}

    fixed = [
        FindingResponse.model_validate(f)
        for k, f in base_map.items()
        if k not in target_map
    ]
    new = [
        FindingResponse.model_validate(f)
        for k, f in target_map.items()
        if k not in base_map
    ]
    unchanged = [
        FindingResponse.model_validate(f)
        for k, f in target_map.items()
        if k in base_map
    ]

    return ScanComparisonResponse(
        base_scan=_to_response(base_scan),
        target_scan=_to_response(target_scan),
        score_delta=int(target_scan.safety_score) - int(base_scan.safety_score),
        fixed_findings=fixed,
        new_findings=new,
        unchanged_findings=unchanged,
    )


@router.post(
    "/bulk-delete",
    response_model=MessageResponse,
    summary="Delete multiple scans owned by the current user",
)
async def bulk_delete_scans(
    payload: BulkDeleteScansRequest,
    db: DbSession,
    current_user: CurrentUser,
) -> MessageResponse:
    deleted = 0
    for sid in payload.scan_ids:
        scan = await db.get(Scan, sid)
        if scan is not None and scan.user_id == current_user.id:
            await db.delete(scan)
            deleted += 1
    await db.flush()
    return MessageResponse(message=f"Deleted {deleted} scan(s).", code="OK")


# Status
@router.get(
    "/{scan_id}/status",
    response_model=ScanStatusResponse,
    summary="Poll scan progress",
)
async def scan_status(
    scan_id: UUID,
    db: DbSession,
    current_user: CurrentUser,
) -> ScanStatusResponse:
    scan = await _get_owned_scan(db, scan_id, current_user.id)

    # Progress derived from status — WS gives finer granularity
    progress_map = {
        ScanStatus.QUEUED: 5,
        ScanStatus.RUNNING: 50,
        ScanStatus.COMPLETED: 100,
        ScanStatus.FAILED: 100,
    }

    return ScanStatusResponse(
        scan_id=scan.id,
        status=scan.status,  # type: ignore[arg-type]
        progress=progress_map.get(scan.status, 0),
        current_stage=None,
        message=scan.error_message,
    )


# Results
@router.get(
    "/{scan_id}/results",
    response_model=ScanDetailResponse,
    summary="Full scan results with findings",
)
async def scan_results(
    scan_id: UUID,
    db: DbSession,
    current_user: CurrentUser,
) -> ScanDetailResponse:
    scan = await _get_owned_scan(db, scan_id, current_user.id)

    findings_result = await db.execute(
        select(AuditFinding)
        .where(AuditFinding.scan_id == scan.id)
        .order_by(AuditFinding.created_at)
    )
    findings = list(findings_result.scalars().all())

    base = _to_response(scan)

    return ScanDetailResponse(
        **base.model_dump(),
        findings=[FindingResponse.model_validate(f) for f in findings],
        phishing_metrics=None,
    )


# List
@router.get(
    "",
    response_model=ScanListResponse,
    summary="Paginated scan history",
)
async def list_scans(
    db: DbSession,
    current_user: CurrentUser,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
    scan_type: ScanType | None = Query(default=None),
    status_filter: ScanStatus | None = Query(default=None, alias="status"),
    search: str | None = Query(default=None, max_length=255),
    sort: Literal["created_at", "safety_score"] = Query(default="created_at"),
    order: Literal["asc", "desc"] = Query(default="desc"),
    date_from: datetime | None = Query(default=None),
    date_to: datetime | None = Query(default=None),
) -> ScanListResponse:
    conditions = [Scan.user_id == current_user.id]
    if scan_type is not None:
        conditions.append(Scan.scan_type == scan_type)
    if status_filter is not None:
        conditions.append(Scan.status == status_filter)
    if search:
        like = f"%{search.lower()}%"
        conditions.append(
            or_(
                func.lower(Scan.target_url).like(like),
                func.lower(Scan.domain).like(like),
            )
        )
    if date_from is not None:
        conditions.append(Scan.created_at >= date_from)
    if date_to is not None:
        conditions.append(Scan.created_at <= date_to)

    total = (
        await db.execute(select(func.count()).select_from(Scan).where(*conditions))
    ).scalar_one()

    order_col = Scan.created_at if sort == "created_at" else Scan.safety_score
    order_expr = desc(order_col) if order == "desc" else order_col.asc()

    result = await db.execute(
        select(Scan)
        .where(*conditions)
        .order_by(order_expr)
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    scans = list(result.scalars().all())

    total_pages = (total + page_size - 1) // page_size if page_size else 0

    return ScanListResponse(
        items=[_to_response(s) for s in scans],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


# Cancel
@router.post(
    "/{scan_id}/cancel",
    response_model=ScanStatusResponse,
    summary="Cancel a queued or running scan",
)
async def cancel_scan(
    scan_id: UUID,
    db: DbSession,
    current_user: CurrentUser,
) -> ScanStatusResponse:
    scan = await _get_owned_scan(db, scan_id, current_user.id)

    if scan.status in (ScanStatus.COMPLETED, ScanStatus.FAILED):
        raise ScannerError("Scan is already in a terminal state")

    # Best-effort: mark failed; worker will discard via acks_late + revoke if needed
    scan.status = ScanStatus.FAILED
    scan.error_message = "Cancelled by user"
    scan.completed_at = datetime.utcnow()

    return ScanStatusResponse(
        scan_id=scan.id,
        status=ScanStatus.FAILED,
        progress=100,
        current_stage=None,
        message="Cancelled",
    )


# Export
@router.get(
    "/{scan_id}/export",
    summary="Download scan report as PDF, JSON, or SARIF",
)
async def export_scan(
    scan_id: UUID,
    db: DbSession,
    current_user: CurrentUser,
    background_tasks: BackgroundTasks,
    format: Literal["pdf", "json", "sarif"] = Query(default="pdf"),
) -> StreamingResponse:
    scan = await _get_owned_scan(db, scan_id, current_user.id)

    if scan.status != ScanStatus.COMPLETED:
        raise ScannerError("Scan must be completed before exporting")

    # Delegated to report service
    from app.services.report_service import ReportService

    service = ReportService()
    buffer, filename, content_type = await service.render(
        db=db, scan=scan, fmt=format
    )

    return StreamingResponse(
        buffer,
        media_type=content_type,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


__all__ = ["router"]