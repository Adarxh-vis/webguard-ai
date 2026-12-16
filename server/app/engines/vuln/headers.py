"""
Security header audit.

Checks for missing or misconfigured HTTP response headers that protect
against common web attacks (XSS, clickjacking, MITM, MIME sniffing, etc.).
"""

from __future__ import annotations

import re

from app.engines.vuln.base import Finding, FindingCategory, FindingSeverity
from app.engines.vuln.http_client import ProbeResponse


# Individual checks
def _check_hsts(r: ProbeResponse) -> list[Finding]:
    """Strict-Transport-Security — forces HTTPS on subsequent visits."""
    if not r.final_url.startswith("https://"):
        return []

    value = r.headers.get("strict-transport-security")
    if value is None:
        return [
            Finding(
                title="Missing Strict-Transport-Security header",
                severity=FindingSeverity.HIGH,
                category=FindingCategory.MISSING_SECURITY_HEADER,
                cwe_id="CWE-319",
                affected_item="Header: Strict-Transport-Security",
                description=(
                    "The HSTS header is not set. Without it, browsers may connect "
                    "over insecure HTTP on subsequent visits, enabling MITM attacks."
                ),
                remediation=(
                    "Add the following header to every HTTPS response:\n"
                    "Strict-Transport-Security: max-age=31536000; includeSubDomains; preload"
                ),
            )
        ]

    findings: list[Finding] = []
    lower = value.lower()

    max_age_match = re.search(r"max-age=(\d+)", lower)
    max_age = int(max_age_match.group(1)) if max_age_match else 0

    if max_age < 15_552_000:  # 180 days
        findings.append(
            Finding(
                title="Strict-Transport-Security max-age is too short",
                severity=FindingSeverity.LOW,
                category=FindingCategory.WEAK_SECURITY_HEADER,
                cwe_id="CWE-319",
                affected_item="Header: Strict-Transport-Security",
                description=(
                    f"HSTS max-age is set to {max_age}s, below the recommended "
                    "minimum of 15,552,000s (180 days)."
                ),
                remediation=(
                    "Increase max-age to at least 31536000 (1 year):\n"
                    "Strict-Transport-Security: max-age=31536000; includeSubDomains"
                ),
                raw_evidence=f"Strict-Transport-Security: {value}",
            )
        )

    if "includesubdomains" not in lower:
        findings.append(
            Finding(
                title="HSTS does not include subdomains",
                severity=FindingSeverity.LOW,
                category=FindingCategory.WEAK_SECURITY_HEADER,
                cwe_id="CWE-319",
                affected_item="Header: Strict-Transport-Security",
                description=(
                    "The HSTS directive is missing `includeSubDomains`, leaving "
                    "subdomains vulnerable to protocol downgrade attacks."
                ),
                remediation=(
                    "Add includeSubDomains:\n"
                    "Strict-Transport-Security: max-age=31536000; includeSubDomains"
                ),
                raw_evidence=f"Strict-Transport-Security: {value}",
            )
        )

    return findings


def _check_csp(r: ProbeResponse) -> list[Finding]:
    """Content-Security-Policy — mitigates XSS and data injection."""
    value = r.headers.get("content-security-policy")

    if value is None:
        return [
            Finding(
                title="Missing Content-Security-Policy header",
                severity=FindingSeverity.HIGH,
                category=FindingCategory.MISSING_SECURITY_HEADER,
                cwe_id="CWE-1021",
                affected_item="Header: Content-Security-Policy",
                description=(
                    "No CSP is set. Without CSP, the site has no defense-in-depth "
                    "against XSS and data injection attacks."
                ),
                remediation=(
                    "Add a restrictive CSP, e.g.:\n"
                    "Content-Security-Policy: default-src 'self'; "
                    "script-src 'self'; object-src 'none'; base-uri 'self'"
                ),
            )
        ]

    findings: list[Finding] = []
    lower = value.lower()

    if "'unsafe-inline'" in lower:
        findings.append(
            Finding(
                title="CSP allows 'unsafe-inline'",
                severity=FindingSeverity.MEDIUM,
                category=FindingCategory.WEAK_SECURITY_HEADER,
                cwe_id="CWE-1021",
                affected_item="Header: Content-Security-Policy",
                description=(
                    "The CSP includes `'unsafe-inline'`, which nullifies most of "
                    "the XSS protection the policy should provide."
                ),
                remediation=(
                    "Remove 'unsafe-inline' and use nonces or hashes for inline scripts:\n"
                    "script-src 'self' 'nonce-<random>'"
                ),
                raw_evidence=f"Content-Security-Policy: {value}",
            )
        )

    if "'unsafe-eval'" in lower:
        findings.append(
            Finding(
                title="CSP allows 'unsafe-eval'",
                severity=FindingSeverity.MEDIUM,
                category=FindingCategory.WEAK_SECURITY_HEADER,
                cwe_id="CWE-1021",
                affected_item="Header: Content-Security-Policy",
                description=(
                    "The CSP includes `'unsafe-eval'`, enabling dynamic code "
                    "execution and increasing XSS impact."
                ),
                remediation="Remove 'unsafe-eval' from script-src.",
                raw_evidence=f"Content-Security-Policy: {value}",
            )
        )

    return findings


def _check_x_frame_options(r: ProbeResponse) -> list[Finding]:
    """X-Frame-Options — prevents clickjacking."""
    value = r.headers.get("x-frame-options")
    csp = (r.headers.get("content-security-policy") or "").lower()

    # CSP frame-ancestors supersedes X-Frame-Options
    if "frame-ancestors" in csp:
        return []

    if value is None:
        return [
            Finding(
                title="Missing X-Frame-Options header",
                severity=FindingSeverity.MEDIUM,
                category=FindingCategory.MISSING_SECURITY_HEADER,
                cwe_id="CWE-1021",
                affected_item="Header: X-Frame-Options",
                description=(
                    "The site can be embedded in an iframe, enabling clickjacking "
                    "attacks against authenticated users."
                ),
                remediation=(
                    "Add one of the following headers:\n"
                    "X-Frame-Options: DENY\n"
                    "X-Frame-Options: SAMEORIGIN\n"
                    "Or use CSP frame-ancestors 'self'."
                ),
            )
        ]

    if value.lower() not in ("deny", "sameorigin"):
        return [
            Finding(
                title="Weak X-Frame-Options value",
                severity=FindingSeverity.LOW,
                category=FindingCategory.WEAK_SECURITY_HEADER,
                cwe_id="CWE-1021",
                affected_item="Header: X-Frame-Options",
                description=(
                    f"X-Frame-Options is set to '{value}', which does not fully "
                    "prevent clickjacking."
                ),
                remediation="Set X-Frame-Options to DENY or SAMEORIGIN.",
                raw_evidence=f"X-Frame-Options: {value}",
            )
        ]

    return []


def _check_x_content_type_options(r: ProbeResponse) -> list[Finding]:
    """X-Content-Type-Options — prevents MIME sniffing."""
    value = r.headers.get("x-content-type-options")

    if value is None or value.lower() != "nosniff":
        return [
            Finding(
                title="Missing or misconfigured X-Content-Type-Options header",
                severity=FindingSeverity.LOW,
                category=FindingCategory.MISSING_SECURITY_HEADER,
                cwe_id="CWE-693",
                affected_item="Header: X-Content-Type-Options",
                description=(
                    "Without `nosniff`, browsers may interpret files as a different "
                    "MIME type, enabling content-sniffing attacks."
                ),
                remediation="Add: X-Content-Type-Options: nosniff",
                raw_evidence=f"X-Content-Type-Options: {value}" if value else None,
            )
        ]

    return []


def _check_referrer_policy(r: ProbeResponse) -> list[Finding]:
    """Referrer-Policy — limits referrer leakage."""
    value = r.headers.get("referrer-policy")

    if value is None:
        return [
            Finding(
                title="Missing Referrer-Policy header",
                severity=FindingSeverity.LOW,
                category=FindingCategory.MISSING_SECURITY_HEADER,
                cwe_id="CWE-200",
                affected_item="Header: Referrer-Policy",
                description=(
                    "Without a Referrer-Policy, sensitive URLs may leak to third "
                    "parties via the Referer header."
                ),
                remediation=(
                    "Add: Referrer-Policy: strict-origin-when-cross-origin"
                ),
            )
        ]

    safe_policies = {
        "no-referrer",
        "no-referrer-when-downgrade",
        "origin",
        "origin-when-cross-origin",
        "same-origin",
        "strict-origin",
        "strict-origin-when-cross-origin",
    }
    if value.lower() not in safe_policies:
        return [
            Finding(
                title="Permissive Referrer-Policy value",
                severity=FindingSeverity.INFO,
                category=FindingCategory.WEAK_SECURITY_HEADER,
                cwe_id="CWE-200",
                affected_item="Header: Referrer-Policy",
                description=(
                    f"Referrer-Policy is set to '{value}', which may leak referrer "
                    "information."
                ),
                remediation=(
                    "Use 'strict-origin-when-cross-origin' or stricter."
                ),
                raw_evidence=f"Referrer-Policy: {value}",
            )
        ]

    return []


def _check_permissions_policy(r: ProbeResponse) -> list[Finding]:
    """Permissions-Policy — restricts browser APIs (info-level only)."""
    value = r.headers.get("permissions-policy") or r.headers.get(
        "feature-policy"
    )

    if value is None:
        return [
            Finding(
                title="Missing Permissions-Policy header",
                severity=FindingSeverity.INFO,
                category=FindingCategory.MISSING_SECURITY_HEADER,
                cwe_id="CWE-693",
                affected_item="Header: Permissions-Policy",
                description=(
                    "The Permissions-Policy header is not set. Restricting browser "
                    "features reduces the attack surface."
                ),
                remediation=(
                    "Add: Permissions-Policy: camera=(), microphone=(), geolocation=()"
                ),
            )
        ]

    return []


def _check_cors(r: ProbeResponse) -> list[Finding]:
    """CORS misconfiguration checks."""
    findings: list[Finding] = []
    allow_origin = r.headers.get("access-control-allow-origin")
    allow_cred = r.headers.get("access-control-allow-credentials", "").lower() == "true"

    if allow_origin is not None:
        if allow_origin == "*" and allow_cred:
            findings.append(
                Finding(
                    title="Critical CORS: Wildcard origin with credentials enabled",
                    severity=FindingSeverity.CRITICAL,
                    category=FindingCategory.CORS_MISCONFIGURATION,
                    cwe_id="CWE-942",
                    affected_item="Header: Access-Control-Allow-Origin",
                    description=(
                        "The server sets `Access-Control-Allow-Origin: *` while allowing credentials "
                        "(`Access-Control-Allow-Credentials: true`). This allows any malicious website to read "
                        "authenticated response data via cross-origin requests."
                    ),
                    remediation=(
                        "Never combine wildcard origin with credentials. Specify an explicit whitelist of trusted origins:\n"
                        "Access-Control-Allow-Origin: https://trusted.app.com\n"
                        "Access-Control-Allow-Credentials: true"
                    ),
                    raw_evidence=f"Access-Control-Allow-Origin: {allow_origin}, Access-Control-Allow-Credentials: true",
                )
            )
        elif allow_origin == "null":
            findings.append(
                Finding(
                    title="Insecure CORS: Null origin allowed",
                    severity=FindingSeverity.HIGH,
                    category=FindingCategory.CORS_MISCONFIGURATION,
                    cwe_id="CWE-942",
                    affected_item="Header: Access-Control-Allow-Origin",
                    description=(
                        "The server allows `Origin: null`. Sandboxed iframes, local HTML files, and data: URIs "
                        "send a null origin, allowing attackers to bypass same-origin restrictions."
                    ),
                    remediation="Remove `null` from allowed CORS origins. Whitelist only explicit HTTPS domains.",
                    raw_evidence=f"Access-Control-Allow-Origin: {allow_origin}",
                )
            )

    return findings


def _check_cross_origin_isolation(r: ProbeResponse) -> list[Finding]:
    """Cross-Origin isolation headers (COOP) for defense-in-depth."""
    findings: list[Finding] = []
    coop = r.headers.get("cross-origin-opener-policy")
    if coop is None:
        findings.append(
            Finding(
                title="Missing Cross-Origin-Opener-Policy (COOP)",
                severity=FindingSeverity.INFO,
                category=FindingCategory.MISSING_SECURITY_HEADER,
                cwe_id="CWE-693",
                affected_item="Header: Cross-Origin-Opener-Policy",
                description=(
                    "The COOP header isolates the browsing context from other origins, preventing cross-window "
                    "attacks (e.g. Spectre side-channel attacks and window.opener tampering)."
                ),
                remediation="Add: Cross-Origin-Opener-Policy: same-origin",
            )
        )
    return findings


# Public entrypoint
def audit_headers(response: ProbeResponse) -> list[Finding]:
    """Run all header checks and return combined findings."""
    findings: list[Finding] = []
    findings.extend(_check_hsts(response))
    findings.extend(_check_csp(response))
    findings.extend(_check_x_frame_options(response))
    findings.extend(_check_x_content_type_options(response))
    findings.extend(_check_referrer_policy(response))
    findings.extend(_check_permissions_policy(response))
    findings.extend(_check_cors(response))
    findings.extend(_check_cross_origin_isolation(response))
    return findings


__all__ = ["audit_headers"]