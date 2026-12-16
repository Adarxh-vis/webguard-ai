"""
Phishing schemas — request, response, and feature vector.

Mirrors `client/src/lib/schemas/phishing.schema.ts` exactly. Any change here
must be reflected on the frontend or the runtime Zod parse will reject it.
"""

from __future__ import annotations

from datetime import datetime
from enum import Enum as PyEnum
from typing import Any
from uuid import UUID

from pydantic import Field, HttpUrl

from app.schemas.common import ORMModel, StrictModel


# Enums
class PhishingVerdict(str, PyEnum):
    LEGITIMATE = "LEGITIMATE"
    SUSPICIOUS = "SUSPICIOUS"
    PHISHING = "PHISHING"


class FlagSeverity(str, PyEnum):
    INFO = "info"
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    CRITICAL = "critical"


# Requests
class PhishingAnalyzeRequest(StrictModel):
    url: HttpUrl = Field(description="URL to analyze")


# Feature vector
class PhishingFeatures(StrictModel):
    # Lexical
    url_length: int = Field(ge=0)
    hostname_length: int = Field(ge=0)
    path_length: int = Field(ge=0)
    num_dots: int = Field(ge=0)
    num_hyphens: int = Field(ge=0)
    num_underscores: int = Field(ge=0)
    num_slashes: int = Field(ge=0)
    num_digits_in_host: int = Field(ge=0)
    has_at_symbol: bool
    has_double_slash_redirect: bool
    has_ip_host: bool
    is_https: bool
    tld_in_subdomain: bool
    punycode_detected: bool
    url_entropy: float = Field(ge=0)

    # Domain
    domain_age_days: int
    domain_registration_length_days: int
    has_mx_record: bool

    # SSL
    ssl_valid: bool
    ssl_days_to_expiry: int
    ssl_self_signed: bool

    # Reputation
    vt_malicious_count: int = Field(default=0, ge=0)
    urlhaus_listed: bool = False


# Heuristic flag
class HeuristicFlagResponse(ORMModel):
    code: str
    label: str
    description: str
    severity: FlagSeverity


# Response
class PhishingAnalyzeResponse(ORMModel):
    scan_id: UUID | None = None
    url: str
    score: float = Field(ge=0, le=100)
    verdict: PhishingVerdict
    confidence: float = Field(ge=0, le=1)
    features: PhishingFeatures
    flags: list[HeuristicFlagResponse]
    model_version: str
    analyzed_at: datetime
    impersonated_brand: str | None = None
    dns_intel: dict[str, Any] | None = None
    url_anatomy: dict[str, Any] | None = None
    redirect_chain: list[dict[str, Any]] | None = None


class PhishingBulkRequest(StrictModel):
    urls: list[HttpUrl] = Field(min_length=1, max_length=20)


class PhishingBulkItem(ORMModel):
    url: str
    score: float = Field(ge=0, le=100)
    verdict: PhishingVerdict
    confidence: float = Field(ge=0, le=1)
    impersonated_brand: str | None = None
    flags_count: int = Field(ge=0)
    scan_id: UUID | None = None


class PhishingBulkResponse(ORMModel):
    items: list[PhishingBulkItem]
    total: int = Field(ge=0)
    legitimate: int = Field(ge=0)
    suspicious: int = Field(ge=0)
    phishing: int = Field(ge=0)


# Recent scans
class PhishingRecentItem(ORMModel):
    id: UUID
    url: str
    verdict: PhishingVerdict
    score: float = Field(ge=0, le=100)
    analyzed_at: datetime


class PhishingRecentResponse(ORMModel):
    items: list[PhishingRecentItem]
    total: int = Field(ge=0)


__all__ = [
    "PhishingVerdict",
    "FlagSeverity",
    "PhishingAnalyzeRequest",
    "PhishingAnalyzeResponse",
    "PhishingBulkRequest",
    "PhishingBulkItem",
    "PhishingBulkResponse",
    "PhishingFeatures",
    "HeuristicFlagResponse",
    "PhishingRecentItem",
    "PhishingRecentResponse",
]