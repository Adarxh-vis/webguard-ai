"""
Target ORM model — a unique scan target (domain + base URL).

We deduplicate targets by normalized base URL so repeated scans of the same
site share a row. This enables trend analysis per target.
"""

from __future__ import annotations

from typing import TYPE_CHECKING

from sqlalchemy import Index, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.models.scan import Scan


class Target(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "targets"
    __table_args__ = (
        Index("ix_targets_domain", "domain"),
        Index("ix_targets_base_url", "base_url", unique=True),
    )

    # Identity
    domain: Mapped[str] = mapped_column(String(255), nullable=False)
    base_url: Mapped[str] = mapped_column(String(2048), nullable=False)

    # Aggregates (denormalized for speed)
    scan_count: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0, server_default="0"
    )

    # Relationships
    scans: Mapped[list["Scan"]] = relationship(
        "Scan",
        back_populates="target",
        cascade="all, delete-orphan",
        passive_deletes=True,
        lazy="selectin",
    )

    def __repr__(self) -> str:
        return f"<Target id={self.id} domain={self.domain}>"


__all__ = ["Target"]