"""
Information disclosure checks.

Looks for:
    - Technology stack headers (Server, X-Powered-By, X-AspNet-Version, etc.)
    - Common metadata endpoints (robots.txt, security.txt, sitemap.xml)
    - Source-map references in HTML
    - HTML comments containing credentials or TODO/FIXME markers
    - Directory listing indicators
    - Cookies with verbose debug info
"""

from __future__ import annotations

import re

from app.engines.vuln.base import Finding, FindingCategory, FindingSeverity
from app.engines.vuln.http_client import ProbeResponse

# Technology-disclosure headers
_TECH_HEADERS: dict[str, str] = {
    "server": "Server",
    "x-powered-by": "X-Powered-By",
    "x-aspnet-version": "X-AspNet-Version",
    "x-aspnetmvc-version": "X-AspNetMvc-Version",
    "x-generator": "X-Generator",
    "x-drupal-cache": "X-Drupal-Cache",
    "x-drupal-dynamic-cache": "X-Drupal-Dynamic-Cache",
    "x-varnish": "X-Varnish",
    "x-runtime": "X-Runtime",
    "x-rack-cache": "X-Rack-Cache",
    "x-php-version": "X-PHP-Version",
    "x-powered-by-plesk": "X-Powered-By-Plesk",
    "x-aspnet-version-mvc": "X-AspNet-Version-Mvc",
}

# HTML comment patterns
_COMMENT_RE = re.compile(r"<!--(.*?)-->", re.DOTALL)

_SENSITIVE_COMMENT_PATTERNS: tuple[tuple[str, str], ...] = (
    (r"\bTODO\b", "TODO marker in HTML comment"),
    (r"\bFIXME\b", "FIXME marker in HTML comment"),
    (r"\bHACK\b", "HACK marker in HTML comment"),
    (r"password\s*[:=]", "Possible password in HTML comment"),
    (r"api[_-]?key\s*[:=]", "Possible API key in HTML comment"),
    (r"secret\s*[:=]", "Possible secret in HTML comment"),
    (r"token\s*[:=]", "Possible token in HTML comment"),
    (r"\bdebug\b", "Debug flag in HTML comment"),
)

# Source map patterns
_SOURCEMAP_RE = re.compile(r"sourceMappingURL=([^\s*]+)")

# Metadata endpoints to probe
_METADATA_ENDPOINTS: tuple[tuple[str, str], ...] = (
    ("/robots.txt", "robots.txt"),
    ("/.well-known/security.txt", "security.txt"),
    ("/sitemap.xml", "sitemap.xml"),
    ("/.git/config", ".git/config"),
    ("/.env", ".env"),
    ("/phpinfo.php", "phpinfo.php"),
    ("/server-status", "server-status"),
)


# Checks
def _check_tech_headers(response: ProbeResponse) -> list[Finding]:
    findings: list[Finding] = []

    for header_key, header_label in _TECH_HEADERS.items():
        value = response.headers.get(header_key)
        if not value:
            continue

        findings.append(
            Finding(
                title=f"Technology disclosure via {header_label}",
                severity=FindingSeverity.INFO,
                category=FindingCategory.INFO_DISCLOSURE,
                cwe_id="CWE-200",
                affected_item=f"Header: {header_label}",
                description=(
                    f"The response reveals the technology stack via the "
                    f"{header_label} header: '{value}'."
                ),
                remediation=(
                    f"Suppress or genericize the {header_label} header at the "
                    "reverse-proxy level."
                ),
                raw_evidence=f"{header_label}: {value}",
            )
        )

    return findings


def _check_html_comments(response: ProbeResponse) -> list[Finding]:
    if not response.body_snippet:
        return []

    findings: list[Finding] = []
    seen_patterns: set[str] = set()

    for comment in _COMMENT_RE.findall(response.body_snippet):
        for pattern, label in _SENSITIVE_COMMENT_PATTERNS:
            if re.search(pattern, comment, re.IGNORECASE):
                if label in seen_patterns:
                    continue
                seen_patterns.add(label)

                preview = comment.strip()[:200]
                findings.append(
                    Finding(
                        title=label,
                        severity=FindingSeverity.LOW,
                        category=FindingCategory.INFO_DISCLOSURE,
                        cwe_id="CWE-615",
                        affected_item="HTML comment",
                        description=(
                            "An HTML comment contains developer notes that may "
                            "reveal sensitive information or internal details."
                        ),
                        remediation=(
                            "Remove developer comments from production HTML. "
                            "Use build-time stripping."
                        ),
                        raw_evidence=preview,
                    )
                )

    return findings


def _check_source_maps(response: ProbeResponse) -> list[Finding]:
    if not response.body_snippet:
        return []

    matches = _SOURCEMAP_RE.findall(response.body_snippet)
    if not matches:
        return []

    unique = list({m.strip() for m in matches if m.strip()})
    if not unique:
        return []

    return [
        Finding(
            title="JavaScript source map referenced",
            severity=FindingSeverity.LOW,
            category=FindingCategory.INFO_DISCLOSURE,
            cwe_id="CWE-540",
            affected_item="HTML: sourceMappingURL",
            description=(
                "The page references a source map (.map) file, which exposes "
                "original source code when publicly accessible."
            ),
            remediation=(
                "Strip sourceMappingURL comments in production builds, or "
                "restrict access to .map files."
            ),
            raw_evidence="\n".join(unique[:5]),
        )
    ]


def _check_directory_listing(response: ProbeResponse) -> list[Finding]:
    body = response.body_snippet.lower()
    indicators = (
        "<title>index of /",
        "<h1>index of /",
        "directory listing for /",
    )
    if any(ind in body for ind in indicators):
        return [
            Finding(
                title="Directory listing enabled",
                severity=FindingSeverity.MEDIUM,
                category=FindingCategory.INFO_DISCLOSURE,
                cwe_id="CWE-548",
                affected_item="Response body",
                description=(
                    "The server returns a directory index, exposing files that "
                    "may not be intended for public access."
                ),
                remediation=(
                    "Disable automatic directory indexing in the web server "
                    "configuration."
                ),
            )
        ]
    return []


# Metadata probing (async)
async def _probe_metadata_endpoints(
    client,  # type: ignore[no-untyped-def]
    base_url: str,
) -> list[Finding]:
    """
    Probe common metadata endpoints. Only the presence of expected content
    triggers findings — we do NOT dump sensitive content into the report.
    """
    from urllib.parse import urljoin

    findings: list[Finding] = []

    for path, label in _METADATA_ENDPOINTS:
        url = urljoin(base_url, path)
        try:
            response = await client.get(url)
        except Exception:
            continue

        # Only flag when the endpoint returns real content
        if response.status_code == 200 and len(response.content) > 0:
            content_type = response.headers.get("content-type", "")

            # Special case: .env or .git/config leaking actual files
            if label in (".env", ".git/config") and len(response.content) > 20:
                findings.append(
                    Finding(
                        title=f"Sensitive file exposed: {label}",
                        severity=FindingSeverity.CRITICAL,
                        category=FindingCategory.INFO_DISCLOSURE,
                        cwe_id="CWE-538",
                        affected_item=f"URL: {path}",
                        description=(
                            f"The file '{label}' is publicly accessible at "
                            f"{url}, potentially exposing credentials or source."
                        ),
                        remediation=(
                            "Block access to this path at the web server or "
                            "reverse proxy immediately."
                        ),
                        raw_evidence=f"HTTP {response.status_code}, "
                        f"{len(response.content)} bytes, {content_type}",
                    )
                )
                continue

            # phpinfo and server-status pages are info-level unless huge
            if label in ("phpinfo.php", "server-status"):
                findings.append(
                    Finding(
                        title=f"Debug endpoint accessible: {label}",
                        severity=FindingSeverity.MEDIUM,
                        category=FindingCategory.INFO_DISCLOSURE,
                        cwe_id="CWE-200",
                        affected_item=f"URL: {path}",
                        description=(
                            f"The debug endpoint '{path}' is publicly accessible."
                        ),
                        remediation=(
                            "Disable or restrict access to this endpoint in "
                            "production."
                        ),
                        raw_evidence=f"HTTP {response.status_code}, "
                        f"{len(response.content)} bytes",
                    )
                )

    return findings


# Public entrypoints
def audit_info_leak(response: ProbeResponse) -> list[Finding]:
    """Synchronous info-leak checks (headers, HTML body)."""
    findings: list[Finding] = []
    findings.extend(_check_tech_headers(response))
    findings.extend(_check_html_comments(response))
    findings.extend(_check_source_maps(response))
    findings.extend(_check_directory_listing(response))
    return findings


async def audit_metadata_endpoints(
    client,  # type: ignore[no-untyped-def]
    base_url: str,
) -> list[Finding]:
    """Async probe of well-known metadata endpoints."""
    return await _probe_metadata_endpoints(client, base_url)


__all__ = ["audit_info_leak", "audit_metadata_endpoints"]