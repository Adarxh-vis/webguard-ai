"""
AuditFinding ORM model — an individual vulnerability discovered during a scan.

Each finding is mapped to a CWE (where applicable) and includes remediation
guidance plus optional raw evidence (HTTP responses, header dumps, etc.).
"""

from __future__ import annotations

from enum import Enum as PyEnum
from typing import TYPE_CHECKING
from uuid import UUID

from sqlalchemy import Enum, ForeignKey, Index, String, Text
from sqlalchemy.dialects.postgresql import UUID as PGUUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.models.scan import Scan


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


# Model
class AuditFinding(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "audit_findings"
    __table_args__ = (
        Index("ix_findings_scan", "scan_id"),
        Index("ix_findings_severity", "severity"),
        Index("ix_findings_scan_severity", "scan_id", "severity"),
        Index("ix_findings_category", "category"),
    )

    # Ownership
    scan_id: Mapped[UUID] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("scan_records.id", ondelete="CASCADE"),
        nullable=False,
    )

    # Core fields
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    severity: Mapped[FindingSeverity] = mapped_column(
        Enum(FindingSeverity, name="finding_severity_enum", native_enum=True),
        nullable=False,
    )
    category: Mapped[FindingCategory] = mapped_column(
        Enum(FindingCategory, name="finding_category_enum", native_enum=True),
        nullable=False,
    )
    cwe_id: Mapped[str | None] = mapped_column(String(50), nullable=True)

    # Details
    affected_item: Mapped[str] = mapped_column(Text, nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    remediation: Mapped[str] = mapped_column(Text, nullable=False)
    raw_evidence: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Relationships
    scan: Mapped["Scan"] = relationship(
        "Scan",
        back_populates="findings",
        lazy="selectin",
    )

    # Helpers
    def __repr__(self) -> str:
        return (
            f"<AuditFinding id={self.id} severity={self.severity.value} "
            f"title={self.title[:40]!r}>"
        )


__all__ = ["AuditFinding", "FindingSeverity", "FindingCategory"]