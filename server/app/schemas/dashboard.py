"""
Dashboard schemas — aggregated metrics for the overview page.

Mirrors the shapes expected by `client/src/features/dashboard/types.ts`.
"""

from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import Field

from app.schemas.common import ORMModel, SeverityCounts
from app.schemas.phishing import PhishingVerdict
from app.schemas.scan import ScanStatus, ScanType


# Top-level metrics
class DashboardMetricsResponse(ORMModel):
    total_scans: int = Field(ge=0)
    total_scans_delta: float | None = None

    threats_detected: int = Field(ge=0)
    threats_detected_delta: float | None = None

    average_grade: str
    average_score: float = Field(ge=0, le=100)
    average_score_delta: float | None = None

    critical_findings: int = Field(ge=0)
    critical_findings_delta: float | None = None


# Threat distribution (donut chart)
class ThreatDistributionResponse(ORMModel):
    legitimate: int = Field(ge=0, default=0)
    suspicious: int = Field(ge=0, default=0)
    phishing: int = Field(ge=0, default=0)


# Severity breakdown (bar chart)
class SeverityBreakdownResponse(SeverityCounts):
    pass


# Trend (line chart)
class TrendPointResponse(ORMModel):
    date: str  # YYYY-MM-DD
    scans: int = Field(ge=0)
    threats: int = Field(ge=0)


class TrendResponse(ORMModel):
    points: list[TrendPointResponse]


# Recent scans (feed)
class RecentScanItem(ORMModel):
    id: UUID
    target_url: str
    domain: str
    scan_type: ScanType
    status: ScanStatus
    safety_score: int = Field(ge=0, le=100)
    verdict: PhishingVerdict | None = None
    created_at: datetime


class RecentScansResponse(ORMModel):
    items: list[RecentScanItem]
    total: int = Field(ge=0)


class NotificationItem(ORMModel):
    id: str
    severity: str  # critical | high | warning | info
    title: str
    message: str
    href: str
    created_at: datetime


class NotificationsResponse(ORMModel):
    items: list[NotificationItem]
    unread_count: int = Field(ge=0)


__all__ = [
    "DashboardMetricsResponse",
    "ThreatDistributionResponse",
    "SeverityBreakdownResponse",
    "TrendPointResponse",
    "TrendResponse",
    "RecentScanItem",
    "RecentScansResponse",
    "NotificationItem",
    "NotificationsResponse",
]