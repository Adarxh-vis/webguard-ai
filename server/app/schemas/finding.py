"""
Finding schemas — individual vulnerability records.

Mirrors `client/src/lib/schemas/finding.schema.ts` exactly.
"""

from __future__ import annotations

from datetime import datetime
from enum import Enum as PyEnum
from uuid import UUID

from pydantic import Field

from app.schemas.common import ORMModel, SeverityCounts, StrictModel


# Enums
class FindingSeverity(str, PyEnum):
    CRITICAL = "CRITICAL"
    HIGH = "HIGH"
    MEDIUM = "MEDIUM"
    LOW = "LOW"
    INFO = "INFO"


class FindingCategory(str, PyEnum):
    MISSING_SECURITY_HEADER = "MISSING_SECURITY_HEADER"
    WEAK_SECURITY_HEADER = "WEAK_SECURITY_HEADER"
    INSECURE_COOKIE = "INSECURE_COOKIE"
    CORS_MISCONFIGURATION = "CORS_MISCONFIGURATION"
    SSL_TLS_ISSUE = "SSL_TLS_ISSUE"
    INFO_DISCLOSURE = "INFO_DISCLOSURE"
    INPUT_VALIDATION = "INPUT_VALIDATION"
    CSRF_PROTECTION = "CSRF_PROTECTION"
    AUTHENTICATION = "AUTHENTICATION"
    SESSION_MANAGEMENT = "SESSION_MANAGEMENT"
    MISCELLANEOUS = "MISCELLANEOUS"


# Response
class FindingResponse(ORMModel):
    id: UUID
    scan_id: UUID
    title: str
    severity: FindingSeverity
    category: FindingCategory
    cwe_id: str | None = None
    affected_item: str
    description: str
    remediation: str
    raw_evidence: str | None = None
    created_at: datetime


# Score breakdown
class ScoreBreakdownResponse(ORMModel):
    total_score: int = Field(ge=0, le=100)
    grade: str
    findings_count: int = Field(ge=0)
    penalty_applied: int = Field(ge=0)
    breakdown_by_severity: SeverityCounts


# Filters
class FindingFilter(StrictModel):
    severity: FindingSeverity | None = None
    category: FindingCategory | None = None
    search: str | None = Field(default=None, max_length=255)


__all__ = [
    "FindingSeverity",
    "FindingCategory",
    "FindingResponse",
    "ScoreBreakdownResponse",
    "FindingFilter",
]