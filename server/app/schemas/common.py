"""
Shared Pydantic schemas — response wrappers, pagination, health, errors.

These are used across multiple endpoints and mirror the TypeScript types
on the frontend so contracts stay in sync.
"""

from __future__ import annotations

from datetime import datetime
from typing import Generic, Literal, TypeVar

from pydantic import BaseModel, ConfigDict, Field

T = TypeVar("T")


# Base config
class ORMModel(BaseModel):
    """Base for schemas that are read from ORM objects."""

    model_config = ConfigDict(
        from_attributes=True,
        populate_by_name=True,
        str_strip_whitespace=True,
    )


class StrictModel(BaseModel):
    """Base for request bodies — reject unexpected fields."""

    model_config = ConfigDict(
        extra="forbid",
        str_strip_whitespace=True,
    )


# Pagination
class PaginationParams(StrictModel):
    page: int = Field(default=1, ge=1, description="1-indexed page number")
    page_size: int = Field(
        default=10, ge=1, le=100, description="Items per page (max 100)"
    )

    @property
    def offset(self) -> int:
        return (self.page - 1) * self.page_size

    @property
    def limit(self) -> int:
        return self.page_size


class PaginatedResponse(BaseModel, Generic[T]):
    items: list[T]
    total: int = Field(ge=0)
    page: int = Field(ge=1)
    page_size: int = Field(ge=1)
    total_pages: int = Field(ge=0)

    @classmethod
    def create(
        cls,
        items: list[T],
        total: int,
        page: int,
        page_size: int,
    ) -> "PaginatedResponse[T]":
        total_pages = (total + page_size - 1) // page_size if page_size > 0 else 0
        return cls(
            items=items,
            total=total,
            page=page,
            page_size=page_size,
            total_pages=total_pages,
        )


# Health
ServiceStatus = Literal["ok", "degraded", "down"]


class HealthServices(BaseModel):
    database: ServiceStatus
    redis: ServiceStatus
    worker: ServiceStatus


class HealthResponse(BaseModel):
    status: ServiceStatus
    version: str
    uptime_seconds: float = Field(ge=0)
    services: HealthServices


# Errors
class ErrorDetail(BaseModel):
    loc: list[str | int]
    msg: str
    type: str


class ErrorResponse(BaseModel):
    detail: str
    code: str
    errors: list[ErrorDetail] | None = None


# Severity counts
class SeverityCounts(ORMModel):
    CRITICAL: int = Field(default=0, ge=0)
    HIGH: int = Field(default=0, ge=0)
    MEDIUM: int = Field(default=0, ge=0)
    LOW: int = Field(default=0, ge=0)
    INFO: int = Field(default=0, ge=0)

    @property
    def total(self) -> int:
        return self.CRITICAL + self.HIGH + self.MEDIUM + self.LOW + self.INFO


# Misc
class MessageResponse(BaseModel):
    message: str
    code: str | None = None


class TimestampedResponse(ORMModel):
    created_at: datetime
    updated_at: datetime | None = None


__all__ = [
    "ORMModel",
    "StrictModel",
    "PaginationParams",
    "PaginatedResponse",
    "HealthResponse",
    "HealthServices",
    "ServiceStatus",
    "ErrorResponse",
    "ErrorDetail",
    "SeverityCounts",
    "MessageResponse",
    "TimestampedResponse",
]