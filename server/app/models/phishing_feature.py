"""
PhishingFeature ORM model — stores the exact feature vector used by the ML
model for a given phishing scan. Persisted for auditability, retraining, and
debugging misclassifications.
"""

from __future__ import annotations

from typing import TYPE_CHECKING, Any
from uuid import UUID

from sqlalchemy import Float, ForeignKey, Index, String
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.dialects.postgresql import UUID as PGUUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.models.scan import Scan


class PhishingFeature(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "phishing_features"
    __table_args__ = (
        Index("ix_phishing_features_scan", "scan_id", unique=True),
        Index("ix_phishing_features_model_version", "model_version"),
    )

    # Ownership
    scan_id: Mapped[UUID] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("scan_records.id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
    )

    # Model info
    model_version: Mapped[str] = mapped_column(String(50), nullable=False)

    # Raw feature vector (dict)
    features: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False)

    # Prediction snapshot
    probability: Mapped[float] = mapped_column(Float, nullable=False)

    # Optional heuristics summary
    flags: Mapped[list[dict[str, Any]] | None] = mapped_column(JSONB, nullable=True)

    # Relationships
    scan: Mapped["Scan"] = relationship(
        "Scan",
        back_populates="phishing_metrics",
        lazy="selectin",
    )

    def __repr__(self) -> str:
        return (
            f"<PhishingFeature scan_id={self.scan_id} "
            f"model={self.model_version} p={self.probability:.3f}>"
        )


__all__ = ["PhishingFeature"]