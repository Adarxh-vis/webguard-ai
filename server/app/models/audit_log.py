"""
SecurityAuditLog ORM model — immutable record of security-relevant events.

Tracks logins, failed login attempts, registrations, password resets/changes,
API key lifecycles, webhook actions, and administrative changes.
"""

from __future__ import annotations

from typing import Any
from uuid import UUID, uuid4

from sqlalchemy import ForeignKey, Index, JSON, String, TypeDecorator
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, TimestampMixin


class PortableUUID(TypeDecorator[UUID]):
    """Stores UUID as 32-char hex string to match PGUUID on MySQL."""

    impl = String(36)
    cache_ok = True

    def process_bind_param(self, value: UUID | str | None, dialect: Any) -> str | None:
        if value is None:
            return None
        u = value if isinstance(value, UUID) else UUID(str(value))
        return u.hex

    def process_result_value(self, value: str | UUID | None, dialect: Any) -> UUID | None:
        if value is None:
            return None
        return value if isinstance(value, UUID) else UUID(str(value))


class SecurityAuditLog(Base, TimestampMixin):
    __tablename__ = "security_audit_logs"
    __table_args__ = (
        Index("ix_audit_logs_user_created", "user_id", "created_at"),
        Index("ix_audit_logs_event_created", "event_type", "created_at"),
        {"mysql_charset": "utf8mb4", "mysql_collate": "utf8mb4_unicode_ci"},
    )

    id: Mapped[UUID] = mapped_column(
        PortableUUID(),
        primary_key=True,
        default=uuid4,
        nullable=False,
    )
    user_id: Mapped[UUID | None] = mapped_column(
        PortableUUID(),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    user_email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    event_type: Mapped[str] = mapped_column(String(64), nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="SUCCESS")
    ip_address: Mapped[str | None] = mapped_column(String(64), nullable=True)
    user_agent: Mapped[str | None] = mapped_column(String(255), nullable=True)
    details: Mapped[dict[str, Any] | None] = mapped_column(JSON, nullable=True)

    def __repr__(self) -> str:
        return f"<SecurityAuditLog id={self.id} event={self.event_type} status={self.status}>"


__all__ = ["SecurityAuditLog", "PortableUUID"]
