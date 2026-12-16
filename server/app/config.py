"""
Application configuration — loaded from environment variables via Pydantic Settings.

All settings are validated at import time. Invalid configuration raises immediately
so containers fail fast rather than at first request.
"""

from __future__ import annotations

import secrets
from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


# Base Paths
BASE_DIR = Path(__file__).resolve().parent.parent


# Settings
class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(".env", ".env.local"),
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # Application
    APP_NAME: str = "WebGuard AI"
    APP_VERSION: str = "0.1.0"
    ENVIRONMENT: Literal["development", "staging", "production", "test"] = "development"
    DEBUG: bool = False
    LOG_LEVEL: Literal["DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"] = "INFO"

    # Server
    HOST: str = "0.0.0.0"
    PORT: int = 8000
    WORKERS: int = 1
    RELOAD: bool = False

    # Security
    SECRET_KEY: str = Field(default_factory=lambda: secrets.token_hex(32))
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    REFRESH_TOKEN_EXPIRE_DAYS: int = 30
    PASSWORD_MIN_LENGTH: int = 8
    BCRYPT_ROUNDS: int = 12

    # CORS
    CORS_ORIGINS: str = "http://localhost:5173,http://localhost:4173"
    CORS_ALLOW_CREDENTIALS: bool = True
    CORS_ALLOW_METHODS: str = "*"
    CORS_ALLOW_HEADERS: str = "*"

    # Database
    DATABASE_URL: str = "postgresql+asyncpg://webguard:webguard@localhost:5432/webguard"
    DATABASE_SYNC_URL: str = "postgresql://webguard:webguard@localhost:5432/webguard"
    DATABASE_POOL_SIZE: int = 10
    DATABASE_MAX_OVERFLOW: int = 20
    DATABASE_ECHO: bool = False

    # Redis
    REDIS_URL: str = "redis://localhost:6379/0"
    REDIS_BROKER_URL: str = "redis://localhost:6379/1"
    REDIS_RESULT_BACKEND: str = "redis://localhost:6379/2"
    REDIS_PUBSUB_CHANNEL_PREFIX: str = "scan:"

    # Celery
    CELERY_TASK_TIME_LIMIT: int = 120
    CELERY_TASK_SOFT_TIME_LIMIT: int = 90
    CELERY_WORKER_CONCURRENCY: int = 4
    CELERY_RESULT_EXPIRES: int = 3600
    CELERY_TASK_ACKS_LATE: bool = True

    # Rate Limiting
    RATE_LIMIT_ENABLED: bool = True
    RATE_LIMIT_DEFAULT: str = "60/minute"
    RATE_LIMIT_AUTH: str = "10/minute"
    RATE_LIMIT_SCAN: str = "20/minute"
    RATE_LIMIT_PHISHING: str = "30/minute"

    # Scanner
    SCANNER_ALLOW_PRIVATE_TARGETS: bool = False
    SCANNER_ALLOW_LOCALHOST: bool = False
    SCANNER_MAX_CONCURRENT_SCANS: int = 10
    SCANNER_REQUEST_TIMEOUT_SECONDS: int = 10
    SCANNER_MAX_REDIRECTS: int = 5
    SCANNER_USER_AGENT: str = "WebGuard-AI-Scanner/0.1 (+https://webguard.ai/bot)"
    SCANNER_REQUIRE_AUTHORIZATION: bool = True
    SCANNER_BLOCKED_DOMAINS: str = ""
    SCANNER_ALLOWED_DOMAINS: str = ""
    SCANNER_MAX_URL_LENGTH: int = 2048
    SCANNER_CANARY_TOKEN: str = "WGAuditCanary"

    # ML
    ML_MODEL_PATH: str = "./models/phishing_rf_v1.joblib"
    ML_MODEL_VERSION: str = "rf_v1"
    ML_PHISHING_THRESHOLD: float = 0.75
    ML_SUSPICIOUS_THRESHOLD: float = 0.45
    ML_ENABLE_VIRUSTOTAL: bool = False
    ML_ENABLE_URLHAUS: bool = False

    # WHOIS / RDAP
    WHOIS_TIMEOUT_SECONDS: int = 5
    WHOIS_CACHE_TTL_SECONDS: int = 86400
    RDAP_ENABLED: bool = True
    RDAP_FALLBACK_ON_WHOIS_FAILURE: bool = True

    # External Threat Intel & AI
    VIRUSTOTAL_API_KEY: str = ""
    URLHAUS_API_KEY: str = ""
    GOOGLE_SAFE_BROWSING_API_KEY: str = ""
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-3.5-flash-lite"

    # Reports / Storage
    REPORT_OUTPUT_DIR: str = "./reports"
    REPORT_PDF_ENABLED: bool = True
    REPORT_JSON_ENABLED: bool = True
    REPORT_SIGNED_URL_EXPIRY_SECONDS: int = 3600
    STORAGE_BACKEND: Literal["local", "s3"] = "local"
    S3_ENDPOINT_URL: str = ""
    S3_ACCESS_KEY: str = ""
    S3_SECRET_KEY: str = ""
    S3_BUCKET_NAME: str = "webguard-reports"
    S3_REGION: str = "us-east-1"

    # Monitoring
    SENTRY_DSN: str = ""
    SENTRY_TRACES_SAMPLE_RATE: float = 0.1
    SENTRY_PROFILES_SAMPLE_RATE: float = 0.1

    # Email
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM: str = "noreply@webguard.ai"
    SMTP_TLS: bool = True

    # Demo Mode
    DEMO_MODE: bool = False
    DEMO_USER_EMAIL: str = "demo@webguard.ai"
    DEMO_USER_PASSWORD: str = "demo-password-change-me"

    # Validators
    @field_validator("SECRET_KEY")
    @classmethod
    def _validate_secret_key(cls, v: str) -> str:
        if len(v) < 32:
            raise ValueError("SECRET_KEY must be at least 32 characters")
        return v

    @model_validator(mode="after")
    def _validate_production_safety(self) -> "Settings":
        if self.ENVIRONMENT == "production":
            if "change-me" in self.SECRET_KEY.lower() or "dev-" in self.SECRET_KEY.lower():
                raise ValueError(
                    "SECRET_KEY appears to be a placeholder — set a strong random value in production"
                )
            if self.DEBUG:
                raise ValueError("DEBUG must be false in production")
            if self.SCANNER_ALLOW_LOCALHOST:
                raise ValueError("SCANNER_ALLOW_LOCALHOST must be false in production")
            if self.SCANNER_ALLOW_PRIVATE_TARGETS:
                raise ValueError(
                    "SCANNER_ALLOW_PRIVATE_TARGETS must be false in production"
                )
        return self

    # Computed properties
    @property
    def cors_origins_list(self) -> list[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]

    @property
    def cors_methods_list(self) -> list[str]:
        if self.CORS_ALLOW_METHODS == "*":
            return ["*"]
        return [m.strip() for m in self.CORS_ALLOW_METHODS.split(",") if m.strip()]

    @property
    def cors_headers_list(self) -> list[str]:
        if self.CORS_ALLOW_HEADERS == "*":
            return ["*"]
        return [h.strip() for h in self.CORS_ALLOW_HEADERS.split(",") if h.strip()]

    @property
    def blocked_domains_set(self) -> set[str]:
        return {
            d.strip().lower()
            for d in self.SCANNER_BLOCKED_DOMAINS.split(",")
            if d.strip()
        }

    @property
    def allowed_domains_set(self) -> set[str]:
        return {
            d.strip().lower()
            for d in self.SCANNER_ALLOWED_DOMAINS.split(",")
            if d.strip()
        }

    @property
    def is_development(self) -> bool:
        return self.ENVIRONMENT == "development"

    @property
    def is_production(self) -> bool:
        return self.ENVIRONMENT == "production"

    @property
    def is_test(self) -> bool:
        return self.ENVIRONMENT == "test"

    @property
    def reports_path(self) -> Path:
        p = Path(self.REPORT_OUTPUT_DIR)
        if not p.is_absolute():
            p = BASE_DIR / p
        p.mkdir(parents=True, exist_ok=True)
        return p

    @property
    def ml_model_path(self) -> Path:
        p = Path(self.ML_MODEL_PATH)
        if not p.is_absolute():
            p = BASE_DIR / p
        return p


# Cached singleton accessor
@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()


settings = get_settings()


__all__ = ["Settings", "get_settings", "settings", "BASE_DIR"]