"""
FastAPI application lifespan — startup and shutdown hooks.

Responsibilities:
- Configure structured logging
- Verify database connectivity + create schema (dev only)
- Verify Redis connectivity
- Load ML phishing model into memory
- Warm the vulnerability scanner
- Initialize Sentry
- Gracefully close resources on shutdown
"""

from __future__ import annotations

import asyncio
from contextlib import asynccontextmanager
from typing import TYPE_CHECKING, Any, AsyncIterator

from fastapi import FastAPI
from redis.asyncio import Redis

from app.config import settings
from app.db.session import check_database_health, dispose_engine
from app.logging import configure_logging, get_logger

if TYPE_CHECKING:
    from app.engines.phishing.engine import PhishingEngine


log = get_logger(__name__)


# Application state — accessible via request.app.state
class AppState:
    """Typed container for long-lived resources."""

    def __init__(self) -> None:
        self.redis: Redis | None = None
        self.phishing_engine: "PhishingEngine | None" = None
        self.ready: bool = False
        self.startup_time: float = 0.0

    async def cleanup(self) -> None:
        if self.redis is not None:
            try:
                await self.redis.aclose()
            except Exception as exc:  # pragma: no cover
                log.warning("redis_close_failed", error=str(exc))
            self.redis = None

        self.phishing_engine = None
        self.ready = False


# Startup steps
async def _init_sentry() -> None:
    if not settings.SENTRY_DSN:
        return

    try:
        import sentry_sdk
        from sentry_sdk.integrations.fastapi import FastApiIntegration
        from sentry_sdk.integrations.sqlalchemy import SqlalchemyIntegration
        from sentry_sdk.integrations.starlette import StarletteIntegration

        sentry_sdk.init(
            dsn=settings.SENTRY_DSN,
            environment=settings.ENVIRONMENT,
            release=f"{settings.APP_NAME}@{settings.APP_VERSION}",
            traces_sample_rate=settings.SENTRY_TRACES_SAMPLE_RATE,
            profiles_sample_rate=settings.SENTRY_PROFILES_SAMPLE_RATE,
            integrations=[
                FastApiIntegration(transaction_style="endpoint"),
                StarletteIntegration(transaction_style="endpoint"),
                SqlalchemyIntegration(),
            ],
            send_default_pii=False,
        )
        log.info("sentry_initialized")
    except Exception as exc:  # pragma: no cover
        log.warning("sentry_init_failed", error=str(exc))


async def _init_database() -> None:
    ok = await check_database_health()
    if not ok:
        raise RuntimeError("Database is not reachable")

    log.info("database_connected", url=_safe_db_url(settings.DATABASE_URL))

    # In dev/test, ensure the schema matches the models. In prod, rely on Alembic.
    if settings.is_development or settings.is_test:
        try:
            from app import models  # noqa: F401
            from app.db.base import Base
            from app.db.session import get_engine

            engine = get_engine()
            async with engine.begin() as conn:
                await conn.run_sync(Base.metadata.create_all)
            log.info("database_schema_synced")
        except Exception as exc:  # pragma: no cover
            log.warning("database_schema_sync_failed", error=str(exc))


async def _init_redis(state: AppState) -> None:
    try:
        client: Redis = Redis.from_url(
            settings.REDIS_URL,
            encoding="utf-8",
            decode_responses=True,
            socket_timeout=5,
            socket_connect_timeout=5,
        )
        await client.ping()
        state.redis = client
        log.info("redis_connected", url=_safe_redis_url(settings.REDIS_URL))
    except Exception as exc:
        log.error("redis_connection_failed", error=str(exc))
        raise RuntimeError("Redis is not reachable") from exc


async def _init_phishing_engine(state: AppState) -> None:
    """Load the ML model off the event loop (blocking IO)."""

    def _load() -> "PhishingEngine":
        from app.engines.phishing.engine import PhishingEngine

        return PhishingEngine(model_path=settings.ml_model_path)

    try:
        loop = asyncio.get_running_loop()
        state.phishing_engine = await loop.run_in_executor(None, _load)
        log.info(
            "phishing_engine_loaded",
            model_version=settings.ML_MODEL_VERSION,
            model_path=str(settings.ml_model_path),
        )
    except FileNotFoundError:
        log.warning(
            "phishing_model_missing",
            path=str(settings.ml_model_path),
            hint="Model file not found — phishing endpoint will use heuristics only",
        )
    except Exception as exc:  # pragma: no cover
        log.error("phishing_engine_load_failed", error=str(exc))


# Lifespan
@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    import time

    started = time.perf_counter()
    configure_logging()

    log.info(
        "startup_begin",
        app=settings.APP_NAME,
        version=settings.APP_VERSION,
        environment=settings.ENVIRONMENT,
    )

    state = AppState()

    try:
        await _init_sentry()
        await _init_database()
        await _init_redis(state)
        await _init_phishing_engine(state)

        app.state.app_state = state
        app.state.redis = state.redis
        app.state.phishing_engine = state.phishing_engine

        state.ready = True
        state.startup_time = time.perf_counter() - started

        log.info("startup_complete", duration_s=round(state.startup_time, 3))

        yield

    except Exception as exc:
        log.error("startup_failed", error=str(exc), exc_info=True)
        await state.cleanup()
        raise

    finally:
        log.info("shutdown_begin")
        try:
            await state.cleanup()
            await dispose_engine()
        except Exception as exc:  # pragma: no cover
            log.warning("shutdown_cleanup_error", error=str(exc))
        log.info("shutdown_complete")


# Helpers
def _safe_db_url(url: str) -> str:
    """Strip credentials from a database URL for logging."""
    if "@" not in url:
        return url
    scheme, _, rest = url.partition("://")
    _, _, host = rest.partition("@")
    return f"{scheme}://***@{host}"


def _safe_redis_url(url: str) -> str:
    """Strip password from a Redis URL for logging."""
    if "@" not in url:
        return url
    scheme, _, rest = url.partition("://")
    _, _, host = rest.partition("@")
    return f"{scheme}://***@{host}"


def get_app_state(app: FastAPI) -> AppState:
    """Return the typed AppState attached at startup."""
    return app.state.app_state


__all__ = ["lifespan", "AppState", "get_app_state"]