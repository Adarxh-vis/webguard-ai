"""
WebSocket endpoint for live scan progress.

Client connects to: `/ws/scans/{scan_id}?token=<jwt>`

The server:
    1. Authenticates the JWT (query param — WS doesn't support headers cleanly)
    2. Subscribes to Redis channel `scan:<scan_id>`
    3. Forwards every message to the client as JSON
    4. Sends a periodic ping to detect dead connections
    5. Sends a terminal "complete"/"failed" message when the scan finishes

The route is mounted in main.py under `/ws` (not `/api/v1`).
"""

from __future__ import annotations

import asyncio
import json
from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Query, WebSocket, WebSocketDisconnect
from redis.asyncio import Redis
from sqlalchemy import select

from app.config import settings
from app.core.security import decode_token
from app.db.session import session_scope
from app.logging import get_logger, scan_id_ctx
from app.models.scan import Scan, ScanStatus

log = get_logger(__name__)
router = APIRouter()


# Constants
PING_INTERVAL_SECONDS = 20
IDLE_TIMEOUT_SECONDS = 5 * 60  # drop if no scan activity for 5 min


# Helpers
async def _authenticate(token: str | None) -> UUID | None:
    if not token:
        return None
    try:
        claims = decode_token(token, expected_type="access")
        sub = claims.get("sub")
        if not sub:
            return None
        return UUID(sub)
    except Exception:
        return None


async def _scan_exists(scan_id: UUID, user_id: UUID) -> Scan | None:
    async with session_scope() as db:
        result = await db.execute(
            select(Scan).where(Scan.id == scan_id, Scan.user_id == user_id)
        )
        return result.scalar_one_or_none()


async def _terminal_payload(scan_id: UUID) -> dict | None:
    """If the scan is already terminal, return a synthetic terminal message."""
    async with session_scope() as db:
        scan = await db.get(Scan, scan_id)
        if scan is None:
            return None
        if scan.status == ScanStatus.COMPLETED:
            return {
                "type": "complete",
                "scan_id": str(scan.id),
                "timestamp": datetime.now(tz=timezone.utc).isoformat(),
                "data": {
                    "status": "COMPLETED",
                    "safety_score": scan.safety_score,
                    "verdict": scan.phishing_verdict.value
                    if scan.phishing_verdict
                    else None,
                },
            }
        if scan.status == ScanStatus.FAILED:
            return {
                "type": "failed",
                "scan_id": str(scan.id),
                "timestamp": datetime.now(tz=timezone.utc).isoformat(),
                "data": {
                    "status": "FAILED",
                    "error": scan.error_message or "Scan failed",
                },
            }
        return None


# WebSocket route
@router.websocket("/scans/{scan_id}")
async def scan_progress_ws(
    websocket: WebSocket,
    scan_id: UUID,
    token: str | None = Query(default=None),
) -> None:
    # Auth
    user_id = await _authenticate(token)
    if user_id is None:
        await websocket.close(code=4401, reason="Unauthorized")
        return

    scan = await _scan_exists(scan_id, user_id)
    if scan is None:
        await websocket.close(code=4404, reason="Scan not found")
        return

    scan_id_ctx.set(str(scan_id))
    await websocket.accept()

    log.info("ws_connected", scan_id=str(scan_id), user_id=str(user_id))

    # ── If already terminal, send and close ──
    terminal = await _terminal_payload(scan_id)
    if terminal is not None:
        try:
            await websocket.send_text(json.dumps(terminal))
        finally:
            await websocket.close(code=1000)
            log.info("ws_closed_immediately", scan_id=str(scan_id))
        return

    # Redis subscription
    redis: Redis = Redis.from_url(
        settings.REDIS_URL,
        encoding="utf-8",
        decode_responses=True,
    )
    pubsub = redis.pubsub()
    channel = f"{settings.REDIS_PUBSUB_CHANNEL_PREFIX}{scan_id}"
    await pubsub.subscribe(channel)

    stop_event = asyncio.Event()

    async def _forward_messages() -> None:
        """Pump Redis messages to the WebSocket until terminal or disconnect."""
        try:
            async for message in pubsub.listen():
                if stop_event.is_set():
                    break
                if message.get("type") != "message":
                    continue

                payload_raw = message.get("data")
                if not payload_raw:
                    continue

                # Forward as-is; publisher already serializes to JSON string
                await websocket.send_text(payload_raw)

                # Detect terminal to close
                try:
                    parsed = json.loads(payload_raw)
                    if parsed.get("type") in ("complete", "failed"):
                        stop_event.set()
                        break
                except json.JSONDecodeError:
                    continue
        except asyncio.CancelledError:
            raise
        except Exception as exc:
            log.warning(
                "ws_forward_error", scan_id=str(scan_id), error=str(exc)
            )

    async def _heartbeat() -> None:
        """Send periodic pings and detect dead connections."""
        while not stop_event.is_set():
            try:
                await asyncio.sleep(PING_INTERVAL_SECONDS)
                if stop_event.is_set():
                    break
                await websocket.send_text(
                    json.dumps(
                        {
                            "type": "ping",
                            "scan_id": str(scan_id),
                            "timestamp": datetime.now(tz=timezone.utc).isoformat(),
                            "data": {},
                        }
                    )
                )
            except Exception:
                stop_event.set()
                break

    async def _watch_client() -> None:
        """Consume incoming frames (pongs, close) so the socket stays alive."""
        try:
            while not stop_event.is_set():
                try:
                    await asyncio.wait_for(
                        websocket.receive_text(),
                        timeout=IDLE_TIMEOUT_SECONDS,
                    )
                except asyncio.TimeoutError:
                    continue
                except WebSocketDisconnect:
                    stop_event.set()
                    break
        except Exception:
            stop_event.set()

    forward_task = asyncio.create_task(_forward_messages())
    heartbeat_task = asyncio.create_task(_heartbeat())
    watch_task = asyncio.create_task(_watch_client())

    try:
        await stop_event.wait()
    finally:
        for task in (forward_task, heartbeat_task, watch_task):
            task.cancel()

        try:
            await pubsub.unsubscribe(channel)
            await pubsub.close()
        except Exception:
            pass

        try:
            await redis.aclose()
        except Exception:
            pass

        try:
            await websocket.close(code=1000)
        except Exception:
            pass

        log.info("ws_disconnected", scan_id=str(scan_id))


__all__ = ["router"]