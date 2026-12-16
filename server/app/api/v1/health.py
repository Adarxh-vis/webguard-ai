"""
Health check endpoints.

- `GET /health`     — full dependency status (database, redis, worker)
- `GET /health/live` — liveness probe (never checks deps)
- `GET /health/ready` — readiness probe (deps must be ok)
"""

from __future__ import annotations

import asyncio
import time

from fastapi import APIRouter, Request, status
from fastapi.responses import JSONResponse
from redis.asyncio import Redis

from app import __version__
from app.config import settings
from app.db.session import check_database_health
from app.logging import get_logger
from app.schemas.common import HealthResponse, HealthServices
from app.tasks.celery_app import celery_app

log = get_logger(__name__)
router = APIRouter()


# Helpers
async def _check_redis(redis: Redis | None) -> str:
    if redis is None:
        return "down"
    try:
        await redis.ping()
        return "ok"
    except Exception:
        return "down"


async def _check_worker(redis: Redis | None) -> str:
    """
    Worker health is checked via Celery control ping, falling back to
    Redis heartbeat keys inspection.
    """
    if redis is None:
        return "down"
    try:
        loop = asyncio.get_running_loop()
        responses = await loop.run_in_executor(
            None, lambda: celery_app.control.ping(timeout=0.3)
        )
        if responses and any("pong" in str(r).lower() for r in responses):
            return "ok"
        keys = await redis.keys("celery@*")
        return "ok" if keys else "degraded"
    except Exception:
        return "degraded"


def _uptime_seconds(request: Request) -> float:
    state = getattr(request.app.state, "app_state", None)
    if state is None or not getattr(state, "startup_time", 0):
        return 0.0
    return time.perf_counter() - state.startup_time


# Routes
@router.get(
    "/health",
    response_model=HealthResponse,
    summary="Full health check",
    tags=["health"],
)
async def health(request: Request) -> HealthResponse:
    db_ok = await check_database_health()
    redis = getattr(request.app.state, "redis", None)
    redis_status = await _check_redis(redis)
    worker_status = await _check_worker(redis)

    services = HealthServices(
        database="ok" if db_ok else "down",
        redis=redis_status,  # type: ignore[arg-type]
        worker=worker_status,  # type: ignore[arg-type]
    )

    overall: str
    if services.database == "ok" and services.redis == "ok":
        overall = "ok"
    elif services.database == "down" or services.redis == "down":
        overall = "down"
    else:
        overall = "degraded"

    return HealthResponse(
        status=overall,  # type: ignore[arg-type]
        version=__version__,
        uptime_seconds=round(_uptime_seconds(request), 2),
        services=services,
    )


@router.get("/health/live", summary="Liveness probe", tags=["health"])
async def liveness() -> dict[str, str]:
    """Liveness — process is running."""
    return {"status": "ok", "version": __version__}


@router.get("/health/ready", summary="Readiness probe", tags=["health"])
async def readiness(request: Request) -> JSONResponse:
    """Readiness — dependencies are available to serve traffic."""
    db_ok = await check_database_health()
    redis = getattr(request.app.state, "redis", None)
    redis_status = await _check_redis(redis)

    ready = db_ok and redis_status == "ok"
    payload = {
        "status": "ok" if ready else "not_ready",
        "version": __version__,
        "environment": settings.ENVIRONMENT,
        "database": "ok" if db_ok else "down",
        "redis": redis_status,
    }

    return JSONResponse(
        status_code=status.HTTP_200_OK if ready else status.HTTP_503_SERVICE_UNAVAILABLE,
        content=payload,
    )


__all__ = ["router"]