"""
Seed demo data — creates a demo user + sample scans when DEMO_MODE=true.

Safe to run repeatedly: checks for existing rows before inserting.

Run directly:
    python -m scripts.seed_demo
"""

from __future__ import annotations

import asyncio
from datetime import datetime, timedelta, timezone
from uuid import uuid4

from sqlalchemy import select

from app.config import settings
from app.core.security import hash_password
from app.db.session import session_scope
from app.logging import configure_logging, get_logger
from app.models.audit_finding import (
    AuditFinding,
    FindingCategory,
    FindingSeverity,
)
from app.models.phishing_feature import PhishingFeature
from app.models.scan import PhishingVerdict, Scan, ScanStatus, ScanType
from app.models.target import Target
from app.models.user import User

log = get_logger(__name__)


# ─────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────
async def _get_or_create_demo_user() -> User | None:
    async with session_scope() as db:
        result = await db.execute(
            select(User).where(User.email == settings.DEMO_USER_EMAIL)
        )
        user = result.scalar_one_or_none()

        if user is not None:
            log.info("demo_user_exists", email=user.email)
            return user

        user = User(
            email=settings.DEMO_USER_EMAIL,
            name="Demo User",
            hashed_password=hash_password(settings.DEMO_USER_PASSWORD),
            is_active=True,
            is_superuser=False,
        )
        db.add(user)
        await db.flush()
        await db.refresh(user)

        log.info("demo_user_created", email=user.email, user_id=str(user.id))
        return user


async def _clear_demo_scans(user_id) -> None:  # type: ignore[no-untyped-def]
    """Remove existing demo scans so the seed is idempotent."""
    async with session_scope() as db:
        result = await db.execute(select(Scan).where(Scan.user_id == user_id))
        scans = list(result.scalars().all())

        for scan in scans:
            await db.delete(scan)

        if scans:
            log.info("demo_scans_cleared", count=len(scans))


async def _create_demo_target(db, base_url: str, domain: str) -> Target:  # type: ignore[no-untyped-def]
    result = await db.execute(select(Target).where(Target.base_url == base_url))
    target = result.scalar_one_or_none()
    if target is not None:
        return target

    target = Target(domain=domain, base_url=base_url, scan_count=0)
    db.add(target)
    await db.flush()
    return target


async def _create_phishing_scan(user_id, target: Target) -> None:  # type: ignore[no-untyped-def]
    async with session_scope() as db:
        scan = Scan(
            user_id=user_id,
            target_id=target.id,
            target_url="https://shady-login.tk/verify",
            domain="shady-login.tk",
            scan_type=ScanType.PHISHING,
            status=ScanStatus.COMPLETED,
            safety_score=18,
            phishing_verdict=PhishingVerdict.PHISHING,
            phishing_confidence=0.94,
            summary={
                "total_findings": 0,
                "critical_count": 0,
                "high_count": 0,
                "medium_count": 0,
                "low_count": 0,
                "info_count": 0,
                "duration_ms": 890,
            },
            started_at=datetime.now(tz=timezone.utc) - timedelta(minutes=10),
            completed_at=datetime.now(tz=timezone.utc) - timedelta(minutes=10),
        )
        db.add(scan)
        await db.flush()

        db.add(
            PhishingFeature(
                scan_id=scan.id,
                model_version="rf_v1",
                features={
                    "url_length": 32,
                    "hostname_length": 15,
                    "path_length": 7,
                    "num_dots": 1,
                    "num_hyphens": 1,
                    "num_underscores": 0,
                    "num_slashes": 3,
                    "num_digits_in_host": 0,
                    "has_at_symbol": False,
                    "has_double_slash_redirect": False,
                    "has_ip_host": False,
                    "is_https": True,
                    "tld_in_subdomain": False,
                    "punycode_detected": False,
                    "url_entropy": 3.9,
                    "domain_age_days": 5,
                    "domain_registration_length_days": 365,
                    "has_mx_record": False,
                    "ssl_valid": True,
                    "ssl_days_to_expiry": 90,
                    "ssl_self_signed": False,
                },
                probability=0.94,
                flags=[
                    {
                        "code": "very_recent_domain",
                        "label": "Very recently registered domain",
                        "description": "Domain registered less than 7 days ago.",
                        "severity": "critical",
                    },
                    {
                        "code": "suspicious_tld",
                        "label": "Suspicious TLD",
                        "description": ".tk TLD is common in phishing.",
                        "severity": "medium",
                    },
                ],
            )
        )
        target.scan_count += 1

        log.info("demo_phishing_scan_created", scan_id=str(scan.id))


async def _create_audit_scan(user_id, target: Target) -> None:  # type: ignore[no-untyped-def]
    async with session_scope() as db:
        scan = Scan(
            user_id=user_id,
            target_id=target.id,
            target_url="https://example.com",
            domain="example.com",
            scan_type=ScanType.AUDIT,
            status=ScanStatus.COMPLETED,
            safety_score=72,
            phishing_verdict=None,
            phishing_confidence=None,
            summary={
                "total_findings": 4,
                "critical_count": 1,
                "high_count": 1,
                "medium_count": 1,
                "low_count": 1,
                "info_count": 0,
                "duration_ms": 3420,
            },
            started_at=datetime.now(tz=timezone.utc) - timedelta(hours=2),
            completed_at=datetime.now(tz=timezone.utc) - timedelta(hours=2),
        )
        db.add(scan)
        await db.flush()

        findings = [
            AuditFinding(
                scan_id=scan.id,
                title="Missing Content-Security-Policy header",
                severity=FindingSeverity.CRITICAL,
                category=FindingCategory.MISSING_SECURITY_HEADER,
                cwe_id="CWE-1021",
                affected_item="Header: Content-Security-Policy",
                description=(
                    "No CSP is set. Without CSP, the site has no defense-in-depth "
                    "against XSS and data injection attacks."
                ),
                remediation=(
                    "Content-Security-Policy: default-src 'self'; "
                    "script-src 'self'; object-src 'none'"
                ),
            ),
            AuditFinding(
                scan_id=scan.id,
                title="Cookie 'session' missing Secure flag",
                severity=FindingSeverity.HIGH,
                category=FindingCategory.INSECURE_COOKIE,
                cwe_id="CWE-614",
                affected_item="Cookie: session",
                description=(
                    "The session cookie is not marked Secure and may be "
                    "transmitted over unencrypted HTTP."
                ),
                remediation="Set-Cookie: session=...; Secure; HttpOnly; SameSite=Lax",
            ),
            AuditFinding(
                scan_id=scan.id,
                title="Missing X-Frame-Options header",
                severity=FindingSeverity.MEDIUM,
                category=FindingCategory.MISSING_SECURITY_HEADER,
                cwe_id="CWE-1021",
                affected_item="Header: X-Frame-Options",
                description="The site can be embedded in an iframe.",
                remediation="X-Frame-Options: SAMEORIGIN",
            ),
            AuditFinding(
                scan_id=scan.id,
                title="Technology disclosure via Server header",
                severity=FindingSeverity.LOW,
                category=FindingCategory.INFO_DISCLOSURE,
                cwe_id="CWE-200",
                affected_item="Header: Server",
                description="The server reveals its software name and version.",
                remediation="Suppress the Server header at the reverse proxy.",
            ),
        ]
        for f in findings:
            db.add(f)

        target.scan_count += 1

        log.info("demo_audit_scan_created", scan_id=str(scan.id))


async def _create_failed_scan(user_id, target: Target) -> None:  # type: ignore[no-untyped-def]
    async with session_scope() as db:
        scan = Scan(
            user_id=user_id,
            target_id=target.id,
            target_url="https://unreachable.invalid",
            domain="unreachable.invalid",
            scan_type=ScanType.AUDIT,
            status=ScanStatus.FAILED,
            safety_score=100,
            error_message="The target could not be reached",
            started_at=datetime.now(tz=timezone.utc) - timedelta(minutes=30),
            completed_at=datetime.now(tz=timezone.utc) - timedelta(minutes=30),
        )
        db.add(scan)
        target.scan_count += 1

        log.info("demo_failed_scan_created", scan_id=str(scan.id))


# ─────────────────────────────────────────────
# Orchestrator
# ─────────────────────────────────────────────
async def seed_demo() -> None:
    if not settings.DEMO_MODE:
        log.info("seed_demo_skipped", reason="DEMO_MODE disabled")
        return

    configure_logging()

    log.info("seed_demo_started")

    user = await _get_or_create_demo_user()
    if user is None:
        log.error("seed_demo_no_user")
        return

    # Idempotent: clear existing demo scans
    await _clear_demo_scans(user.id)

    # Create targets + scans
    async with session_scope() as db:
        target1 = await _create_demo_target(
            db, "https://shady-login.tk", "shady-login.tk"
        )
        target2 = await _create_demo_target(
            db, "https://example.com", "example.com"
        )
        target3 = await _create_demo_target(
            db, "https://unreachable.invalid", "unreachable.invalid"
        )

    await _create_phishing_scan(user.id, target1)
    await _create_audit_scan(user.id, target2)
    await _create_failed_scan(user.id, target3)

    log.info("seed_demo_complete", user_id=str(user.id))


# ─────────────────────────────────────────────
# CLI
# ─────────────────────────────────────────────
if __name__ == "__main__":
    asyncio.run(seed_demo())