"""
Base types for the vulnerability scanner.

Every check returns a list of `Finding` objects. The engine aggregates them,
computes a score, and persists the results.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timezone
from enum import Enum as PyEnum
from typing import Any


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


# Score weights (used both in engine and in the frontend)
SEVERITY_WEIGHTS: dict[FindingSeverity, int] = {
    FindingSeverity.CRITICAL: 25,
    FindingSeverity.HIGH: 12,
    FindingSeverity.MEDIUM: 5,
    FindingSeverity.LOW: 2,
    FindingSeverity.INFO: 0,
}


# Finding
@dataclass(slots=True)
class Finding:
    title: str
    severity: FindingSeverity
    category: FindingCategory
    affected_item: str
    description: str
    remediation: str
    cwe_id: str | None = None
    raw_evidence: str | None = None
    created_at: datetime = field(default_factory=lambda: datetime.now(tz=timezone.utc))

    def to_dict(self) -> dict[str, Any]:
        return {
            "title": self.title,
            "severity": self.severity.value,
            "category": self.category.value,
            "cwe_id": self.cwe_id,
            "affected_item": self.affected_item,
            "description": self.description,
            "remediation": self.remediation,
            "raw_evidence": self.raw_evidence,
        }

    @property
    def weight(self) -> int:
        return SEVERITY_WEIGHTS[self.severity]


__all__ = [
    "Finding",
    "FindingSeverity",
    "FindingCategory",
    "SEVERITY_WEIGHTS",
]