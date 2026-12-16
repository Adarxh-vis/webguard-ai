"""
Celery tasks — vulnerability audits, phishing analysis, report generation.

All tasks are sync functions that internally drive async code via
`asyncio.run`. State is persisted to Postgres via `sync_session_scope`.
Progress and terminal signals are published to Redis for the WebSocket layer.
"""

from __future__ import annotations

import asyncio
import traceback
from datetime import datetime, timezone
from typing import Any
from uuid import UUID

from celery.exceptions import SoftTimeLimitExceeded
from sqlalchemy import select

from app.core.exceptions import TargetNotAllowedError, TargetUnreachableError
from app.db.session import sync_session_scope
from app.engines.phishing.engine import PhishingEngine
from app.engines.vuln.base import Finding
from app.engines.vuln.engine import VulnerabilityEngine
from app.logging import configure_logging, get_logger
from app.models.audit_finding import AuditFinding
from app.models.phishing_feature import PhishingFeature
from app.models.scan import PhishingVerdict, Scan, ScanStatus
from app.tasks.celery_app import celery_app
from app.tasks.progress import (
    publish_complete,
    publish_failed,
    publish_log,
    publish_progress,
)

log = get_logger(__name__)


# Helpers
def _sync_publish_progress(
    scan_id: str, stage: str, progress: int, message: str | None = None
) -> None:
    publish_progress(
        scan_id,
        stage=stage,
        progress=progress,
        status="RUNNING",
        message=message,
    )


def _load_scan(scan_id: str) -> Scan:
    with sync_session_scope() as db:
        scan = db.get(Scan, UUID(scan_id))
        if scan is None:
            raise ValueError(f"Scan {scan_id} not found")
        return scan


def _mark_running(scan_id: str) -> None:
    with sync_session_scope() as db:
        scan = db.get(Scan, UUID(scan_id))
        if scan is None:
            return
        scan.status = ScanStatus.RUNNING
        scan.started_at = datetime.now(tz=timezone.utc)
        scan.error_message = None


def _mark_failed(scan_id: str, error: str) -> None:
    with sync_session_scope() as db:
        scan = db.get(Scan, UUID(scan_id))
        if scan is None:
            return
        scan.status = ScanStatus.FAILED
        scan.error_message = error[:2000]
        scan.completed_at = datetime.now(tz=timezone.utc)


# Audit task
@celery_app.task(
    bind=True,
    name="app.tasks.scan_tasks.run_audit_task",
    max_retries=2,
    acks_late=True,
)
def run_audit_task(
    self: Any,
    scan_id: str,
    target_url: str,
    mode: str = "standard",
) -> dict[str, Any]:
    """
    Execute a full vulnerability audit for a queued scan.
    """
    configure_logging()

    log.info("audit_task_started", scan_id=scan_id, target=target_url, mode=mode)
    _mark_running(scan_id)
    _sync_publish_progress(scan_id, "handshake", 5, "Initializing scanner")

    def _on_progress(stage: str, pct: int, message: str | None) -> None:
        _sync_publish_progress(scan_id, stage, pct, message)
        publish_log(
            scan_id,
            level="info",
            message=message or f"Stage: {stage}",
        )

    try:
        engine = VulnerabilityEngine(mode=mode, progress=_on_progress)
        result = asyncio.run(engine.scan(target_url))

        _persist_audit_result(scan_id, result)

        publish_complete(
            scan_id,
            safety_score=result.score.total_score,
        )

        log.info(
            "audit_task_completed",
            scan_id=scan_id,
            score=result.score.total_score,
            findings=len(result.findings),
            duration_ms=result.duration_ms,
        )

        return {
            "scan_id": scan_id,
            "status": "COMPLETED",
            "score": result.score.total_score,
            "findings": len(result.findings),
        }

    except (TargetNotAllowedError, TargetUnreachableError) as exc:
        log.warning("audit_task_target_error", scan_id=scan_id, error=str(exc))
        _mark_failed(scan_id, str(exc))
        publish_failed(scan_id, error=str(exc))
        return {"scan_id": scan_id, "status": "FAILED", "error": str(exc)}

    except SoftTimeLimitExceeded:
        log.warning("audit_task_timeout", scan_id=scan_id)
        _mark_failed(scan_id, "Scan exceeded its time limit")
        publish_failed(scan_id, error="Scan timed out")
        return {"scan_id": scan_id, "status": "FAILED", "error": "timeout"}

    except Exception as exc:
        log.error("audit_task_failed", scan_id=scan_id, error=str(exc), exc_info=True)
        _mark_failed(scan_id, str(exc))
        publish_failed(scan_id, error="Internal scanner error")
        raise self.retry(exc=exc, countdown=5 * (self.request.retries + 1))


def _persist_audit_result(scan_id: str, result: Any) -> None:
    with sync_session_scope() as db:
        scan = db.get(Scan, UUID(scan_id))
        if scan is None:
            return

        # Findings
        for f in result.findings:
            db.add(
                AuditFinding(
                    scan_id=scan.id,
                    title=f.title,
                    severity=f.severity,
                    category=f.category,
                    cwe_id=f.cwe_id,
                    affected_item=f.affected_item,
                    description=f.description,
                    remediation=f.remediation,
                    raw_evidence=f.raw_evidence,
                )
            )

        # Summary
        scan.safety_score = result.score.total_score
        scan.summary = {
            "total_findings": result.score.findings_count,
            "critical_count": result.score.breakdown_by_severity["CRITICAL"],
            "high_count": result.score.breakdown_by_severity["HIGH"],
            "medium_count": result.score.breakdown_by_severity["MEDIUM"],
            "low_count": result.score.breakdown_by_severity["LOW"],
            "info_count": result.score.breakdown_by_severity["INFO"],
            "duration_ms": result.duration_ms,
        }
        scan.status = ScanStatus.COMPLETED
        scan.completed_at = datetime.now(tz=timezone.utc)


# Phishing task (async wrapper for Celery)
@celery_app.task(
    bind=True,
    name="app.tasks.scan_tasks.analyze_phishing_task",
    max_retries=1,
    acks_late=True,
)
def analyze_phishing_task(
    self: Any,
    scan_id: str,
    url: str,
) -> dict[str, Any]:
    """
    Persist a phishing analysis result to the DB and publish progress.
    """
    configure_logging()
    log.info("phishing_task_started", scan_id=scan_id, url=url)
    _mark_running(scan_id)
    _sync_publish_progress(scan_id, "analyzing", 30, "Running ML classifier")

    try:
        from app.config import settings

        engine = PhishingEngine(model_path=settings.ml_model_path)
        result = engine.analyze(url)

        _sync_publish_progress(scan_id, "persisting", 85, "Saving results")

        with sync_session_scope() as db:
            scan = db.get(Scan, UUID(scan_id))
            if scan is None:
                return {"scan_id": scan_id, "status": "FAILED", "error": "not found"}

            scan.safety_score = int(result.score)
            scan.phishing_verdict = PhishingVerdict(result.verdict)
            scan.phishing_confidence = result.confidence
            scan.status = ScanStatus.COMPLETED
            scan.completed_at = datetime.now(tz=timezone.utc)
            scan.summary = {
                "total_findings": 0,
                "critical_count": 0,
                "high_count": 0,
                "medium_count": 0,
                "low_count": 0,
                "info_count": 0,
                "duration_ms": 0,
            }

            db.add(
                PhishingFeature(
                    scan_id=scan.id,
                    model_version=result.model_version,
                    features=result.features,
                    probability=result.confidence,
                    flags=result.flags,
                )
            )

        publish_complete(
            scan_id,
            safety_score=int(result.score),
            verdict=result.verdict,
        )

        log.info(
            "phishing_task_completed",
            scan_id=scan_id,
            verdict=result.verdict,
            score=result.score,
        )

        return {
            "scan_id": scan_id,
            "status": "COMPLETED",
            "verdict": result.verdict,
            "score": result.score,
        }

    except SoftTimeLimitExceeded:
        _mark_failed(scan_id, "Phishing analysis timed out")
        publish_failed(scan_id, error="Timed out")
        return {"scan_id": scan_id, "status": "FAILED", "error": "timeout"}

    except Exception as exc:
        log.error(
            "phishing_task_failed",
            scan_id=scan_id,
            error=str(exc),
            traceback=traceback.format_exc(),
        )
        _mark_failed(scan_id, str(exc))
        publish_failed(scan_id, error="Analysis failed")
        raise self.retry(exc=exc, countdown=3)


# Report generation (stub — implemented in a later step)
@celery_app.task(
    bind=True,
    name="app.tasks.scan_tasks.generate_report_task",
    max_retries=1,
    acks_late=True,
)
def generate_report_task(
    self: Any,
    scan_id: str,
    fmt: str = "pdf",
) -> dict[str, Any]:
    """
    Generate a PDF or JSON report for a completed scan. Placeholder —
    the report module will be added in a subsequent step.
    """
    configure_logging()
    log.info("report_task_started", scan_id=scan_id, fmt=fmt)

    try:
        from app.services.report_service import ReportService

        service = ReportService()
        storage_key = service.generate(scan_id=scan_id, fmt=fmt)

        publish_log(scan_id, level="success", message=f"Report ready: {fmt.upper()}")
        return {"scan_id": scan_id, "status": "COMPLETED", "storage_key": storage_key}

    except Exception as exc:
        log.error("report_task_failed", scan_id=scan_id, error=str(exc))
        publish_log(scan_id, level="error", message="Report generation failed")
        raise self.retry(exc=exc, countdown=5)


__all__ = [
    "run_audit_task",
    "analyze_phishing_task",
    "generate_report_task",
]