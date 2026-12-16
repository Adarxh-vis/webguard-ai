"""
Phishing analysis endpoints.

- POST /phishing/analyze  → synchronous ML + heuristics inference
- GET  /phishing/recent   → recently analyzed URLs for the current user
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any
from uuid import UUID

import httpx
from fastapi import APIRouter, Query, Request, status
from sqlalchemy import desc, select

from app.core.deps import CurrentUser, DbSession
from app.core.exceptions import ModelNotLoadedError
from app.core.rate_limit import limiter
from app.engines.phishing.engine import PhishingEngine
from app.logging import get_logger
from app.models.scan import PhishingVerdict, Scan, ScanStatus, ScanType
from app.models.target import Target
from app.schemas.phishing import (
    HeuristicFlagResponse,
    PhishingAnalyzeRequest,
    PhishingAnalyzeResponse,
    PhishingBulkItem,
    PhishingBulkRequest,
    PhishingBulkResponse,
    PhishingFeatures,
    PhishingRecentItem,
    PhishingRecentResponse,
)

log = get_logger(__name__)
router = APIRouter()


# Helpers
def _get_engine(request: Request) -> PhishingEngine:
    engine = getattr(request.app.state, "phishing_engine", None)
    if engine is None:
        raise ModelNotLoadedError()
    return engine


async def _get_or_create_target(
    db: DbSession, base_url: str, domain: str
) -> Target:
    result = await db.execute(select(Target).where(Target.base_url == base_url))
    target = result.scalar_one_or_none()
    if target is not None:
        target.scan_count += 1
        return target

    target = Target(domain=domain, base_url=base_url, scan_count=1)
    db.add(target)
    await db.flush()
    return target


def _normalize_url(url: str) -> str:
    url = url.strip()
    if not url.lower().startswith(("http://", "https://")):
        url = f"https://{url}"
    return url


def _root_url(url: str) -> str:
    from urllib.parse import urlparse

    parsed = urlparse(url)
    return f"{parsed.scheme}://{parsed.netloc}"


async def _trace_redirects(url: str, max_hops: int = 5) -> list[dict[str, Any]]:
    """Safely follow HTTP redirect headers without executing content."""
    chain: list[dict[str, Any]] = []
    current = url
    try:
        async with httpx.AsyncClient(
            follow_redirects=False,
            timeout=2.5,
            headers={"User-Agent": "WebGuardAI-RedirectTracer/1.0"},
        ) as client:
            for hop in range(1, max_hops + 1):
                resp = await client.head(current)
                if resp.status_code in (405, 501):
                    resp = await client.get(current)
                chain.append(
                    {
                        "hop": hop,
                        "url": current,
                        "status_code": resp.status_code,
                        "location": resp.headers.get("location"),
                    }
                )
                location = resp.headers.get("location")
                if resp.status_code not in (301, 302, 303, 307, 308) or not location:
                    break
                from urllib.parse import urljoin

                current = urljoin(current, location)
    except Exception:
        if not chain:
            chain.append({"hop": 1, "url": url, "status_code": None, "location": None})
    return chain


# Analyze
@router.post(
    "/analyze",
    response_model=PhishingAnalyzeResponse,
    status_code=status.HTTP_200_OK,
    summary="Analyze a URL for phishing indicators",
)
async def analyze(
    payload: PhishingAnalyzeRequest,
    request: Request,
    db: DbSession,
    current_user: CurrentUser,
) -> PhishingAnalyzeResponse:
    raw_url = str(payload.url)
    url = _normalize_url(raw_url)

    engine = _get_engine(request)
    result = engine.analyze(url)
    redirect_chain = await _trace_redirects(url)

    # Persist scan + features
    domain = url.split("://", 1)[-1].split("/", 1)[0]
    base_url = _root_url(url)
    target = await _get_or_create_target(db, base_url=base_url, domain=domain)

    scan = Scan(
        user_id=current_user.id,
        target_id=target.id,
        target_url=url,
        domain=domain,
        scan_type=ScanType.PHISHING,
        status=ScanStatus.COMPLETED,
        safety_score=int(result.score),
        phishing_verdict=PhishingVerdict(result.verdict),
        phishing_confidence=result.confidence,
        started_at=datetime.now(tz=timezone.utc),
        completed_at=datetime.now(tz=timezone.utc),
        summary={
            "total_findings": len(result.flags),
            "critical_count": 0,
            "high_count": 0,
            "medium_count": 0,
            "low_count": 0,
            "info_count": 0,
            "duration_ms": 0,
        },
    )
    db.add(scan)
    await db.flush()

    from app.models.phishing_feature import PhishingFeature

    db.add(
        PhishingFeature(
            scan_id=scan.id,
            model_version=result.model_version,
            features=result.features,
            probability=result.confidence,
            flags=result.flags,
        )
    )

    log.info(
        "phishing_analyzed",
        user_id=str(current_user.id),
        url=url,
        verdict=result.verdict,
        score=round(result.score, 2),
    )

    return PhishingAnalyzeResponse(
        scan_id=scan.id,
        url=result.url,
        score=result.score,
        verdict=result.verdict,  # type: ignore[arg-type]
        confidence=result.confidence,
        features=PhishingFeatures(**result.features),
        flags=[HeuristicFlagResponse(**f) for f in result.flags],
        model_version=result.model_version,
        analyzed_at=result.analyzed_at,
        impersonated_brand=result.impersonated_brand,
        dns_intel=result.dns_intel,
        url_anatomy=result.url_anatomy,
        redirect_chain=redirect_chain,
    )


# Bulk Analyze
@router.post(
    "/bulk",
    response_model=PhishingBulkResponse,
    status_code=status.HTTP_200_OK,
    summary="Analyze up to 20 URLs in a single batch",
)
async def bulk_analyze(
    payload: PhishingBulkRequest,
    request: Request,
    db: DbSession,
    current_user: CurrentUser,
) -> PhishingBulkResponse:
    engine = _get_engine(request)
    from app.models.phishing_feature import PhishingFeature

    items: list[PhishingBulkItem] = []
    counts = {"LEGITIMATE": 0, "SUSPICIOUS": 0, "PHISHING": 0}

    for raw_url in payload.urls:
        url = _normalize_url(str(raw_url))
        result = engine.analyze(url)

        domain = url.split("://", 1)[-1].split("/", 1)[0]
        base_url = _root_url(url)
        target = await _get_or_create_target(db, base_url=base_url, domain=domain)

        scan = Scan(
            user_id=current_user.id,
            target_id=target.id,
            target_url=url,
            domain=domain,
            scan_type=ScanType.PHISHING,
            status=ScanStatus.COMPLETED,
            safety_score=int(result.score),
            phishing_verdict=PhishingVerdict(result.verdict),
            phishing_confidence=result.confidence,
            started_at=datetime.now(tz=timezone.utc),
            completed_at=datetime.now(tz=timezone.utc),
            summary={
                "total_findings": len(result.flags),
                "critical_count": 0,
                "high_count": 0,
                "medium_count": 0,
                "low_count": 0,
                "info_count": 0,
                "duration_ms": 0,
            },
        )
        db.add(scan)
        await db.flush()

        db.add(
            PhishingFeature(
                scan_id=scan.id,
                model_version=result.model_version,
                features=result.features,
                probability=result.confidence,
                flags=result.flags,
            )
        )

        counts[result.verdict] = counts.get(result.verdict, 0) + 1
        items.append(
            PhishingBulkItem(
                url=result.url,
                score=round(result.score, 2),
                verdict=result.verdict,  # type: ignore[arg-type]
                confidence=round(result.confidence, 4),
                impersonated_brand=result.impersonated_brand,
                flags_count=len(result.flags),
                scan_id=scan.id,
            )
        )

    await db.flush()

    return PhishingBulkResponse(
        items=items,
        total=len(items),
        legitimate=counts["LEGITIMATE"],
        suspicious=counts["SUSPICIOUS"],
        phishing=counts["PHISHING"],
    )


# Recent
@router.get(
    "/recent",
    response_model=PhishingRecentResponse,
    summary="Recently analyzed URLs",
)
async def recent(
    db: DbSession,
    current_user: CurrentUser,
    limit: int = Query(default=10, ge=1, le=50),
) -> PhishingRecentResponse:
    result = await db.execute(
        select(Scan)
        .where(
            Scan.user_id == current_user.id,
            Scan.scan_type == ScanType.PHISHING,
            Scan.phishing_verdict.is_not(None),
        )
        .order_by(desc(Scan.created_at))
        .limit(limit)
    )
    scans = list(result.scalars().all())

    items = [
        PhishingRecentItem(
            id=s.id,
            url=s.target_url,
            verdict=s.phishing_verdict,  # type: ignore[arg-type]
            score=float(s.safety_score),
            analyzed_at=s.created_at,
        )
        for s in scans
    ]

    return PhishingRecentResponse(items=items, total=len(items))


__all__ = ["router"]