"""
Report ORM model — tracks generated PDF / JSON artifacts for a scan.

We store only the storage key (local path or S3 object key) in the database,
never the binary itself. This keeps the DB fast and lets us swap storage
backends without migrations.
"""

from __future__ import annotations

from enum import Enum as PyEnum
from typing import TYPE_CHECKING
from uuid import UUID

from sqlalchemy import Enum, ForeignKey, Index, Integer, String, Text
from sqlalchemy.dialects.postgresql import UUID as PGUUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.models.scan import Scan


# Enums
class ReportFormat(str, PyEnum):
    PDF = "pdf"
    JSON = "json"


class ReportStatus(str, PyEnum):
    PENDING = "PENDING"
    READY = "READY"
    FAILED = "FAILED"


class StorageBackend(str, PyEnum):
    LOCAL = "local"
    S3 = "s3"


# Model
class Report(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "reports"
    __table_args__ = (
        Index("ix_reports_scan", "scan_id"),
        Index("ix_reports_scan_format", "scan_id", "format"),
        Index("ix_reports_status", "status"),
    )

    # Ownership
    scan_id: Mapped[UUID] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("scan_records.id", ondelete="CASCADE"),
        nullable=False,
    )

    # Format & storage
    format: Mapped[ReportFormat] = mapped_column(
        Enum(ReportFormat, name="report_format_enum", native_enum=True),
        nullable=False,
    )
    storage_backend: Mapped[StorageBackend] = mapped_column(
        Enum(StorageBackend, name="storage_backend_enum", native_enum=True),
        nullable=False,
        default=StorageBackend.LOCAL,
        server_default=StorageBackend.LOCAL.value,
    )
    storage_key: Mapped[str] = mapped_column(Text, nullable=False)

    # Metadata
    size_bytes: Mapped[int | None] = mapped_column(Integer, nullable=True)
    content_type: Mapped[str] = mapped_column(String(100), nullable=False)
    status: Mapped[ReportStatus] = mapped_column(
        Enum(ReportStatus, name="report_status_enum", native_enum=True),
        nullable=False,
        default=ReportStatus.PENDING,
        server_default=ReportStatus.PENDING.value,
    )
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Relationships
    scan: Mapped["Scan"] = relationship(
        "Scan",
        back_populates="reports",
        lazy="selectin",
    )

    def __repr__(self) -> str:
        return (
            f"<Report id={self.id} format={self.format.value} "
            f"status={self.status.value}>"
        )


__all__ = [
    "Report",
    "ReportFormat",
    "ReportStatus",
    "StorageBackend",
]