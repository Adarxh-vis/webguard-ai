"""
Vulnerability scanning engine — the orchestrator.

Runs all configured checks in parallel-safe fashion, aggregates findings,
computes a score, and emits progress events for the WebSocket stream.
"""

from __future__ import annotations

import asyncio
import time
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any, Awaitable, Callable

from app.config import settings
from app.core.exceptions import TargetUnreachableError
from app.engines.vuln.base import Finding, FindingSeverity
from app.engines.vuln.canary import audit_canary
from app.engines.vuln.cookies import audit_cookies
from app.engines.vuln.dns_audit import audit_dns, audit_html_security
from app.engines.vuln.headers import audit_headers
from app.engines.vuln.http_client import (
    ProbeResponse,
    build_client,
    ensure_reachable,
    probe,
    validate_target,
)
from app.engines.vuln.info_leak import audit_info_leak, audit_metadata_endpoints
from app.engines.vuln.scoring import ScoreBreakdown, compute_score
from app.engines.vuln.ssl_check import audit_ssl
from app.engines.vuln.tech_detect import audit_api_exposure, audit_technology
from app.logging import get_logger

log = get_logger(__name__)


# Result
@dataclass(slots=True)
class ScanResult:
    target_url: str
    final_url: str
    status_code: int
    findings: list[Finding]
    score: ScoreBreakdown
    duration_ms: int
    stages: list[dict[str, Any]] = field(default_factory=list)

    def to_dict(self) -> dict[str, Any]:
        return {
            "target_url": self.target_url,
            "final_url": self.final_url,
            "status_code": self.status_code,
            "findings": [f.to_dict() for f in self.findings],
            "score": self.score.to_dict(),
            "duration_ms": self.duration_ms,
            "stages": self.stages,
        }


# Progress callback type
ProgressCallback = Callable[[str, int, str | None], Awaitable[None] | None]


# Engine
class VulnerabilityEngine:
    """
    Runs the complete audit for a target.

    Constructor takes an optional progress callback so Celery tasks can
    forward stage updates to Redis pub/sub for the WebSocket stream.
    """

    def __init__(
        self,
        *,
        mode: str = "standard",
        progress: ProgressCallback | None = None,
    ) -> None:
        self.mode = mode
        self.progress = progress
        self._stages: list[dict[str, Any]] = []

    # Public API
    async def scan(self, target_url: str) -> ScanResult:
        start = time.perf_counter()

        validate_target(target_url)

        # Stage 1: handshake
        await self._emit("handshake", 10, "Connecting to target")
        async with build_client() as client:
            response = await probe(client, target_url)
            ensure_reachable(response)

            await self._emit("headers", 25, "Auditing security headers")
            findings: list[Finding] = []
            findings.extend(audit_headers(response))

            await self._emit("cookies", 40, "Analyzing cookies & HTML assets")
            findings.extend(audit_cookies(response))
            findings.extend(audit_html_security(response))

            await self._emit("info", 55, "Fingerprinting stack & info leaks")
            findings.extend(audit_info_leak(response))
            findings.extend(audit_technology(response))
            findings.extend(await audit_metadata_endpoints(client, target_url))

            await self._emit("ssl", 70, "Inspecting TLS & DNS posture")
            findings.extend(audit_ssl(response.final_url))
            try:
                findings.extend(await audit_dns(response.final_url))
            except Exception as exc:
                log.warning("dns_audit_failed", error=str(exc))

            if self.mode == "comprehensive":
                await self._emit("canary", 85, "Probing input reflection & API surface")
                try:
                    findings.extend(await audit_api_exposure(client, target_url))
                except Exception as exc:
                    log.warning("api_exposure_probe_failed", error=str(exc))
                try:
                    findings.extend(await audit_canary(response))
                except Exception as exc:
                    log.warning("canary_probe_failed", error=str(exc))

            await self._emit("report", 95, "Compiling results")

        score = compute_score(findings)
        duration_ms = int((time.perf_counter() - start) * 1000)

        await self._emit("complete", 100, "Scan complete")

        return ScanResult(
            target_url=target_url,
            final_url=response.final_url,
            status_code=response.status_code,
            findings=findings,
            score=score,
            duration_ms=duration_ms,
            stages=self._stages,
        )

    # Progress helper
    async def _emit(self, stage: str, pct: int, message: str | None) -> None:
        entry = {
            "stage": stage,
            "progress": pct,
            "message": message,
            "at": datetime.now(tz=timezone.utc).isoformat(),
        }
        self._stages.append(entry)

        log.info(
            "scan_stage",
            stage=stage,
            progress=pct,
            message=message,
        )

        if self.progress is None:
            return

        try:
            result = self.progress(stage, pct, message)
            if asyncio.iscoroutine(result):
                await result
        except Exception as exc:
            log.warning("progress_callback_failed", error=str(exc))


# Sync façade (used by Celery)
def run_scan(target_url: str, mode: str = "standard") -> ScanResult:
    """
    Blocking helper for Celery workers. Runs the async engine in a fresh
    event loop. Not safe to call from an existing async context.
    """
    engine = VulnerabilityEngine(mode=mode)
    return asyncio.run(engine.scan(target_url))


__all__ = [
    "VulnerabilityEngine",
    "ScanResult",
    "run_scan",
]