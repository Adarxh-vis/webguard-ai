"""
ApiKey ORM model — programmatic access tokens for the WebGuard AI API.

- Keys are shown ONCE on creation (plaintext returned to user, never stored).
- Only a SHA-256 hash is persisted.
- A human-readable `prefix` (e.g., `wg_live_3f9a`) is stored for display so
  users can identify which key is which without revealing the secret.
"""

from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING
from uuid import UUID

from sqlalchemy import Boolean, DateTime, ForeignKey, Index, String
from sqlalchemy.dialects.postgresql import UUID as PGUUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.models.user import User


# Prefix convention:
#   wg_live_<8 chars>   → production key
#   wg_test_<8 chars>   → test key
KEY_PREFIX_LIVE = "wg_live_"
KEY_PREFIX_TEST = "wg_test_"


class ApiKey(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "api_keys"
    __table_args__ = (
        Index("ix_api_keys_user", "user_id"),
        Index("ix_api_keys_prefix", "prefix"),
        Index("ix_api_keys_hash", "key_hash", unique=True),
    )

    # Ownership
    user_id: Mapped[UUID] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )

    # Identity
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    prefix: Mapped[str] = mapped_column(String(20), nullable=False)
    key_hash: Mapped[str] = mapped_column(String(128), nullable=False, unique=True)

    # Lifecycle
    is_active: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True, server_default="true"
    )
    expires_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    last_used_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    # Relationships
    user: Mapped["User"] = relationship(
        "User",
        back_populates="api_keys",
        lazy="selectin",
    )

    # Helpers
    def __repr__(self) -> str:
        return f"<ApiKey id={self.id} name={self.name!r} prefix={self.prefix}>"

    @property
    def is_expired(self) -> bool:
        if self.expires_at is None:
            return False
        return datetime.now(tz=self.expires_at.tzinfo) > self.expires_at

    @property
    def is_usable(self) -> bool:
        return self.is_active and not self.is_expired


__all__ = ["ApiKey", "KEY_PREFIX_LIVE", "KEY_PREFIX_TEST"]