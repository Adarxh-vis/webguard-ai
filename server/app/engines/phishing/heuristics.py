"""
Rule-based heuristics layered on top of the ML model.

The ML score gives us a base probability; heuristics add domain knowledge
that's hard for tree models to learn (e.g., "domain registered 3 days ago").

Each rule has:
    - code        — machine-readable identifier
    - label       — short human label
    - description — explanation shown to the user
    - severity    — info | low | medium | high | critical
    - score_delta — how much to bump the risk score (0–100 scale)
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Callable

from app.engines.phishing.features import FeatureVector


# Types
@dataclass(slots=True)
class HeuristicRule:
    code: str
    label: str
    description: str
    severity: str  # info | low | medium | high | critical
    score_delta: float
    predicate: Callable[[FeatureVector], bool]


@dataclass(slots=True)
class HeuristicFlag:
    code: str
    label: str
    description: str
    severity: str
    score_delta: float

    def to_dict(self) -> dict[str, Any]:
        return {
            "code": self.code,
            "label": self.label,
            "description": self.description,
            "severity": self.severity,
            "score_delta": self.score_delta,
        }


# Rule registry
RULES: tuple[HeuristicRule, ...] = (
    HeuristicRule(
        code="recent_domain",
        label="Recently registered domain",
        description="This domain was registered less than 30 days ago, a common phishing trait.",
        severity="high",
        score_delta=18.0,
        predicate=lambda f: 0 <= f.domain_age_days < 30,
    ),
    HeuristicRule(
        code="very_recent_domain",
        label="Very recently registered domain",
        description="This domain was registered less than 7 days ago.",
        severity="critical",
        score_delta=25.0,
        predicate=lambda f: 0 <= f.domain_age_days < 7,
    ),
    HeuristicRule(
        code="short_registration",
        label="Short registration period",
        description="The domain is registered for less than one year, typical of disposable phishing domains.",
        severity="medium",
        score_delta=8.0,
        predicate=lambda f: 0 < f.domain_registration_length_days < 365,
    ),
    HeuristicRule(
        code="ip_host",
        label="IP address used as hostname",
        description="Legitimate sites rarely use a bare IP address in the URL.",
        severity="high",
        score_delta=15.0,
        predicate=lambda f: f.has_ip_host,
    ),
    HeuristicRule(
        code="at_symbol",
        label="@ symbol in URL",
        description="The @ symbol can hide the real destination of a link.",
        severity="high",
        score_delta=14.0,
        predicate=lambda f: f.has_at_symbol,
    ),
    HeuristicRule(
        code="double_slash_redirect",
        label="Double-slash redirect pattern",
        description="The URL contains a `//` after the hostname, often used to obfuscate the true destination.",
        severity="medium",
        score_delta=10.0,
        predicate=lambda f: f.has_double_slash_redirect,
    ),
    HeuristicRule(
        code="punycode",
        label="Punycode-encoded hostname",
        description="The hostname uses punycode (xn--), a technique for homoglyph attacks.",
        severity="high",
        score_delta=14.0,
        predicate=lambda f: f.punycode_detected,
    ),
    HeuristicRule(
        code="suspicious_tld",
        label="Suspicious top-level domain",
        description="The TLD is commonly used in phishing campaigns.",
        severity="medium",
        score_delta=10.0,
        predicate=lambda f: f.tld_in_subdomain,
    ),
    HeuristicRule(
        code="long_url",
        label="Unusually long URL",
        description="Very long URLs often contain obfuscated redirects or tracking parameters.",
        severity="medium",
        score_delta=8.0,
        predicate=lambda f: f.url_length > 100,
    ),
    HeuristicRule(
        code="very_long_url",
        label="Extremely long URL",
        description="The URL length exceeds 150 characters.",
        severity="high",
        score_delta=12.0,
        predicate=lambda f: f.url_length > 150,
    ),
    HeuristicRule(
        code="deep_subdomain",
        label="Deeply nested subdomains",
        description="Multiple subdomains can hide the real domain from casual inspection.",
        severity="medium",
        score_delta=9.0,
        predicate=lambda f: f.num_dots >= 5,
    ),
    HeuristicRule(
        code="many_hyphens",
        label="Many hyphens in hostname",
        description="Frequent hyphens are common in fake brand domains (e.g., paypal-login-secure.tk).",
        severity="medium",
        score_delta=8.0,
        predicate=lambda f: f.num_hyphens >= 3,
    ),
    HeuristicRule(
        code="no_https",
        label="No HTTPS",
        description="Legitimate sites overwhelmingly serve over HTTPS.",
        severity="high",
        score_delta=12.0,
        predicate=lambda f: not f.is_https,
    ),
    HeuristicRule(
        code="invalid_ssl",
        label="Invalid SSL certificate",
        description="The TLS certificate is missing, expired, or untrusted.",
        severity="high",
        score_delta=14.0,
        predicate=lambda f: f.is_https and not f.ssl_valid,
    ),
    HeuristicRule(
        code="self_signed_cert",
        label="Self-signed certificate",
        description="The site uses a self-signed certificate, which is not trusted by browsers.",
        severity="medium",
        score_delta=10.0,
        predicate=lambda f: f.ssl_self_signed,
    ),
    HeuristicRule(
        code="expiring_soon",
        label="Certificate expiring soon",
        description="The TLS certificate expires in under 7 days.",
        severity="low",
        score_delta=4.0,
        predicate=lambda f: 0 < f.ssl_days_to_expiry < 7,
    ),
    HeuristicRule(
        code="no_mx_record",
        label="No MX record",
        description="The domain cannot receive email, unusual for a legitimate business.",
        severity="low",
        score_delta=5.0,
        predicate=lambda f: not f.has_mx_record,
    ),
    HeuristicRule(
        code="high_entropy",
        label="High URL entropy",
        description="The URL contains unusual character distribution, typical of algorithmic generation.",
        severity="medium",
        score_delta=8.0,
        predicate=lambda f: f.url_entropy > 4.2,
    ),
    HeuristicRule(
        code="many_digits_in_host",
        label="Many digits in hostname",
        description="Digit-heavy hostnames are common in typosquatting.",
        severity="low",
        score_delta=5.0,
        predicate=lambda f: f.num_digits_in_host >= 4,
    ),
    HeuristicRule(
        code="urlhaus_listed",
        label="Listed on URLhaus",
        description="This URL appears in the URLhaus threat intelligence feed.",
        severity="critical",
        score_delta=30.0,
        predicate=lambda f: getattr(f, "urlhaus_listed", False),
    ),
)


# Evaluator
def evaluate_heuristics(features: FeatureVector) -> list[HeuristicFlag]:
    """Return all flags whose predicate matches the feature vector."""
    flags: list[HeuristicFlag] = []
    for rule in RULES:
        try:
            if rule.predicate(features):
                flags.append(
                    HeuristicFlag(
                        code=rule.code,
                        label=rule.label,
                        description=rule.description,
                        severity=rule.severity,
                        score_delta=rule.score_delta,
                    )
                )
        except Exception:
            # A broken rule must never break a scan
            continue
    return flags


def total_heuristic_delta(flags: list[HeuristicFlag]) -> float:
    """Sum of score deltas, capped at 60 to avoid runaway inflation."""
    if not flags:
        return 0.0
    total = sum(f.score_delta for f in flags)
    return min(60.0, total)


def has_critical_flag(flags: list[HeuristicFlag]) -> bool:
    return any(f.severity == "critical" for f in flags)


__all__ = [
    "HeuristicRule",
    "HeuristicFlag",
    "RULES",
    "evaluate_heuristics",
    "total_heuristic_delta",
    "has_critical_flag",
]