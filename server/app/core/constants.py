"""
Shared constants — HTTP codes, headers, CWE IDs, audit stages, timeouts.

Kept separate from `settings` (config.py) because these are code-level
invariants, not environment-tunable values.
"""

from __future__ import annotations

from typing import Final


# API
API_V1_PREFIX: Final[str] = "/api/v1"
WS_PREFIX: Final[str] = "/ws"


# Security headers
SECURITY_HEADERS: Final[tuple[str, ...]] = (
    "strict-transport-security",
    "content-security-policy",
    "x-frame-options",
    "x-content-type-options",
    "referrer-policy",
    "permissions-policy",
    "cross-origin-opener-policy",
    "cross-origin-embedder-policy",
    "cross-origin-resource-policy",
)

TECH_DISCLOSURE_HEADERS: Final[tuple[str, ...]] = (
    "server",
    "x-powered-by",
    "x-aspnet-version",
    "x-aspnetmvc-version",
    "x-generator",
    "x-drupal-cache",
    "x-runtime",
    "x-rack-cache",
    "x-php-version",
    "x-varnish",
)


# CWE mappings for our checks
CWE_MISSING_CSP: Final[str] = "CWE-1021"      # Improper Restriction of Rendered UI Layers
CWE_MISSING_HSTS: Final[str] = "CWE-319"      # Cleartext Transmission of Sensitive Information
CWE_INSECURE_COOKIE: Final[str] = "CWE-614"   # Sensitive Cookie in HTTPS Session Without 'Secure'
CWE_COOKIE_NO_HTTPONLY: Final[str] = "CWE-1004"  # Sensitive Cookie Without 'HttpOnly'
CWE_SAMESITE: Final[str] = "CWE-1275"         # Sensitive Cookie with Improper SameSite
CWE_CORS_WILDCARD: Final[str] = "CWE-942"     # Permissive Cross-domain Policy
CWE_INFO_DISCLOSURE: Final[str] = "CWE-200"   # Exposure of Sensitive Information
CWE_MIME_SNIFFING: Final[str] = "CWE-693"     # Protection Mechanism Failure
CWE_WEAK_CERT: Final[str] = "CWE-295"         # Improper Certificate Validation
CWE_CERT_EXPIRED: Final[str] = "CWE-298"      # Improper Validation of Certificate with Host Mismatch
CWE_WEAK_SIGNATURE: Final[str] = "CWE-327"    # Use of a Broken or Risky Cryptographic Algorithm
CWE_WEAK_KEY: Final[str] = "CWE-326"          # Inadequate Encryption Strength
CWE_XSS_REFLECTION: Final[str] = "CWE-79"     # Improper Neutralization of Input (XSS)
CWE_CSRF: Final[str] = "CWE-352"              # Cross-Site Request Forgery
CWE_DIR_LISTING: Final[str] = "CWE-548"       # Exposure of Information Through Directory Listing
CWE_SENSITIVE_FILE: Final[str] = "CWE-538"    # File and Directory Information Exposure
CWE_HTML_COMMENT_LEAK: Final[str] = "CWE-615" # Inclusion of Sensitive Info in Comments
CWE_SOURCE_MAP: Final[str] = "CWE-540"        # Information Exposure Through Source Code


# Audit stages — ordered, matches frontend progress stepper
class AuditStage:
    HANDSHAKE: Final[str] = "handshake"
    HEADERS: Final[str] = "headers"
    COOKIES: Final[str] = "cookies"
    INFO_LEAK: Final[str] = "info"
    SSL: Final[str] = "ssl"
    CANARY: Final[str] = "canary"
    REPORT: Final[str] = "report"
    COMPLETE: Final[str] = "complete"


AUDIT_STAGE_ORDER: Final[tuple[str, ...]] = (
    AuditStage.HANDSHAKE,
    AuditStage.HEADERS,
    AuditStage.COOKIES,
    AuditStage.INFO_LEAK,
    AuditStage.SSL,
    AuditStage.CANARY,
    AuditStage.REPORT,
    AuditStage.COMPLETE,
)

AUDIT_STAGE_LABELS: Final[dict[str, str]] = {
    AuditStage.HANDSHAKE: "Handshake & DNS",
    AuditStage.HEADERS: "Header Audit",
    AuditStage.COOKIES: "Cookie Analysis",
    AuditStage.INFO_LEAK: "Information Disclosure",
    AuditStage.SSL: "SSL/TLS Configuration",
    AuditStage.CANARY: "Canary Reflection Check",
    AuditStage.REPORT: "Report Compilation",
    AuditStage.COMPLETE: "Complete",
}

AUDIT_STAGE_PROGRESS: Final[dict[str, int]] = {
    AuditStage.HANDSHAKE: 10,
    AuditStage.HEADERS: 30,
    AuditStage.COOKIES: 45,
    AuditStage.INFO_LEAK: 55,
    AuditStage.SSL: 70,
    AuditStage.CANARY: 85,
    AuditStage.REPORT: 95,
    AuditStage.COMPLETE: 100,
}


# Timeouts & limits
HTTP_TIMEOUT_SECONDS: Final[int] = 10
HTTP_MAX_REDIRECTS: Final[int] = 5
HTTP_MAX_BODY_BYTES: Final[int] = 100_000  # cap for parsing

WHOIS_TIMEOUT_SECONDS: Final[int] = 5
DNS_TIMEOUT_SECONDS: Final[int] = 3
SSL_TIMEOUT_SECONDS: Final[int] = 5

MAX_URL_LENGTH: Final[int] = 2048
MAX_FINDINGS_PER_SCAN: Final[int] = 200
MAX_LOG_LINES: Final[int] = 500


# Cookie flags
SESSION_COOKIE_HINTS: Final[tuple[str, ...]] = (
    "session",
    "sess",
    "auth",
    "token",
    "jwt",
    "sid",
    "csrftoken",
    "csrf",
    "connect.sid",
    "phpsessid",
    "jsessionid",
    "asp.net_sessionid",
)


# Well-known metadata endpoints
METADATA_ENDPOINTS: Final[tuple[str, ...]] = (
    "/robots.txt",
    "/.well-known/security.txt",
    "/sitemap.xml",
    "/.git/config",
    "/.env",
    "/phpinfo.php",
    "/server-status",
)


# Suspicious TLDs (used by phishing heuristics)
SUSPICIOUS_TLDS: Final[frozenset[str]] = frozenset({
    "tk", "ml", "ga", "cf", "gq",
    "xyz", "top", "work", "click", "link",
    "country", "stream", "download", "racing",
    "review", "science", "party", "loan",
    "win", "bid", "date", "men", "cricket",
    "accountant", "faith", "trade", "webcam",
})


# URL shorteners (used by phishing heuristics)
URL_SHORTENERS: Final[frozenset[str]] = frozenset({
    "bit.ly", "tinyurl.com", "goo.gl", "t.co",
    "ow.ly", "is.gd", "buff.ly", "adf.ly",
    "shorte.st", "rb.gy", "cutt.ly", "shorturl.at",
    "tiny.cc", "bl.ink", "lnkd.in", "s.coop",
    "rebrand.ly", "short.io", "v.gd", "t.ly",
})


# Common phishing brand targets (used by lexical heuristics)
BRAND_KEYWORDS: Final[frozenset[str]] = frozenset({
    "paypal", "apple", "google", "microsoft", "amazon",
    "netflix", "facebook", "instagram", "whatsapp", "linkedin",
    "twitter", "dropbox", "adobe", "outlook", "office365",
    "wellsfargo", "chase", "bankofamerica", "citibank", "hsbc",
    "steam", "roblox", "coinbase", "binance", "metamask",
})


# Score weights (mirrors frontend + engine/vuln/base.py)
SEVERITY_WEIGHT: Final[dict[str, int]] = {
    "CRITICAL": 25,
    "HIGH": 12,
    "MEDIUM": 5,
    "LOW": 2,
    "INFO": 0,
}


# Grade thresholds (mirrors frontend + engine/vuln/scoring.py)
GRADE_THRESHOLDS: Final[tuple[tuple[str, int], ...]] = (
    ("A+", 95),
    ("A", 90),
    ("B", 80),
    ("C", 70),
    ("D", 60),
    ("F", 0),
)


# Pagination
DEFAULT_PAGE_SIZE: Final[int] = 10
MAX_PAGE_SIZE: Final[int] = 100


# JWT
JWT_ISSUER: Final[str] = "webguard-ai"
JWT_AUDIENCE: Final[str] = "webguard-ai-client"


# Redis channels
WS_PING_INTERVAL_SECONDS: Final[int] = 20
WS_IDLE_TIMEOUT_SECONDS: Final[int] = 300


__all__ = [
    "API_V1_PREFIX",
    "WS_PREFIX",
    "SECURITY_HEADERS",
    "TECH_DISCLOSURE_HEADERS",
    "CWE_MISSING_CSP",
    "CWE_MISSING_HSTS",
    "CWE_INSECURE_COOKIE",
    "CWE_COOKIE_NO_HTTPONLY",
    "CWE_SAMESITE",
    "CWE_CORS_WILDCARD",
    "CWE_INFO_DISCLOSURE",
    "CWE_MIME_SNIFFING",
    "CWE_WEAK_CERT",
    "CWE_CERT_EXPIRED",
    "CWE_WEAK_SIGNATURE",
    "CWE_WEAK_KEY",
    "CWE_XSS_REFLECTION",
    "CWE_CSRF",
    "CWE_DIR_LISTING",
    "CWE_SENSITIVE_FILE",
    "CWE_HTML_COMMENT_LEAK",
    "CWE_SOURCE_MAP",
    "AuditStage",
    "AUDIT_STAGE_ORDER",
    "AUDIT_STAGE_LABELS",
    "AUDIT_STAGE_PROGRESS",
    "HTTP_TIMEOUT_SECONDS",
    "HTTP_MAX_REDIRECTS",
    "HTTP_MAX_BODY_BYTES",
    "WHOIS_TIMEOUT_SECONDS",
    "DNS_TIMEOUT_SECONDS",
    "SSL_TIMEOUT_SECONDS",
    "MAX_URL_LENGTH",
    "MAX_FINDINGS_PER_SCAN",
    "MAX_LOG_LINES",
    "SESSION_COOKIE_HINTS",
    "METADATA_ENDPOINTS",
    "SUSPICIOUS_TLDS",
    "URL_SHORTENERS",
    "BRAND_KEYWORDS",
    "SEVERITY_WEIGHT",
    "GRADE_THRESHOLDS",
    "DEFAULT_PAGE_SIZE",
    "MAX_PAGE_SIZE",
    "JWT_ISSUER",
    "JWT_AUDIENCE",
    "WS_PING_INTERVAL_SECONDS",
    "WS_IDLE_TIMEOUT_SECONDS",
]