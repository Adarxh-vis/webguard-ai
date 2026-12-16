"""
Technology Stack & Exposed API Surface Fingerprinting.

Detects:
    - Web frameworks, CMS, and CDNs from headers/HTML signatures
    - Outdated JavaScript libraries with known CVEs (e.g. jQuery < 3.5)
    - Exposed API documentation or diagnostic endpoints in comprehensive mode
"""

from __future__ import annotations

import re
from urllib.parse import urljoin

import httpx

from app.engines.vuln.base import Finding, FindingCategory, FindingSeverity
from app.engines.vuln.http_client import ProbeResponse

_JQUERY_RE = re.compile(r"jquery[-/.](\d+)\.(\d+)(?:\.(\d+))?(?:\.min)?\.js", re.IGNORECASE)
_BOOTSTRAP_RE = re.compile(r"bootstrap[-/.](\d+)\.(\d+)(?:\.(\d+))?", re.IGNORECASE)

_EXPOSED_API_ENDPOINTS: tuple[tuple[str, str, FindingSeverity], ...] = (
    ("/swagger", "Swagger API Docs", FindingSeverity.LOW),
    ("/swagger-ui.html", "Swagger UI", FindingSeverity.LOW),
    ("/openapi.json", "OpenAPI Specification", FindingSeverity.INFO),
    ("/graphql", "GraphQL Endpoint", FindingSeverity.INFO),
    ("/actuator/health", "Spring Boot Actuator Health", FindingSeverity.MEDIUM),
    ("/actuator/env", "Spring Boot Actuator Env", FindingSeverity.CRITICAL),
)


def audit_technology(response: ProbeResponse) -> list[Finding]:
    """Identify stack components and flag known outdated client-side libraries."""
    findings: list[Finding] = []
    headers = {k.lower(): v for k, v in response.headers.items()}
    html = response.body_snippet or ""
    detected: list[str] = []

    if "cf-ray" in headers or "cloudflare" in headers.get("server", "").lower():
        detected.append("Cloudflare CDN/WAF")
    if "x-vercel-id" in headers:
        detected.append("Vercel Edge")
    if "x-amz-cf-id" in headers:
        detected.append("AWS CloudFront")
    if "__next" in html or "_next/static" in html or "next.js" in headers.get("x-powered-by", "").lower():
        detected.append("Next.js")
    if "wp-content/" in html or "wp-includes/" in html:
        detected.append("WordPress CMS")
    if "csrfmiddlewaretoken" in html:
        detected.append("Django")
    if "laravel_session" in headers.get("set-cookie", "").lower():
        detected.append("Laravel")
    if "express" in headers.get("x-powered-by", "").lower():
        detected.append("Express.js")

    if detected:
        findings.append(
            Finding(
                title="Technology Stack Fingerprint",
                severity=FindingSeverity.INFO,
                category=FindingCategory.INFO_DISCLOSURE,
                cwe_id="CWE-200",
                affected_item=response.final_url,
                description=f"Identified technologies: {', '.join(dict.fromkeys(detected))}.",
                remediation="Review whether detected stack headers or signatures need obfuscation or version pinning.",
                raw_evidence=", ".join(dict.fromkeys(detected)),
            )
        )

    # Check outdated jQuery (< 3.5.0 vulnerable to CVE-2020-11022 / XSS)
    for match in _JQUERY_RE.finditer(html):
        major, minor = int(match.group(1)), int(match.group(2))
        if major < 3 or (major == 3 and minor < 5):
            version_str = f"{major}.{minor}.{match.group(3) or '0'}"
            findings.append(
                Finding(
                    title=f"Outdated jQuery Library Detected (v{version_str})",
                    severity=FindingSeverity.MEDIUM,
                    category=FindingCategory.INPUT_VALIDATION,
                    cwe_id="CWE-79",
                    affected_item=match.group(0),
                    description=(
                        f"jQuery v{version_str} is below 3.5.0 and is affected by known DOM XSS vulnerabilities "
                        "(CVE-2020-11022, CVE-2020-11023)."
                    ),
                    remediation="Upgrade jQuery to >= 3.7.1 and apply Subresource Integrity (SRI).",
                    raw_evidence=match.group(0),
                )
            )
            break

    # Check outdated Bootstrap (< 4.3.1)
    for match in _BOOTSTRAP_RE.finditer(html):
        major, minor = int(match.group(1)), int(match.group(2))
        if major <= 3:
            version_str = f"{major}.{minor}.{match.group(3) or '0'}"
            findings.append(
                Finding(
                    title=f"Legacy Bootstrap Framework Detected (v{version_str})",
                    severity=FindingSeverity.LOW,
                    category=FindingCategory.INPUT_VALIDATION,
                    cwe_id="CWE-79",
                    affected_item=match.group(0),
                    description=f"Bootstrap v{version_str} is End-of-Life and contains unpatched tooltip/popover XSS issues.",
                    remediation="Upgrade to Bootstrap 5.x or sanitize all dynamic tooltip HTML content.",
                    raw_evidence=match.group(0),
                )
            )
            break

    return findings


async def audit_api_exposure(
    client: httpx.AsyncClient,
    target_url: str,
) -> list[Finding]:
    """Probe common API documentation and Spring Actuator endpoints."""
    findings: list[Finding] = []

    for path, label, severity in _EXPOSED_API_ENDPOINTS:
        url = urljoin(target_url.rstrip("/") + "/", path.lstrip("/"))
        try:
            resp = await client.get(url, timeout=3.0)
            if resp.status_code == 200 and len(resp.text or "") > 10:
                body_lower = resp.text[:500].lower()
                # Avoid HTML catch-all SPAs returning index.html for unknown routes
                if path.endswith(".json") or "actuator" in path:
                    if "<html" in body_lower or "<!doctype" in body_lower:
                        continue
                findings.append(
                    Finding(
                        title=f"Exposed Endpoint: {label} ({path})",
                        severity=severity,
                        category=FindingCategory.INFO_DISCLOSURE,
                        cwe_id="CWE-200",
                        affected_item=url,
                        description=f"The endpoint '{path}' returned HTTP 200 and may expose internal API schemas or runtime telemetry.",
                        remediation="Restrict access to internal API docs and management endpoints using authentication or IP allowlists.",
                        raw_evidence=f"HTTP {resp.status_code} ({len(resp.content)} bytes)",
                    )
                )
        except Exception:
            continue

    return findings


__all__ = ["audit_technology", "audit_api_exposure"]
