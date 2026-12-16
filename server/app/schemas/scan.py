"""
Scan schemas — creation, status, results, and list responses.

Mirrors `client/src/lib/schemas/scan.schema.ts` exactly.
"""

from __future__ import annotations

from datetime import datetime
from enum import Enum as PyEnum
from typing import Literal
from uuid import UUID

from pydantic import Field, HttpUrl, model_validator

from app.schemas.common import ORMModel, StrictModel
from app.schemas.finding import FindingResponse
from app.schemas.phishing import PhishingVerdict


# Enums
class ScanType(str, PyEnum):
    PHISHING = "PHISHING"
    AUDIT = "AUDIT"
    COMPREHENSIVE = "COMPREHENSIVE"


class ScanStatus(str, PyEnum):
    QUEUED = "QUEUED"
    RUNNING = "RUNNING"
    COMPLETED = "COMPLETED"
    FAILED = "FAILED"


class AuditMode(str, PyEnum):
    STANDARD = "standard"
    COMPREHENSIVE = "comprehensive"


# Requests
class CreateScanRequest(StrictModel):
    target_url: HttpUrl
    scan_type: ScanType
    mode: AuditMode | None = None
    authorized: Literal[True] = Field(
        description="Explicit authorization confirmation — must be True",
    )


# Summary
class ScanSummaryResponse(ORMModel):
    total_findings: int = Field(ge=0, default=0)
    critical_count: int = Field(ge=0, default=0)
    high_count: int = Field(ge=0, default=0)
    medium_count: int = Field(ge=0, default=0)
    low_count: int = Field(ge=0, default=0)
    info_count: int = Field(ge=0, default=0)
    duration_ms: int | None = Field(default=None, ge=0)


# Responses
class ScanResponse(ORMModel):
    id: UUID
    target_id: UUID | None = None
    target_url: str
    domain: str
    scan_type: ScanType
    status: ScanStatus
    safety_score: int = Field(ge=0, le=100)
    phishing_verdict: PhishingVerdict | None = None
    phishing_confidence: float | None = Field(default=None, ge=0, le=1)
    summary: ScanSummaryResponse | None = None
    error_message: str | None = None
    created_at: datetime
    started_at: datetime | None = None
    completed_at: datetime | None = None


class ScanDetailResponse(ScanResponse):
    findings: list[FindingResponse] = Field(default_factory=list)
    phishing_metrics: "PhishingMetricsResponse | None" = None


class PhishingMetricsResponse(ORMModel):
    domain_age_days: int
    ml_confidence_score: float = Field(ge=0, le=1)
    is_phishing: bool
    flags: list[str] = Field(default_factory=list)


class ScanStatusResponse(ORMModel):
    scan_id: UUID
    status: ScanStatus
    progress: int = Field(ge=0, le=100, default=0)
    current_stage: str | None = None
    message: str | None = None


class CreateScanResponse(ORMModel):
    scan_id: UUID
    status: ScanStatus
    message: str | None = None


class ScanListResponse(ORMModel):
    items: list[ScanResponse]
    total: int = Field(ge=0)
    page: int = Field(ge=1)
    page_size: int = Field(ge=1)
    total_pages: int = Field(ge=0)


# Filters (query params)
class ScanFilters(StrictModel):
    page: int = Field(default=1, ge=1)
    page_size: int = Field(default=10, ge=1, le=100)
    scan_type: ScanType | None = None
    status: ScanStatus | None = None
    search: str | None = Field(default=None, max_length=255)
    sort: Literal["created_at", "safety_score"] = "created_at"
    order: Literal["asc", "desc"] = "desc"
    date_from: datetime | None = None
    date_to: datetime | None = None

    @model_validator(mode="after")
    def _validate_date_range(self) -> "ScanFilters":
        if self.date_from and self.date_to and self.date_from > self.date_to:
            raise ValueError("date_from must be before date_to")
        return self


# Resolve forward reference
ScanDetailResponse.model_rebuild()


class ScanComparisonResponse(ORMModel):
    base_scan: ScanResponse
    target_scan: ScanResponse
    score_delta: int
    fixed_findings: list[FindingResponse] = Field(default_factory=list)
    new_findings: list[FindingResponse] = Field(default_factory=list)
    unchanged_findings: list[FindingResponse] = Field(default_factory=list)


class TargetInventoryItem(ORMModel):
    domain: str
    latest_url: str
    latest_scan_id: UUID
    scan_count: int = Field(ge=0)
    latest_score: int = Field(ge=0, le=100)
    latest_grade: str
    latest_status: ScanStatus
    critical_count: int = Field(ge=0, default=0)
    high_count: int = Field(ge=0, default=0)
    phishing_flagged: bool = False
    last_scanned_at: datetime


class TargetInventoryResponse(ORMModel):
    items: list[TargetInventoryItem]
    total: int = Field(ge=0)


class BulkDeleteScansRequest(StrictModel):
    scan_ids: list[UUID] = Field(min_length=1, max_length=100)


__all__ = [
    "ScanType",
    "ScanStatus",
    "AuditMode",
    "CreateScanRequest",
    "CreateScanResponse",
    "ScanResponse",
    "ScanDetailResponse",
    "ScanStatusResponse",
    "ScanListResponse",
    "ScanSummaryResponse",
    "PhishingMetricsResponse",
    "ScanFilters",
    "ScanComparisonResponse",
    "TargetInventoryItem",
    "TargetInventoryResponse",
    "BulkDeleteScansRequest",
]