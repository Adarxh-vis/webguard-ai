"""
Custom exception hierarchy.

All app exceptions inherit from `AppError`, which the global handler in
`main.py` translates to a consistent JSON error envelope:

    {
        "detail": "human-readable message",
        "code": "MACHINE_READABLE_CODE",
        "errors": [{"loc": [...], "msg": "...", "type": "..."}]
    }
"""

from __future__ import annotations

from typing import Any

from fastapi import status


# Base
class AppError(Exception):
    """Base class for all application-level exceptions."""

    status_code: int = status.HTTP_500_INTERNAL_SERVER_ERROR
    code: str = "INTERNAL_ERROR"
    message: str = "An unexpected error occurred"

    def __init__(
        self,
        message: str | None = None,
        *,
        code: str | None = None,
        status_code: int | None = None,
        details: dict[str, Any] | list[dict[str, Any]] | None = None,
    ) -> None:
        self.message = message or self.message
        self.code = code or self.code
        self.status_code = status_code or self.status_code
        self.details = details
        super().__init__(self.message)

    def to_dict(self) -> dict[str, Any]:
        payload: dict[str, Any] = {
            "detail": self.message,
            "code": self.code,
        }
        if self.details:
            payload["errors"] = self.details
        return payload


# 400 — Bad Request
class ValidationError(AppError):
    status_code = status.HTTP_422_UNPROCESSABLE_ENTITY
    code = "VALIDATION_ERROR"
    message = "Validation failed"


class BadRequestError(AppError):
    status_code = status.HTTP_400_BAD_REQUEST
    code = "BAD_REQUEST"
    message = "Bad request"


# 401 / 403 — Auth
class AuthenticationError(AppError):
    status_code = status.HTTP_401_UNAUTHORIZED
    code = "AUTHENTICATION_ERROR"
    message = "Authentication required"


class InvalidCredentialsError(AuthenticationError):
    code = "INVALID_CREDENTIALS"
    message = "Invalid email or password"


class TokenExpiredError(AuthenticationError):
    code = "TOKEN_EXPIRED"
    message = "Session expired. Please log in again."


class InvalidTokenError(AuthenticationError):
    code = "INVALID_TOKEN"
    message = "Invalid or malformed token"


class AuthorizationError(AppError):
    status_code = status.HTTP_403_FORBIDDEN
    code = "AUTHORIZATION_ERROR"
    message = "You do not have permission to perform this action"


# 404 — Not Found
class NotFoundError(AppError):
    status_code = status.HTTP_404_NOT_FOUND
    code = "NOT_FOUND"
    message = "Resource not found"


# 409 — Conflict
class ConflictError(AppError):
    status_code = status.HTTP_409_CONFLICT
    code = "CONFLICT"
    message = "Resource already exists"


class EmailAlreadyRegisteredError(ConflictError):
    code = "EMAIL_ALREADY_REGISTERED"
    message = "An account with this email already exists"


# 429 — Rate Limit
class RateLimitError(AppError):
    status_code = status.HTTP_429_TOO_MANY_REQUESTS
    code = "RATE_LIMIT_EXCEEDED"
    message = "Too many requests. Please slow down."


# 500 / 502 / 503 — Server & Dependencies
class DatabaseError(AppError):
    status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    code = "DATABASE_ERROR"
    message = "Database is temporarily unavailable"


class RedisError(AppError):
    status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    code = "REDIS_ERROR"
    message = "Cache is temporarily unavailable"


class ExternalServiceError(AppError):
    status_code = status.HTTP_502_BAD_GATEWAY
    code = "EXTERNAL_SERVICE_ERROR"
    message = "An upstream service failed to respond"


# Domain-specific — Scanner
class ScannerError(AppError):
    status_code = status.HTTP_400_BAD_REQUEST
    code = "SCANNER_ERROR"
    message = "Scan failed"


class TargetNotAllowedError(ScannerError):
    code = "TARGET_NOT_ALLOWED"
    message = "This target is not permitted"


class TargetUnreachableError(ScannerError):
    code = "TARGET_UNREACHABLE"
    message = "The target could not be reached"


class AuthorizationRequiredError(ScannerError):
    code = "AUTHORIZATION_REQUIRED"
    message = "You must confirm authorization before scanning"


class ScanTimeoutError(ScannerError):
    code = "SCAN_TIMEOUT"
    message = "The scan exceeded its time limit"


class ScanAlreadyRunningError(ScannerError):
    code = "SCAN_ALREADY_RUNNING"
    message = "A scan for this target is already running"


# Domain-specific — Phishing
class PhishingEngineError(AppError):
    status_code = status.HTTP_500_INTERNAL_SERVER_ERROR
    code = "PHISHING_ENGINE_ERROR"
    message = "Phishing analysis failed"


class ModelNotLoadedError(PhishingEngineError):
    code = "MODEL_NOT_LOADED"
    message = "Phishing model is not available"


__all__ = [
    "AppError",
    "ValidationError",
    "BadRequestError",
    "AuthenticationError",
    "InvalidCredentialsError",
    "TokenExpiredError",
    "InvalidTokenError",
    "AuthorizationError",
    "NotFoundError",
    "ConflictError",
    "EmailAlreadyRegisteredError",
    "RateLimitError",
    "DatabaseError",
    "RedisError",
    "ExternalServiceError",
    "ScannerError",
    "TargetNotAllowedError",
    "TargetUnreachableError",
    "AuthorizationRequiredError",
    "ScanTimeoutError",
    "ScanAlreadyRunningError",
    "PhishingEngineError",
    "ModelNotLoadedError",
]