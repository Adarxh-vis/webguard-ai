"""
Webhook dispatch service — sends signed JSON notifications to user-configured webhooks.
Supports Slack/Discord-friendly fields as well as standard HMAC-SHA256 webhook signatures.
"""

from __future__ import annotations

import hashlib
import hmac
import json
from datetime import datetime, timezone
from typing import Any
from uuid import UUID

import httpx
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.logging import get_logger
from app.models.webhook import WebhookEndpoint

log = get_logger(__name__)


def sign_payload(secret: str, payload_bytes: bytes) -> str:
    return hmac.new(secret.encode("utf-8"), payload_bytes, hashlib.sha256).hexdigest()


async def send_webhook_request(
    webhook: WebhookEndpoint,
    event: str,
    data: dict[str, Any],
) -> tuple[bool, int | None, str | None]:
    """Dispatch an HTTP POST to a single WebhookEndpoint."""
    payload: dict[str, Any] = {
        "event": event,
        "timestamp": datetime.now(tz=timezone.utc).isoformat(),
        "source": "WebGuard AI",
        "data": data,
        # Slack/Discord compatibility field
        "text": f"[WebGuard AI] {event}: {data.get('summary', data.get('url', 'Security Alert'))}",
        "content": f"**[WebGuard AI] {event}** — {data.get('summary', data.get('url', 'Security Alert'))}",
    }
    body = json.dumps(payload).encode("utf-8")
    headers = {
        "Content-Type": "application/json",
        "User-Agent": "WebGuardAI-Webhook/1.0",
        "X-WebGuard-Event": event,
    }
    if webhook.secret:
        headers["X-WebGuard-Signature"] = f"sha256={sign_payload(webhook.secret, body)}"

    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            resp = await client.post(webhook.url, content=body, headers=headers)
            webhook.last_triggered_at = datetime.now(tz=timezone.utc)
            webhook.last_status_code = resp.status_code
            return (200 <= resp.status_code < 300), resp.status_code, None
    except Exception as exc:
        webhook.last_triggered_at = datetime.now(tz=timezone.utc)
        webhook.last_status_code = 0
        return False, None, str(exc)


async def dispatch_user_webhooks(
    db: AsyncSession,
    user_id: UUID,
    event: str,
    data: dict[str, Any],
) -> None:
    """Fire all active webhooks subscribed to `event` for the user."""
    try:
        rows = await db.execute(
            select(WebhookEndpoint).where(
                WebhookEndpoint.user_id == user_id,
                WebhookEndpoint.is_active.is_(True),
            )
        )
        hooks = list(rows.scalars().all())
        for hook in hooks:
            if event in (hook.events or []):
                await send_webhook_request(hook, event, data)
                db.add(hook)
        if hooks:
            await db.flush()
    except Exception as exc:
        log.warning("webhook_dispatch_failed", user_id=str(user_id), event=event, error=str(exc))


__all__ = ["send_webhook_request", "dispatch_user_webhooks", "sign_payload"]
