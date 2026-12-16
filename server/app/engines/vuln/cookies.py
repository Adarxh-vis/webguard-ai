"""
Cookie flag audit.

Checks every Set-Cookie directive for missing `Secure`, `HttpOnly`, and
`SameSite` attributes. Also flags wildcard Domain attributes.
"""

from __future__ import annotations

from http.cookies import SimpleCookie

from app.engines.vuln.base import Finding, FindingCategory, FindingSeverity
from app.engines.vuln.http_client import ProbeResponse


# Parsing
def _parse_set_cookies(response: ProbeResponse) -> list[dict[str, str]]:
    """
    Return a list of cookie dicts. httpx exposes multiple Set-Cookie headers
    via `response.headers.get_list`, but our ProbeResponse uses a plain dict,
    so we split joined values on comma-comma boundaries defensively.
    """
    raw = response.headers.get("set-cookie")
    if not raw:
        return []

    # httpx joins multiple Set-Cookie with ", " — split heuristically
    chunks: list[str] = []
    buffer = ""
    for part in raw.split(","):
        # A new cookie starts when the segment has "=" before any attribute
        if "=" in part and " " not in part.strip().split("=", 1)[0]:
            if buffer:
                chunks.append(buffer.strip())
            buffer = part
        else:
            buffer += "," + part
    if buffer:
        chunks.append(buffer.strip())

    parsed: list[dict[str, str]] = []
    for chunk in chunks:
        cookie = SimpleCookie()
        try:
            cookie.load(chunk)
        except Exception:
            continue

        for name, morsel in cookie.items():
            info: dict[str, str] = {
                "name": name,
                "value_preview": (morsel.value[:8] + "…") if morsel.value else "",
                "secure": "secure" if morsel["secure"] else "",
                "httponly": "httponly" if morsel["httponly"] else "",
                "samesite": morsel["samesite"] or "",
                "domain": morsel["domain"] or "",
                "path": morsel["path"] or "",
                "raw": chunk,
            }
            parsed.append(info)

    return parsed


# Per-cookie checks
def _check_secure(cookie: dict[str, str], is_https: bool) -> Finding | None:
    if not is_https:
        return None
    if cookie["secure"]:
        return None

    return Finding(
        title=f"Cookie '{cookie['name']}' missing Secure flag",
        severity=FindingSeverity.HIGH,
        category=FindingCategory.INSECURE_COOKIE,
        cwe_id="CWE-614",
        affected_item=f"Cookie: {cookie['name']}",
        description=(
            f"The cookie '{cookie['name']}' is not marked Secure, so it can be "
            "transmitted over unencrypted HTTP and intercepted by an attacker."
        ),
        remediation=(
            f"Set the Secure flag on '{cookie['name']}':\n"
            f"Set-Cookie: {cookie['name']}=...; Secure; HttpOnly; SameSite=Lax"
        ),
        raw_evidence=cookie["raw"],
    )


def _check_httponly(cookie: dict[str, str]) -> Finding | None:
    if cookie["httponly"]:
        return None

    # Only flag likely-session cookies to avoid noise
    name_lower = cookie["name"].lower()
    looks_like_session = any(
        token in name_lower
        for token in ("session", "sess", "auth", "token", "jwt", "sid", "csrftoken")
    )

    severity = (
        FindingSeverity.HIGH if looks_like_session else FindingSeverity.MEDIUM
    )

    return Finding(
        title=f"Cookie '{cookie['name']}' missing HttpOnly flag",
        severity=severity,
        category=FindingCategory.INSECURE_COOKIE,
        cwe_id="CWE-1004",
        affected_item=f"Cookie: {cookie['name']}",
        description=(
            f"The cookie '{cookie['name']}' lacks HttpOnly, making it accessible "
            "to JavaScript and therefore stealable via XSS."
        ),
        remediation=(
            f"Add HttpOnly to '{cookie['name']}':\n"
            f"Set-Cookie: {cookie['name']}=...; Secure; HttpOnly; SameSite=Lax"
        ),
        raw_evidence=cookie["raw"],
    )


def _check_samesite(cookie: dict[str, str]) -> Finding | None:
    samesite = (cookie["samesite"] or "").lower()

    if samesite in ("strict", "lax"):
        return None

    if samesite == "none":
        if not cookie["secure"]:
            return Finding(
                title=f"Cookie '{cookie['name']}' uses SameSite=None without Secure",
                severity=FindingSeverity.HIGH,
                category=FindingCategory.INSECURE_COOKIE,
                cwe_id="CWE-1275",
                affected_item=f"Cookie: {cookie['name']}",
                description=(
                    "Browsers reject SameSite=None cookies unless they also carry "
                    "the Secure flag. This cookie may silently fail or be exposed."
                ),
                remediation=(
                    "Add Secure to SameSite=None cookies:\n"
                    f"Set-Cookie: {cookie['name']}=...; Secure; SameSite=None"
                ),
                raw_evidence=cookie["raw"],
            )
        return None

    # Missing SameSite entirely
    return Finding(
        title=f"Cookie '{cookie['name']}' missing SameSite attribute",
        severity=FindingSeverity.MEDIUM,
        category=FindingCategory.INSECURE_COOKIE,
        cwe_id="CWE-1275",
        affected_item=f"Cookie: {cookie['name']}",
        description=(
            f"The cookie '{cookie['name']}' does not set SameSite. Modern "
            "browsers default to Lax, but relying on that is fragile — set it "
            "explicitly for CSRF protection."
        ),
        remediation=(
            f"Add SameSite=Lax or SameSite=Strict to '{cookie['name']}':\n"
            f"Set-Cookie: {cookie['name']}=...; Secure; HttpOnly; SameSite=Lax"
        ),
        raw_evidence=cookie["raw"],
    )


def _check_wildcard_domain(cookie: dict[str, str]) -> Finding | None:
    domain = cookie["domain"].lstrip(".").lower()
    if not domain:
        return None

    # A Domain starting with a dot (or an explicit apex) is broad but common.
    # We only flag if it's extremely broad (e.g., `.com`, `.io`).
    parts = domain.split(".")
    if len(parts) <= 1:
        return Finding(
            title=f"Cookie '{cookie['name']}' has overly broad Domain",
            severity=FindingSeverity.MEDIUM,
            category=FindingCategory.INSECURE_COOKIE,
            cwe_id="CWE-1275",
            affected_item=f"Cookie: {cookie['name']}",
            description=(
                f"The cookie Domain is set to '{cookie['domain']}', which may "
                "expose it to unrelated subdomains."
            ),
            remediation=(
                "Set Domain to the exact hostname or omit it entirely."
            ),
            raw_evidence=cookie["raw"],
        )
    return None


# Public entrypoint
def audit_cookies(response: ProbeResponse) -> list[Finding]:
    """Run all cookie checks and return combined findings."""
    is_https = response.final_url.startswith("https://")
    cookies = _parse_set_cookies(response)
    findings: list[Finding] = []

    for cookie in cookies:
        for check in (
            _check_secure(cookie, is_https),
            _check_httponly(cookie),
            _check_samesite(cookie),
            _check_wildcard_domain(cookie),
        ):
            if check is not None:
                findings.append(check)

    return findings


__all__ = ["audit_cookies"]