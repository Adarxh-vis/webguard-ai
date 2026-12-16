"""
DNS, Email Authentication, and HTML Asset Security checks.

Inspects:
    - SPF record (email spoofing protection)
    - DMARC policy (domain-based message authentication)
    - CAA record (authorized SSL/TLS certificate authorities)
    - Mixed content (http:// assets loaded over https://)
    - Subresource Integrity (SRI) on third-party <script> tags
    - Insecure HTML <form> action targets
"""

from __future__ import annotations

import asyncio
import ipaddress
import re
from urllib.parse import urlparse

import dns.resolver

from app.engines.vuln.base import Finding, FindingCategory, FindingSeverity
from app.engines.vuln.http_client import ProbeResponse

_SCRIPT_SRC_RE = re.compile(
    r"""<script\b[^>]*\bsrc\s*=\s*["']([^"']+)["'][^>]*>""",
    re.IGNORECASE,
)
_INTEGRITY_RE = re.compile(r"""\bintegrity\s*=\s*["']sha(?:256|384|512)-""", re.IGNORECASE)
_MIXED_ASSET_RE = re.compile(
    r"""<(?:script|link|iframe|img|form)\b[^>]*(?:src|href|action)\s*=\s*["'](http://[^"']+)["']""",
    re.IGNORECASE,
)
_FORM_HTTP_RE = re.compile(
    r"""<form\b[^>]*\baction\s*=\s*["'](http://[^"']+)["']""",
    re.IGNORECASE,
)


def _is_ip_or_local(host: str) -> bool:
    if not host or host in ("localhost", "127.0.0.1", "::1"):
        return True
    try:
        ipaddress.ip_address(host)
        return True
    except ValueError:
        return False


def _base_domain(hostname: str) -> str:
    parts = [p for p in hostname.lower().split(".") if p]
    if len(parts) <= 2:
        return hostname.lower()
    return ".".join(parts[-2:])


def _query_dns_sync(domain: str) -> dict[str, list[str]]:
    resolver = dns.resolver.Resolver()
    resolver.timeout = 2.0
    resolver.lifetime = 3.0

    results: dict[str, list[str]] = {"txt": [], "dmarc": [], "caa": []}

    try:
        answers = resolver.resolve(domain, "TXT")
        results["txt"] = [b"".join(r.strings).decode("utf-8", errors="ignore") for r in answers]
    except Exception:
        pass

    try:
        answers = resolver.resolve(f"_dmarc.{domain}", "TXT")
        results["dmarc"] = [b"".join(r.strings).decode("utf-8", errors="ignore") for r in answers]
    except Exception:
        pass

    try:
        answers = resolver.resolve(domain, "CAA")
        results["caa"] = [str(r) for r in answers]
    except Exception:
        pass

    return results


async def audit_dns(target_url: str) -> list[Finding]:
    """Perform non-intrusive DNS email & certificate authority security checks."""
    parsed = urlparse(target_url)
    host = (parsed.hostname or "").lower()
    if _is_ip_or_local(host):
        return []

    domain = _base_domain(host)
    findings: list[Finding] = []

    try:
        records = await asyncio.wait_for(
            asyncio.to_thread(_query_dns_sync, domain),
            timeout=4.5,
        )
    except Exception:
        return []

    txt_records = records.get("txt", [])
    dmarc_records = records.get("dmarc", [])
    caa_records = records.get("caa", [])

    # 1. SPF check
    spf = next((r for r in txt_records if r.lower().startswith("v=spf1")), None)
    if spf is None:
        findings.append(
            Finding(
                title="Missing SPF DNS Record (Email Spoofing Risk)",
                severity=FindingSeverity.MEDIUM,
                category=FindingCategory.MISCELLANEOUS,
                cwe_id="CWE-290",
                affected_item=f"TXT {domain}",
                description=(
                    f"No Sender Policy Framework (SPF) record was found for '{domain}'. "
                    "Without SPF, attackers can more easily forge emails appearing to originate from your domain."
                ),
                remediation=(
                    f"Publish a TXT DNS record on '{domain}' such as: "
                    '"v=spf1 include:_spf.yourprovider.com -all"'
                ),
            )
        )
    elif "+all" in spf.lower():
        findings.append(
            Finding(
                title="Overly Permissive SPF Record (+all)",
                severity=FindingSeverity.HIGH,
                category=FindingCategory.MISCELLANEOUS,
                cwe_id="CWE-290",
                affected_item=f"TXT {domain}",
                description="The SPF record ends with '+all', authorizing any IP on the internet to send email as your domain.",
                remediation="Replace '+all' with '-all' (hard fail) or '~all' (soft fail).",
                raw_evidence=spf[:250],
            )
        )

    # 2. DMARC check
    dmarc = next((r for r in dmarc_records if r.lower().startswith("v=dmarc1")), None)
    if dmarc is None:
        findings.append(
            Finding(
                title="Missing DMARC Policy Record",
                severity=FindingSeverity.MEDIUM,
                category=FindingCategory.MISCELLANEOUS,
                cwe_id="CWE-290",
                affected_item=f"TXT _dmarc.{domain}",
                description=(
                    f"No DMARC policy record was found at '_dmarc.{domain}'. "
                    "DMARC prevents unauthorized domain spoofing and phishing campaigns abusing your brand."
                ),
                remediation=(
                    f"Add a TXT record at '_dmarc.{domain}': "
                    '"v=DMARC1; p=quarantine; rua=mailto:dmarc@' + domain + '"'
                ),
            )
        )
    elif "p=none" in dmarc.lower().replace(" ", ""):
        findings.append(
            Finding(
                title="DMARC Policy in Monitor-Only Mode (p=none)",
                severity=FindingSeverity.LOW,
                category=FindingCategory.MISCELLANEOUS,
                cwe_id="CWE-290",
                affected_item=f"TXT _dmarc.{domain}",
                description="DMARC is configured with 'p=none', which only monitors spoofing without quarantining or rejecting forged mail.",
                remediation="After verifying legitimate mailers in DMARC reports, upgrade policy to 'p=quarantine' or 'p=reject'.",
                raw_evidence=dmarc[:250],
            )
        )

    # 3. CAA check
    if not caa_records:
        findings.append(
            Finding(
                title="Missing DNS CAA Record",
                severity=FindingSeverity.LOW,
                category=FindingCategory.SSL_TLS_ISSUE,
                cwe_id="CWE-295",
                affected_item=f"CAA {domain}",
                description=(
                    f"No Certification Authority Authorization (CAA) record was found for '{domain}'. "
                    "Any publicly trusted CA can issue TLS certificates for this domain."
                ),
                remediation=f'Publish a CAA DNS record restricting issuance, e.g.: 0 issue "letsencrypt.org"',
            )
        )

    return findings


def audit_html_security(response: ProbeResponse) -> list[Finding]:
    """Check HTML content for mixed content, insecure form actions, and missing SRI."""
    html = response.body_snippet or ""
    if not html:
        return []

    findings: list[Finding] = []
    parsed_page = urlparse(response.final_url)
    page_host = (parsed_page.hostname or "").lower()
    is_https_page = parsed_page.scheme.lower() == "https"

    # 1. Insecure form actions
    insecure_forms = _FORM_HTTP_RE.findall(html)
    if insecure_forms:
        findings.append(
            Finding(
                title="HTML Form Submits Over Unencrypted HTTP",
                severity=FindingSeverity.HIGH,
                category=FindingCategory.SSL_TLS_ISSUE,
                cwe_id="CWE-319",
                affected_item=insecure_forms[0][:180],
                description="One or more <form> elements submit user data over plaintext HTTP, exposing form payloads to interception.",
                remediation="Update all <form action='...'> targets to HTTPS.",
                raw_evidence=", ".join(insecure_forms[:3]),
            )
        )

    # 2. Mixed content on HTTPS pages
    if is_https_page:
        mixed = _MIXED_ASSET_RE.findall(html)
        if mixed:
            findings.append(
                Finding(
                    title="Mixed Content Resources on HTTPS Page",
                    severity=FindingSeverity.MEDIUM,
                    category=FindingCategory.SSL_TLS_ISSUE,
                    cwe_id="CWE-319",
                    affected_item=mixed[0][:180],
                    description=f"Found {len(mixed)} active or passive resource reference(s) using plaintext http:// on an HTTPS page.",
                    remediation="Serve all scripts, stylesheets, and media over HTTPS or relative protocol-safe URLs.",
                    raw_evidence=", ".join(mixed[:5]),
                )
            )

    # 3. Third-party scripts missing Subresource Integrity (SRI)
    missing_sri: list[str] = []
    for match in _SCRIPT_SRC_RE.finditer(html):
        tag = match.group(0)
        src = match.group(1)
        if not src.startswith(("http://", "https://", "//")):
            continue
        src_host = (urlparse(src if not src.startswith("//") else f"https:{src}").hostname or "").lower()
        if src_host and src_host != page_host and not src_host.endswith(f".{page_host}"):
            if not _INTEGRITY_RE.search(tag):
                missing_sri.append(src)

    if missing_sri:
        findings.append(
            Finding(
                title="Third-Party Scripts Missing Subresource Integrity (SRI)",
                severity=FindingSeverity.LOW,
                category=FindingCategory.MISSING_SECURITY_HEADER,
                cwe_id="CWE-829",
                affected_item=missing_sri[0][:180],
                description=(
                    f"Detected {len(missing_sri)} external script(s) loaded from third-party origins without an 'integrity' SRI hash. "
                    "If the external CDN is compromised, malicious JavaScript could execute in users' browsers."
                ),
                remediation='Add integrity="sha384-..." and crossorigin="anonymous" attributes to external <script> tags.',
                raw_evidence=", ".join(missing_sri[:4]),
            )
        )

    return findings


__all__ = ["audit_dns", "audit_html_security"]
