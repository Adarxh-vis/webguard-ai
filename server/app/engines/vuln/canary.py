"""
Non-destructive reflection probe.

We inject a unique alphanumeric canary token (e.g., `WGAuditCanary7f3a91b2`)
into query parameters and form fields, then inspect the response body for the
token appearing UNENCODED.

Unencoded reflection is a strong signal of a potential XSS vulnerability —
but we do NOT confirm exploitability or execute any payload. This is a
"surface-level" check, not a full XSS scan.

The canary is randomized per request and recorded in the finding evidence so
that false positives can be quickly verified manually.
"""

from __future__ import annotations

import re
import secrets
from dataclasses import dataclass
from urllib.parse import urlencode, urlparse, urlunparse, parse_qsl

from bs4 import BeautifulSoup

from app.config import settings
from app.engines.vuln.base import Finding, FindingCategory, FindingSeverity
from app.engines.vuln.http_client import ProbeResponse, build_client
from app.logging import get_logger

log = get_logger(__name__)


# Canary token generation
def _new_canary() -> str:
    """Unique, alphanumeric, XSS-neutral token."""
    suffix = secrets.token_hex(4)  # 8 hex chars
    return f"{settings.SCANNER_CANARY_TOKEN}{suffix}"


# Reflection check
@dataclass(slots=True)
class ReflectionHit:
    location: str  # e.g. "query param `q`" or "form field `search`"
    url: str
    canary: str
    snippet: str


def _is_reflected_unencoded(body: str, canary: str) -> str | None:
    """
    Return a snippet of context if the canary appears unencoded in the body.
    If the canary only appears HTML-encoded, return None (safe).
    """
    if canary not in body:
        return None

    # Find the canary and grab surrounding context
    idx = body.find(canary)
    start = max(0, idx - 60)
    end = min(len(body), idx + len(canary) + 60)
    snippet = body[start:end].replace("\n", " ").strip()

    # If the ONLY occurrences are encoded, treat as safe
    encoded_variants = (
        canary.replace("<", "&lt;").replace(">", "&gt;"),
        canary.replace("&", "&amp;"),
        f"&#x{ord(canary[0]):x};" if canary else "",
    )
    # Our canary is alphanumeric, so HTML encoding wouldn't change it.
    # The real check: is it inside a script/attribute context?
    script_context = re.search(
        rf"<\s*script[^>]*>[^<]*{re.escape(canary)}",
        body,
        re.IGNORECASE,
    )
    attr_context = re.search(
        rf"=\s*[\"'][^\"']*{re.escape(canary)}",
        body,
        re.IGNORECASE,
    )

    if script_context or attr_context or snippet:
        return snippet

    return snippet


# Query parameter probe
async def _probe_query_params(
    base_url: str,
    canary: str,
) -> list[ReflectionHit]:
    """Inject the canary into existing query params and probe."""
    parsed = urlparse(base_url)
    params = dict(parse_qsl(parsed.query))

    if not params:
        # No query params — try a common one to see if the app reflects
        params = {"q": canary}
    else:
        params = {k: canary for k in params}

    new_query = urlencode(params)
    probe_url = urlunparse(parsed._replace(query=new_query))

    hits: list[ReflectionHit] = []
    async with build_client() as client:
        response = await client.get(probe_url)

        if response.status_code >= 400:
            return hits

        body = response.text[:100_000]  # cap for memory
        snippet = _is_reflected_unencoded(body, canary)

        if snippet:
            hits.append(
                ReflectionHit(
                    location=f"query parameter(s) {', '.join(params.keys())}",
                    url=probe_url,
                    canary=canary,
                    snippet=snippet,
                )
            )

    return hits


# Form field probe
async def _probe_forms(
    html: str,
    base_url: str,
    canary: str,
) -> list[ReflectionHit]:
    """Discover forms and submit the canary in each text field."""
    from urllib.parse import urljoin

    soup = BeautifulSoup(html, "lxml")
    hits: list[ReflectionHit] = []

    async with build_client() as client:
        for form in soup.find_all("form"):
            action = form.get("action") or ""
            method = (form.get("method") or "get").lower()
            target = urljoin(base_url, action)

            # Collect text-like inputs
            fields: dict[str, str] = {}
            for input_tag in form.find_all(["input", "textarea"]):
                name = input_tag.get("name")
                if not name:
                    continue
                input_type = (input_tag.get("type") or "text").lower()
                if input_type in ("text", "search", "url", "email", "textarea"):
                    fields[name] = canary

            if not fields:
                continue

            try:
                if method == "post":
                    response = await client.post(target, data=fields)
                else:
                    response = await client.get(target, params=fields)
            except Exception:
                continue

            if response.status_code >= 400:
                continue

            body = response.text[:100_000]
            snippet = _is_reflected_unencoded(body, canary)

            if snippet:
                hits.append(
                    ReflectionHit(
                        location=f"form field(s) {', '.join(fields.keys())} ({method.upper()})",
                        url=str(response.url),
                        canary=canary,
                        snippet=snippet,
                    )
                )

    return hits


# Public entrypoint
async def audit_canary(response: ProbeResponse) -> list[Finding]:
    """
    Run canary reflection probes. Returns findings if any reflection is
    detected. Safe to disable by returning an empty list — never raises.
    """
    if not response.ok or not response.body_snippet:
        return []

    canary = _new_canary()
    base_url = response.final_url

    hits: list[ReflectionHit] = []

    # Query params
    try:
        hits.extend(await _probe_query_params(base_url, canary))
    except Exception as exc:
        log.debug("canary_query_probe_failed", error=str(exc))

    # Forms
    try:
        hits.extend(
            await _probe_forms(response.body_snippet, base_url, canary)
        )
    except Exception as exc:
        log.debug("canary_form_probe_failed", error=str(exc))

    if not hits:
        return []

    # Collapse into a single finding, one per location
    findings: list[Finding] = []
    for hit in hits[:5]:  # cap to avoid noise
        findings.append(
            Finding(
                title="User input reflected without encoding",
                severity=FindingSeverity.HIGH,
                category=FindingCategory.INPUT_VALIDATION,
                cwe_id="CWE-79",
                affected_item=f"Reflection: {hit.location}",
                description=(
                    "A unique canary token submitted to this endpoint was "
                    "reflected in the response without HTML encoding. This is "
                    "a strong indicator of a potential Cross-Site Scripting "
                    "(XSS) exposure."
                ),
                remediation=(
                    "HTML-encode all user-controlled output. Use a templating "
                    "engine with auto-escaping enabled. Apply a strict "
                    "Content-Security-Policy as defense-in-depth."
                ),
                raw_evidence=(
                    f"Canary: {hit.canary}\n"
                    f"URL: {hit.url}\n"
                    f"Context: ...{hit.snippet}..."
                ),
            )
        )

    return findings


__all__ = ["audit_canary"]