"""
Scan ORM model — a phishing check or vulnerability audit job.

A single row tracks the entire lifecycle: created → queued → running →
completed/failed, and stores both the safety score and phishing verdict
(when applicable).
"""

from __future__ import annotations

from datetime import datetime
from enum import Enum as PyEnum
from typing import TYPE_CHECKING, Any
from uuid import UUID

from sqlalchemy import (
    CheckConstraint,
    Enum,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.dialects.postgresql import UUID as PGUUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.models.audit_finding import AuditFinding
    from app.models.phishing_feature import PhishingFeature
    from app.models.report import Report
    from app.models.target import Target
    from app.models.user import User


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


class PhishingVerdict(str, PyEnum):
    LEGITIMATE = "LEGITIMATE"
    SUSPICIOUS = "SUSPICIOUS"
    PHISHING = "PHISHING"


# Model
class Scan(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "scan_records"
    __table_args__ = (
        CheckConstraint(
            "safety_score BETWEEN 0 AND 100",
            name="scan_safety_score_range",
        ),
        CheckConstraint(
            "phishing_confidence IS NULL OR (phishing_confidence >= 0 AND phishing_confidence <= 1)",
            name="scan_phishing_confidence_range",
        ),
        Index("ix_scans_user_created", "user_id", "created_at"),
        Index("ix_scans_status", "status"),
        Index("ix_scans_type_status", "scan_type", "status"),
        Index("ix_scans_target_created", "target_id", "created_at"),
    )

    # Ownership
    user_id: Mapped[UUID | None] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    target_id: Mapped[UUID | None] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("targets.id", ondelete="CASCADE"),
        nullable=True,
    )

    # ── Target info (denormalized for display) ─
    target_url: Mapped[str] = mapped_column(String(2048), nullable=False)
    domain: Mapped[str] = mapped_column(String(255), nullable=False)

    # Type & status
    scan_type: Mapped[ScanType] = mapped_column(
        Enum(ScanType, name="scan_type_enum", native_enum=True),
        nullable=False,
    )
    status: Mapped[ScanStatus] = mapped_column(
        Enum(ScanStatus, name="scan_status_enum", native_enum=True),
        nullable=False,
        default=ScanStatus.QUEUED,
        server_default=ScanStatus.QUEUED.value,
    )

    # Results
    safety_score: Mapped[int] = mapped_column(
        Integer, nullable=False, default=100, server_default="100"
    )
    phishing_verdict: Mapped[PhishingVerdict | None] = mapped_column(
        Enum(PhishingVerdict, name="phishing_verdict_enum", native_enum=True),
        nullable=True,
    )
    phishing_confidence: Mapped[float | None] = mapped_column(Float, nullable=True)

    # Metadata
    summary: Mapped[dict[str, Any] | None] = mapped_column(JSONB, nullable=True)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Timing
    started_at: Mapped[datetime | None] = mapped_column(nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(nullable=True)

    # Relationships
    user: Mapped["User | None"] = relationship(
        "User",
        back_populates="scans",
        lazy="selectin",
    )
    target: Mapped["Target | None"] = relationship(
        "Target",
        back_populates="scans",
        lazy="selectin",
    )
    findings: Mapped[list["AuditFinding"]] = relationship(
        "AuditFinding",
        back_populates="scan",
        cascade="all, delete-orphan",
        passive_deletes=True,
        lazy="selectin",
        order_by="AuditFinding.created_at",
    )
    phishing_metrics: Mapped["PhishingFeature | None"] = relationship(
        "PhishingFeature",
        back_populates="scan",
        cascade="all, delete-orphan",
        passive_deletes=True,
        uselist=False,
        lazy="selectin",
    )
    reports: Mapped[list["Report"]] = relationship(
        "Report",
        back_populates="scan",
        cascade="all, delete-orphan",
        passive_deletes=True,
        lazy="selectin",
    )

    # Helpers
    def __repr__(self) -> str:
        return (
            f"<Scan id={self.id} type={self.scan_type.value} "
            f"status={self.status.value} score={self.safety_score}>"
        )

    @property
    def is_terminal(self) -> bool:
        return self.status in (ScanStatus.COMPLETED, ScanStatus.FAILED)

    @property
    def duration_ms(self) -> int | None:
        if self.started_at and self.completed_at:
            delta = self.completed_at - self.started_at
            return int(delta.total_seconds() * 1000)
        return None


__all__ = ["Scan", "ScanType", "ScanStatus", "PhishingVerdict"]