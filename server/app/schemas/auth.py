"""
Auth schemas — registration, login, tokens, profile, API keys.

Mirrors `client/src/lib/schemas/auth.schema.ts` exactly.
"""

from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import EmailStr, Field, field_validator, model_validator

from app.config import settings
from app.schemas.common import ORMModel, StrictModel


# Requests
class LoginRequest(StrictModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)
    remember: bool = False


class RegisterRequest(StrictModel):
    name: str = Field(min_length=2, max_length=64)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)

    @field_validator("password")
    @classmethod
    def _validate_password_strength(cls, v: str) -> str:
        if settings.PASSWORD_MIN_LENGTH and len(v) < settings.PASSWORD_MIN_LENGTH:
            raise ValueError(
                f"Password must be at least {settings.PASSWORD_MIN_LENGTH} characters"
            )
        if not any(c.isupper() for c in v):
            raise ValueError("Password must contain an uppercase letter")
        if not any(c.islower() for c in v):
            raise ValueError("Password must contain a lowercase letter")
        if not any(c.isdigit() for c in v):
            raise ValueError("Password must contain a number")
        return v


class RefreshRequest(StrictModel):
    refresh_token: str = Field(min_length=1)


class UpdateProfileRequest(StrictModel):
    name: str | None = Field(default=None, min_length=2, max_length=64)
    avatar_url: str | None = Field(default=None, max_length=512)

    @model_validator(mode="after")
    def _at_least_one_field(self) -> "UpdateProfileRequest":
        if self.name is None and self.avatar_url is None:
            raise ValueError("At least one field must be provided")
        return self


class ChangePasswordRequest(StrictModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)

    @field_validator("new_password")
    @classmethod
    def _validate_new_password(cls, v: str) -> str:
        if not any(c.isupper() for c in v):
            raise ValueError("Password must contain an uppercase letter")
        if not any(c.islower() for c in v):
            raise ValueError("Password must contain a lowercase letter")
        if not any(c.isdigit() for c in v):
            raise ValueError("Password must contain a number")
        return v


class ApiKeyCreateRequest(StrictModel):
    name: str = Field(min_length=1, max_length=64)
    expires_in_days: int | None = Field(default=None, ge=1, le=3650)


class ForgotPasswordRequest(StrictModel):
    email: EmailStr


class ForgotPasswordResponse(StrictModel):
    message: str
    reset_token: str | None = None


class ResetPasswordRequest(StrictModel):
    token: str = Field(min_length=10)
    new_password: str = Field(min_length=8, max_length=128)

    @field_validator("new_password")
    @classmethod
    def _validate_reset_password(cls, v: str) -> str:
        if not any(c.isupper() for c in v):
            raise ValueError("Password must contain an uppercase letter")
        if not any(c.islower() for c in v):
            raise ValueError("Password must contain a lowercase letter")
        if not any(c.isdigit() for c in v):
            raise ValueError("Password must contain a number")
        return v


# Responses
class UserResponse(ORMModel):
    id: UUID
    email: EmailStr
    name: str
    avatar_url: str | None = None
    role: str = "user"
    created_at: datetime


class AuthResponse(ORMModel):
    access_token: str
    refresh_token: str | None = None
    token_type: str = "bearer"
    expires_in: int  # seconds
    user: UserResponse


class ApiKeyResponse(ORMModel):
    id: UUID
    name: str
    prefix: str
    created_at: datetime
    last_used_at: datetime | None = None
    expires_at: datetime | None = None


class ApiKeyCreateResponse(ORMModel):
    api_key: ApiKeyResponse
    key: str  # shown once


__all__ = [
    "LoginRequest",
    "RegisterRequest",
    "RefreshRequest",
    "UpdateProfileRequest",
    "ChangePasswordRequest",
    "ForgotPasswordRequest",
    "ForgotPasswordResponse",
    "ResetPasswordRequest",
    "ApiKeyCreateRequest",
    "UserResponse",
    "AuthResponse",
    "ApiKeyResponse",
    "ApiKeyCreateResponse",
]