"""
Progress publishing for live scan updates.

Celery workers publish JSON messages to Redis channels keyed by scan ID.
The WebSocket endpoint (`app/api/v1/ws.py`) subscribes to those channels
and forwards messages to the frontend.

Channel naming:
    scan:<scan_id>       — progress + log messages
    scan:<scan_id>:done  — terminal signal (fires once)
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from typing import Any

import redis as redis_sync

from app.config import settings
from app.logging import get_logger

log = get_logger(__name__)


# Shared sync Redis client (for Celery workers)
_redis: redis_sync.Redis | None = None


def _client() -> redis_sync.Redis:
    global _redis
    if _redis is None:
        _redis = redis_sync.from_url(
            settings.REDIS_URL,
            decode_responses=True,
            socket_timeout=5,
            socket_connect_timeout=5,
        )
    return _redis


def _channel(scan_id: str) -> str:
    prefix = settings.REDIS_PUBSUB_CHANNEL_PREFIX
    return f"{prefix}{scan_id}"


def _now_iso() -> str:
    return datetime.now(tz=timezone.utc).isoformat()


def _publish(scan_id: str, payload: dict[str, Any]) -> None:
    try:
        _client().publish(_channel(scan_id), json.dumps(payload))
    except Exception as exc:
        log.warning(
            "publish_failed",
            scan_id=scan_id,
            channel=_channel(scan_id),
            error=str(exc),
        )


# Public API
def publish_progress(
    scan_id: str,
    *,
    stage: str,
    progress: int,
    status: str = "RUNNING",
    message: str | None = None,
    current_stage: str | None = None,
) -> None:
    """Publish a structured progress update."""
    payload = {
        "type": "progress",
        "scan_id": scan_id,
        "timestamp": _now_iso(),
        "data": {
            "status": status,
            "progress": max(0, min(100, progress)),
            "current_stage": current_stage or stage,
            "message": message,
            "stage": stage,
        },
    }
    _publish(scan_id, payload)


def publish_log(
    scan_id: str,
    *,
    level: str,
    message: str,
) -> None:
    """Publish a single log line for the live log stream."""
    payload = {
        "type": "log",
        "scan_id": scan_id,
        "timestamp": _now_iso(),
        "data": {
            "timestamp": _now_iso(),
            "level": level,  # info | warn | error | success
            "message": message,
        },
    }
    _publish(scan_id, payload)


def publish_complete(
    scan_id: str,
    *,
    safety_score: int | None = None,
    verdict: str | None = None,
) -> None:
    """Publish a terminal success signal."""
    payload = {
        "type": "complete",
        "scan_id": scan_id,
        "timestamp": _now_iso(),
        "data": {
            "safety_score": safety_score,
            "verdict": verdict,
            "status": "COMPLETED",
        },
    }
    _publish(scan_id, payload)


def publish_failed(
    scan_id: str,
    *,
    error: str,
) -> None:
    """Publish a terminal failure signal."""
    payload = {
        "type": "failed",
        "scan_id": scan_id,
        "timestamp": _now_iso(),
        "data": {
            "error": error,
            "status": "FAILED",
        },
    }
    _publish(scan_id, payload)


def publish_terminal(
    scan_id: str,
    *,
    success: bool,
    error: str | None = None,
    safety_score: int | None = None,
    verdict: str | None = None,
) -> None:
    """Convenience wrapper — picks complete or failed based on success flag."""
    if success:
        publish_complete(scan_id, safety_score=safety_score, verdict=verdict)
    else:
        publish_failed(scan_id, error=error or "Scan failed")


__all__ = [
    "publish_progress",
    "publish_log",
    "publish_complete",
    "publish_failed",
    "publish_terminal",
]