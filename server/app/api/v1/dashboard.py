"""
Dashboard endpoints — aggregated analytics for the overview page.

All endpoints are user-scoped and cheap enough to call on every page load.
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Query
from sqlalchemy import case, desc, func, select

from app.core.deps import CurrentUser, DbSession
from app.engines.vuln.scoring import grade_for
from app.logging import get_logger
from app.models.audit_finding import AuditFinding, FindingSeverity
from app.models.scan import PhishingVerdict, Scan, ScanStatus, ScanType
from app.schemas.dashboard import (
    DashboardMetricsResponse,
    NotificationItem,
    NotificationsResponse,
    RecentScanItem,
    RecentScansResponse,
    SeverityBreakdownResponse,
    ThreatDistributionResponse,
    TrendPointResponse,
    TrendResponse,
)

log = get_logger(__name__)
router = APIRouter()


# Helpers
def _window(days: int = 30) -> tuple[datetime, datetime]:
    now = datetime.now(tz=timezone.utc)
    return now - timedelta(days=days), now


def _delta_pct(current: float, previous: float) -> float | None:
    if previous == 0:
        return None
    return round(((current - previous) / previous) * 100, 1)


# Metrics
@router.get(
    "/metrics",
    response_model=DashboardMetricsResponse,
    summary="Top-level dashboard metrics",
)
async def metrics(
    db: DbSession,
    current_user: CurrentUser,
) -> DashboardMetricsResponse:
    now = datetime.now(tz=timezone.utc)
    window_start = now - timedelta(days=30)
    prev_start = now - timedelta(days=60)

    base = select(Scan).where(Scan.user_id == current_user.id)

    # Total scans
    total_scans = (
        await db.execute(
            select(func.count()).select_from(Scan).where(Scan.user_id == current_user.id)
        )
    ).scalar_one()

    # Total scans (current 30 days)
    total_current = (
        await db.execute(
            select(func.count())
            .select_from(Scan)
            .where(Scan.user_id == current_user.id, Scan.created_at >= window_start)
        )
    ).scalar_one()

    total_prev = (
        await db.execute(
            select(func.count())
            .select_from(Scan)
            .where(
                Scan.user_id == current_user.id,
                Scan.created_at >= prev_start,
                Scan.created_at < window_start,
            )
        )
    ).scalar_one()

    # Threats detected (phishing + suspicious verdicts)
    threats_current = (
        await db.execute(
            select(func.count())
            .select_from(Scan)
            .where(
                Scan.user_id == current_user.id,
                Scan.created_at >= window_start,
                Scan.phishing_verdict.in_(
                    [PhishingVerdict.PHISHING, PhishingVerdict.SUSPICIOUS]
                ),
            )
        )
    ).scalar_one()

    threats_prev = (
        await db.execute(
            select(func.count())
            .select_from(Scan)
            .where(
                Scan.user_id == current_user.id,
                Scan.created_at >= prev_start,
                Scan.created_at < window_start,
                Scan.phishing_verdict.in_(
                    [PhishingVerdict.PHISHING, PhishingVerdict.SUSPICIOUS]
                ),
            )
        )
    ).scalar_one()

    threats_total = (
        await db.execute(
            select(func.count())
            .select_from(Scan)
            .where(
                Scan.user_id == current_user.id,
                Scan.phishing_verdict.in_(
                    [PhishingVerdict.PHISHING, PhishingVerdict.SUSPICIOUS]
                ),
            )
        )
    ).scalar_one()

    # Average score
    avg_current = (
        await db.execute(
            select(func.coalesce(func.avg(Scan.safety_score), 0.0)).where(
                Scan.user_id == current_user.id, Scan.created_at >= window_start
            )
        )
    ).scalar_one()

    avg_prev = (
        await db.execute(
            select(func.coalesce(func.avg(Scan.safety_score), 0.0)).where(
                Scan.user_id == current_user.id,
                Scan.created_at >= prev_start,
                Scan.created_at < window_start,
            )
        )
    ).scalar_one()

    avg_total = (
        await db.execute(
            select(func.coalesce(func.avg(Scan.safety_score), 0.0)).where(
                Scan.user_id == current_user.id
            )
        )
    ).scalar_one()

    # Critical findings
    critical_current = (
        await db.execute(
            select(func.count())
            .select_from(AuditFinding)
            .join(Scan, Scan.id == AuditFinding.scan_id)
            .where(
                Scan.user_id == current_user.id,
                AuditFinding.severity == FindingSeverity.CRITICAL,
                AuditFinding.created_at >= window_start,
            )
        )
    ).scalar_one()

    critical_prev = (
        await db.execute(
            select(func.count())
            .select_from(AuditFinding)
            .join(Scan, Scan.id == AuditFinding.scan_id)
            .where(
                Scan.user_id == current_user.id,
                AuditFinding.severity == FindingSeverity.CRITICAL,
                AuditFinding.created_at >= prev_start,
                AuditFinding.created_at < window_start,
            )
        )
    ).scalar_one()

    critical_total = (
        await db.execute(
            select(func.count())
            .select_from(AuditFinding)
            .join(Scan, Scan.id == AuditFinding.scan_id)
            .where(
                Scan.user_id == current_user.id,
                AuditFinding.severity == FindingSeverity.CRITICAL,
            )
        )
    ).scalar_one()

    avg_score = float(avg_total) if avg_total else 0.0
    grade, _label = grade_for(int(round(avg_score)))

    return DashboardMetricsResponse(
        total_scans=total_scans,
        total_scans_delta=_delta_pct(total_current, total_prev),
        threats_detected=threats_total,
        threats_detected_delta=_delta_pct(threats_current, threats_prev),
        average_grade=grade,
        average_score=round(avg_score, 2),
        average_score_delta=_delta_pct(avg_current, avg_prev),
        critical_findings=critical_total,
        critical_findings_delta=_delta_pct(critical_current, critical_prev),
    )


# Threat distribution
@router.get(
    "/threat-distribution",
    response_model=ThreatDistributionResponse,
    summary="Legitimate vs suspicious vs phishing counts",
)
async def threat_distribution(
    db: DbSession,
    current_user: CurrentUser,
) -> ThreatDistributionResponse:
    # Legitimate = completed phishing scans with LEGITIMATE verdict
    # Suspicious = completed phishing scans with SUSPICIOUS verdict
    # Phishing = completed phishing scans with PHISHING verdict
    rows = await db.execute(
        select(Scan.phishing_verdict, func.count())
        .where(Scan.user_id == current_user.id, Scan.phishing_verdict.is_not(None))
        .group_by(Scan.phishing_verdict)
    )

    counts = {v: 0 for v in PhishingVerdict}
    for verdict, count in rows.all():
        counts[verdict] = count

    return ThreatDistributionResponse(
        legitimate=counts[PhishingVerdict.LEGITIMATE],
        suspicious=counts[PhishingVerdict.SUSPICIOUS],
        phishing=counts[PhishingVerdict.PHISHING],
    )


# Severity breakdown
@router.get(
    "/severity-breakdown",
    response_model=SeverityBreakdownResponse,
    summary="Findings grouped by severity",
)
async def severity_breakdown(
    db: DbSession,
    current_user: CurrentUser,
) -> SeverityBreakdownResponse:
    rows = await db.execute(
        select(AuditFinding.severity, func.count())
        .join(Scan, Scan.id == AuditFinding.scan_id)
        .where(Scan.user_id == current_user.id)
        .group_by(AuditFinding.severity)
    )

    counts = {sev: 0 for sev in FindingSeverity}
    for sev, count in rows.all():
        counts[sev] = count

    return SeverityBreakdownResponse(
        CRITICAL=counts[FindingSeverity.CRITICAL],
        HIGH=counts[FindingSeverity.HIGH],
        MEDIUM=counts[FindingSeverity.MEDIUM],
        LOW=counts[FindingSeverity.LOW],
        INFO=counts[FindingSeverity.INFO],
    )


# Trend
@router.get(
    "/trend",
    response_model=TrendResponse,
    summary="Scans and threats over time",
)
async def trend(
    db: DbSession,
    current_user: CurrentUser,
    days: int = Query(default=30, ge=7, le=180),
) -> TrendResponse:
    start, end = _window(days)

    # Group by date (portable across MySQL, PostgreSQL, and SQLite)
    day_col = func.date(Scan.created_at).label("day")
    rows = await db.execute(
        select(
            day_col,
            func.count().label("scans"),
            func.sum(
                case(
                    (
                        Scan.phishing_verdict.in_(
                            [PhishingVerdict.PHISHING, PhishingVerdict.SUSPICIOUS]
                        ),
                        1,
                    ),
                    else_=0,
                )
            ).label("threats"),
        )
        .where(Scan.user_id == current_user.id, Scan.created_at >= start)
        .group_by(day_col)
        .order_by(day_col)
    )

    # Build a dense series so the chart doesn't have holes
    by_day: dict[str, tuple[int, int]] = {}
    for day, scans, threats in rows.all():
        if hasattr(day, "date"):
            key = day.date().isoformat()
        elif hasattr(day, "isoformat"):
            key = day.isoformat()
        else:
            key = str(day)[:10]
        by_day[key] = (int(scans or 0), int(threats or 0))

    points: list[TrendPointResponse] = []
    cursor = start.date()
    end_date = end.date()
    while cursor <= end_date:
        key = cursor.isoformat()
        scans, threats = by_day.get(key, (0, 0))
        points.append(TrendPointResponse(date=key, scans=scans, threats=threats))
        cursor += timedelta(days=1)

    return TrendResponse(points=points)


# Recent scans
@router.get(
    "/recent-scans",
    response_model=RecentScansResponse,
    summary="Latest scans for the activity feed",
)
async def recent_scans(
    db: DbSession,
    current_user: CurrentUser,
    limit: int = Query(default=10, ge=1, le=50),
) -> RecentScansResponse:
    rows = await db.execute(
        select(Scan)
        .where(Scan.user_id == current_user.id)
        .order_by(desc(Scan.created_at))
        .limit(limit)
    )
    scans = list(rows.scalars().all())

    items = [
        RecentScanItem(
            id=s.id,
            target_url=s.target_url,
            domain=s.domain,
            scan_type=s.scan_type,  # type: ignore[arg-type]
            status=s.status,  # type: ignore[arg-type]
            safety_score=s.safety_score,
            verdict=s.phishing_verdict,  # type: ignore[arg-type]
            created_at=s.created_at,
        )
        for s in scans
    ]

    return RecentScansResponse(items=items, total=len(items))


# Security Notifications Feed
@router.get(
    "/notifications",
    response_model=NotificationsResponse,
    summary="Recent security alerts and scan notifications for the current user",
)
async def notifications(
    db: DbSession,
    current_user: CurrentUser,
    limit: int = Query(default=12, ge=1, le=30),
) -> NotificationsResponse:
    rows = await db.execute(
        select(Scan)
        .where(Scan.user_id == current_user.id)
        .order_by(desc(Scan.created_at))
        .limit(limit)
    )
    scans = list(rows.scalars().all())

    items: list[NotificationItem] = []
    for s in scans:
        if s.scan_type == ScanType.PHISHING:
            if s.phishing_verdict == PhishingVerdict.PHISHING:
                items.append(
                    NotificationItem(
                        id=f"phish-{s.id}",
                        severity="critical",
                        title="Phishing Threat Blocked",
                        message=f"{s.domain} flagged as high-risk phishing (Score {s.safety_score}/100).",
                        href="/phishing",
                        created_at=s.created_at,
                    )
                )
            elif s.phishing_verdict == PhishingVerdict.SUSPICIOUS:
                items.append(
                    NotificationItem(
                        id=f"susp-{s.id}",
                        severity="warning",
                        title="Suspicious URL Detected",
                        message=f"{s.domain} triggered heuristic risk warnings.",
                        href="/phishing",
                        created_at=s.created_at,
                    )
                )
            continue

        # Audit / Comprehensive scans
        if s.status == ScanStatus.FAILED:
            items.append(
                NotificationItem(
                    id=f"fail-{s.id}",
                    severity="warning",
                    title="Audit Failed",
                    message=f"Scan for {s.domain} failed: {s.error_message or 'Target unreachable'}.",
                    href=f"/audit/{s.id}",
                    created_at=s.created_at,
                )
            )
        elif s.status == ScanStatus.COMPLETED:
            summary = s.summary or {}
            crit = int(summary.get("critical_count", 0) or 0)
            high = int(summary.get("high_count", 0) or 0)
            if crit > 0:
                items.append(
                    NotificationItem(
                        id=f"crit-{s.id}",
                        severity="critical",
                        title=f"{crit} Critical Finding(s) on {s.domain}",
                        message=f"Audit completed with score {s.safety_score}/100. Immediate remediation recommended.",
                        href=f"/audit/{s.id}",
                        created_at=s.created_at,
                    )
                )
            elif high > 0:
                items.append(
                    NotificationItem(
                        id=f"high-{s.id}",
                        severity="high",
                        title=f"{high} High-Severity Issue(s) on {s.domain}",
                        message=f"Audit score {s.safety_score}/100. Review findings and apply patches.",
                        href=f"/audit/{s.id}",
                        created_at=s.created_at,
                    )
                )
            else:
                items.append(
                    NotificationItem(
                        id=f"ok-{s.id}",
                        severity="info",
                        title=f"Audit Complete · {s.domain}",
                        message=f"Security posture scored {s.safety_score}/100.",
                        href=f"/audit/{s.id}",
                        created_at=s.created_at,
                    )
                )

    unread = sum(1 for item in items if item.severity in ("critical", "high", "warning"))
    return NotificationsResponse(items=items, unread_count=unread)


__all__ = ["router"]