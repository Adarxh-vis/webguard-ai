"""
Feature extraction for the phishing ML model.

Produces a 21-dimensional feature vector per URL, grouped as:

    lexical     — URL structure (length, entropy, special chars, punycode)
    domain      — WHOIS / RDAP (age, registration length, MX record)
    ssl         — certificate validity, days-to-expiry, self-signed
    reputation  — external threat intel (optional, off by default)

The order of features MUST match `FEATURE_ORDER` used at training time in
`ml/train.py`. Any mismatch breaks inference silently — validate on startup.
"""

from __future__ import annotations

import math
import re
import socket
import ssl
from dataclasses import asdict, dataclass
from datetime import datetime, timezone
from typing import Any
from urllib.parse import urlparse

import dns.resolver
import tldextract
from cryptography import x509

from app.config import settings
from app.logging import get_logger

log = get_logger(__name__)


# Canonical feature order — must match training
FEATURE_ORDER: tuple[str, ...] = (
    # lexical
    "url_length",
    "hostname_length",
    "path_length",
    "num_dots",
    "num_hyphens",
    "num_underscores",
    "num_slashes",
    "num_digits_in_host",
    "has_at_symbol",
    "has_double_slash_redirect",
    "has_ip_host",
    "is_https",
    "tld_in_subdomain",
    "punycode_detected",
    "url_entropy",
    # domain
    "domain_age_days",
    "domain_registration_length_days",
    "has_mx_record",
    # ssl
    "ssl_valid",
    "ssl_days_to_expiry",
    "ssl_self_signed",
)


# Result type
@dataclass(slots=True)
class FeatureVector:
    url_length: int
    hostname_length: int
    path_length: int
    num_dots: int
    num_hyphens: int
    num_underscores: int
    num_slashes: int
    num_digits_in_host: int
    has_at_symbol: bool
    has_double_slash_redirect: bool
    has_ip_host: bool
    is_https: bool
    tld_in_subdomain: bool
    punycode_detected: bool
    url_entropy: float
    domain_age_days: int
    domain_registration_length_days: int
    has_mx_record: bool
    ssl_valid: bool
    ssl_days_to_expiry: int
    ssl_self_signed: bool

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)

    def to_list(self) -> list[float]:
        d = self.to_dict()
        return [float(d[k]) if not isinstance(d[k], bool) else float(d[k]) for k in FEATURE_ORDER]


# Extractor
class FeatureExtractor:
    """Stateless feature extractor. Safe to reuse across requests."""

    _IPV4_RE = re.compile(r"^(\d{1,3}\.){3}\d{1,3}$")
    _IPV6_RE = re.compile(r"^([0-9a-f]{0,4}:){2,7}[0-9a-f]{0,4}$", re.IGNORECASE)
    _SUSPICIOUS_TLDS = {
        "tk", "ml", "ga", "cf", "gq", "xyz", "top", "work", "click",
        "link", "country", "stream", "download", "racing", "review",
        "science", "party", "loan", "win", "bid", "date",
    }

    def __init__(
        self,
        *,
        resolve_dns: bool = True,
        inspect_ssl: bool = True,
        whois_timeout: int | None = None,
    ) -> None:
        self.resolve_dns = resolve_dns
        self.inspect_ssl = inspect_ssl
        self.whois_timeout = whois_timeout or settings.WHOIS_TIMEOUT_SECONDS

    # Public API
    def extract(self, url: str) -> FeatureVector:
        parsed = self._safe_parse(url)
        hostname = (parsed.hostname or "").lower()

        lexical = self._lexical_features(url, parsed, hostname)
        domain = self._domain_features(hostname)
        ssl_info = self._ssl_features(hostname)

        return FeatureVector(**lexical, **domain, **ssl_info)

    # Parsing
    def _safe_parse(self, url: str):  # type: ignore[no-untyped-def]
        try:
            return urlparse(url)
        except Exception:
            return urlparse("")

    # Lexical
    def _lexical_features(
        self, url: str, parsed: Any, hostname: str
    ) -> dict[str, Any]:
        extracted = tldextract.extract(url)
        tld = extracted.suffix.lower()
        subdomain = extracted.subdomain.lower()

        return {
            "url_length": len(url),
            "hostname_length": len(hostname),
            "path_length": len(parsed.path or ""),
            "num_dots": url.count("."),
            "num_hyphens": url.count("-"),
            "num_underscores": url.count("_"),
            "num_slashes": url.count("/"),
            "num_digits_in_host": sum(c.isdigit() for c in hostname),
            "has_at_symbol": "@" in url,
            "has_double_slash_redirect": self._has_double_slash(url),
            "has_ip_host": self._is_ip(hostname),
            "is_https": parsed.scheme == "https",
            "tld_in_subdomain": bool(tld and tld in subdomain),
            "punycode_detected": "xn--" in hostname,
            "url_entropy": self._entropy(url),
        }

    def _has_double_slash(self, url: str) -> bool:
        # After the scheme, a `//` followed by something other than `/`
        tail = url.split("://", 1)[-1]
        return bool(re.search(r"//[^/]", tail))

    def _is_ip(self, hostname: str) -> bool:
        return bool(self._IPV4_RE.match(hostname) or self._IPV6_RE.match(hostname))

    def _entropy(self, text: str) -> float:
        if not text:
            return 0.0
        freq: dict[str, int] = {}
        for ch in text:
            freq[ch] = freq.get(ch, 0) + 1
        n = len(text)
        return -sum((c / n) * math.log2(c / n) for c in freq.values())

    # Domain
    def _domain_features(self, hostname: str) -> dict[str, Any]:
        age_days = -1
        reg_length = -1
        has_mx = False

        if not hostname or self._is_ip(hostname):
            return {
                "domain_age_days": age_days,
                "domain_registration_length_days": reg_length,
                "has_mx_record": has_mx,
            }

        # Registration info
        try:
            info = self._whois_lookup(hostname)
            age_days = info["age_days"]
            reg_length = info["registration_length_days"]
        except Exception as exc:
            log.debug("whois_lookup_failed", hostname=hostname, error=str(exc))

        # MX record
        if self.resolve_dns:
            try:
                answers = dns.resolver.resolve(hostname, "MX", lifetime=3)
                has_mx = len(answers) > 0
            except Exception:
                has_mx = False

        return {
            "domain_age_days": age_days,
            "domain_registration_length_days": reg_length,
            "has_mx_record": has_mx,
        }

    def _whois_lookup(self, hostname: str) -> dict[str, int]:
        import whois  # imported lazily — slow to import

        base = ".".join(hostname.split(".")[-2:])
        data = whois.whois(base)

        creation = data.creation_date
        expiration = data.expiration_date
        if isinstance(creation, list):
            creation = creation[0] if creation else None
        if isinstance(expiration, list):
            expiration = expiration[0] if expiration else None

        now = datetime.now(tz=timezone.utc)

        age_days = -1
        if creation:
            if creation.tzinfo is None:
                creation = creation.replace(tzinfo=timezone.utc)
            age_days = max(0, (now - creation).days)

        reg_length = -1
        if creation and expiration:
            if expiration.tzinfo is None:
                expiration = expiration.replace(tzinfo=timezone.utc)
            reg_length = max(0, (expiration - creation).days)

        return {"age_days": age_days, "registration_length_days": reg_length}

    # SSL
    def _ssl_features(self, hostname: str) -> dict[str, Any]:
        default = {
            "ssl_valid": False,
            "ssl_days_to_expiry": -1,
            "ssl_self_signed": False,
        }
        if not self.inspect_ssl or not hostname or self._is_ip(hostname):
            return default

        try:
            ctx = ssl.create_default_context()
            with socket.create_connection(
                (hostname, 443), timeout=settings.SCANNER_REQUEST_TIMEOUT_SECONDS
            ) as sock:
                with ctx.wrap_socket(sock, server_hostname=hostname) as ssock:
                    der = ssock.getpeercert(binary_form=True)
                    if not der:
                        return default

            cert = x509.load_der_x509_certificate(der)
            not_after = cert.not_valid_after_utc
            not_before = cert.not_valid_before_utc
            now = datetime.now(tz=timezone.utc)

            days_to_expiry = (not_after - now).days
            valid = not_before <= now <= not_after

            self_signed = cert.issuer == cert.subject

            return {
                "ssl_valid": bool(valid),
                "ssl_days_to_expiry": int(days_to_expiry),
                "ssl_self_signed": bool(self_signed),
            }
        except Exception as exc:
            log.debug("ssl_inspect_failed", hostname=hostname, error=str(exc))
            return default

    # ── Advanced Intelligence (DNS & Anatomy) ─
    def get_dns_intel(self, hostname: str) -> dict[str, Any]:
        ips: list[str] = []
        if hostname and not self._is_ip(hostname):
            try:
                _, _, ips = socket.gethostbyname_ex(hostname)
                ips = ips[:4]
            except Exception:
                pass
        elif hostname:
            ips = [hostname]

        return {
            "resolved_ips": ips,
            "has_dns_resolution": len(ips) > 0,
            "ip_count": len(ips),
        }

    def parse_url_anatomy(self, url: str) -> dict[str, Any]:
        ext = tldextract.extract(url)
        parsed = urlparse(url)
        path = parsed.path or "/"

        suspicious_components: list[str] = []
        if ext.subdomain:
            sub_lower = ext.subdomain.lower()
            if any(k in sub_lower for k in ["login", "verify", "secure", "signin", "account"]) or sub_lower.count(".") >= 2:
                suspicious_components.append("subdomain")
        if ext.suffix and ext.suffix.lower() in ("tk", "ml", "ga", "cf", "gq", "top", "xyz", "work", "click", "buzz", "cam"):
            suspicious_components.append("suffix")
        if any(w in path.lower() for w in ["login", "verify", "secure", "banking", "wallet", "update", "signin", "auth", "confirm"]):
            suspicious_components.append("path")
        if parsed.query and any(q in parsed.query.lower() for q in ["token=", "redirect=", "email=", "session=", "key="]):
            suspicious_components.append("query")

        return {
            "scheme": parsed.scheme or "http",
            "subdomain": ext.subdomain or None,
            "domain": ext.domain or None,
            "suffix": ext.suffix or None,
            "registered_domain": ext.registered_domain or parsed.netloc,
            "path": path,
            "query": parsed.query or None,
            "suspicious_components": suspicious_components,
        }

    def detect_brand_impersonation(self, url: str) -> tuple[str | None, str | None]:
        ext = tldextract.extract(url)
        reg_domain = ext.registered_domain.lower()
        norm_dom = ext.domain.lower()
        
        LOOKALIKE_MAPPINGS = {"0": "o", "1": "l", "3": "e", "5": "s", "@": "a", "vv": "w"}
        for k, v in LOOKALIKE_MAPPINGS.items():
            norm_dom = norm_dom.replace(k, v)

        POPULAR_BRANDS: dict[str, list[str]] = {
            "PayPal": ["paypal.com"],
            "Microsoft": ["microsoft.com", "live.com", "office.com", "azure.com"],
            "Google": ["google.com", "gmail.com"],
            "Apple": ["apple.com", "icloud.com"],
            "Netflix": ["netflix.com"],
            "Amazon": ["amazon.com", "aws.amazon.com"],
            "Meta / Facebook": ["facebook.com", "meta.com", "fb.com"],
            "Instagram": ["instagram.com"],
            "Chase Bank": ["chase.com"],
            "Binance": ["binance.com"],
            "Steam": ["steampowered.com", "steamcommunity.com"],
            "DHL": ["dhl.com"],
            "WhatsApp": ["whatsapp.com"],
            "LinkedIn": ["linkedin.com"],
            "Coinbase": ["coinbase.com"],
            "Dropbox": ["dropbox.com"],
        }

        for brand, legit in POPULAR_BRANDS.items():
            b_clean = brand.lower().split("/")[0].strip().replace(" bank", "")
            if any(reg_domain == d or reg_domain.endswith(f".{d}") for d in legit):
                continue
            if ext.subdomain and b_clean in ext.subdomain.lower():
                return brand, f"Subdomain masks brand '{brand}' under foreign domain '{reg_domain}'"
            if b_clean in norm_dom:
                return brand, f"Domain '{reg_domain}' impersonates brand '{brand}'"

        return None, None


# Module-level convenience
_default_extractor = FeatureExtractor()


def extract_features(url: str) -> FeatureVector:
    """Extract features using a shared default extractor."""
    return _default_extractor.extract(url)


__all__ = [
    "FEATURE_ORDER",
    "FeatureVector",
    "FeatureExtractor",
    "extract_features",
]