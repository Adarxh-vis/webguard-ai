"""
TLS / SSL certificate inspection.

Checks performed:
    - Certificate validity window (not before / not after)
    - Days to expiry
    - Self-signed certificate detection
    - Hostname mismatch
    - Weak signature algorithm (MD5, SHA1)
    - Weak key size (RSA < 2048)
    - TLS version supported (via ssock.version())
"""

from __future__ import annotations

import socket
import ssl
from dataclasses import dataclass
from datetime import datetime, timezone
from urllib.parse import urlparse

from cryptography import x509
from cryptography.hazmat.primitives.asymmetric import rsa, ec, dsa
from cryptography.x509.oid import SignatureAlgorithmOID

from app.config import settings
from app.engines.vuln.base import Finding, FindingCategory, FindingSeverity
from app.logging import get_logger

log = get_logger(__name__)


# Certificate info snapshot
@dataclass(slots=True)
class CertificateInfo:
    available: bool
    hostname: str
    subject: str
    issuer: str
    serial_number: str | None
    not_before: datetime | None
    not_after: datetime | None
    days_to_expiry: int
    is_self_signed: bool
    hostname_matches: bool
    signature_algorithm: str
    key_size: int
    key_type: str
    tls_version: str
    error: str | None = None


# Weak algorithm sets (OID dotted strings — compatible with cryptography v43+)
_WEAK_SIGNATURE_OIDS = {
    # MD5 with RSA
    "1.2.840.113549.1.1.4",
    # SHA-1 with RSA
    "1.2.840.113549.1.1.5",
    # SHA-1 with ECDSA
    "1.2.840.10045.4.1",
    # SHA-1 with DSA
    "1.2.840.10040.4.3",
}

_WEAK_SIGNATURE_NAMES = {
    "md5",
    "sha1",
    "md5withrsa",
    "sha1withrsa",
    "sha1withecdsa",
}


def _key_details(public_key) -> tuple[int, str]:  # type: ignore[no-untyped-def]
    if isinstance(public_key, rsa.RSAPublicKey):
        return public_key.key_size, "RSA"
    if isinstance(public_key, ec.EllipticCurvePublicKey):
        return public_key.curve.key_size, "EC"
    if isinstance(public_key, dsa.DSAPublicKey):
        return public_key.key_size, "DSA"
    return 0, public_key.__class__.__name__


# Certificate fetch
def fetch_certificate(hostname: str, port: int = 443) -> CertificateInfo:
    """Connect to the target and pull the leaf certificate."""
    base = CertificateInfo(
        available=False,
        hostname=hostname,
        subject="",
        issuer="",
        serial_number=None,
        not_before=None,
        not_after=None,
        days_to_expiry=-1,
        is_self_signed=False,
        hostname_matches=False,
        signature_algorithm="",
        key_size=0,
        key_type="",
        tls_version="",
    )

    try:
        ctx = ssl.create_default_context()
        # We WANT to inspect the cert even if it's invalid
        ctx.check_hostname = False
        ctx.verify_mode = ssl.CERT_NONE

        with socket.create_connection(
            (hostname, port), timeout=settings.SCANNER_REQUEST_TIMEOUT_SECONDS
        ) as sock:
            with ctx.wrap_socket(sock, server_hostname=hostname) as ssock:
                tls_version = ssock.version() or ""
                der = ssock.getpeercert(binary_form=True)

        if not der:
            base.error = "No certificate returned"
            return base

        cert = x509.load_der_x509_certificate(der)

        not_before = cert.not_valid_before_utc
        not_after = cert.not_valid_after_utc
        now = datetime.now(tz=timezone.utc)
        days_to_expiry = (not_after - now).days

        sig_alg = cert.signature_algorithm_oid
        # Map OID dotted string to a readable name for weak-algo detection
        _OID_NAME_MAP = {
            "1.2.840.113549.1.1.4": "md5withrsa",
            "1.2.840.113549.1.1.5": "sha1withrsa",
            "1.2.840.10045.4.1": "sha1withecdsa",
            "1.2.840.10040.4.3": "sha1withdsa",
            "1.2.840.113549.1.1.11": "sha256withrsa",
            "1.2.840.113549.1.1.12": "sha384withrsa",
            "1.2.840.113549.1.1.13": "sha512withrsa",
        }
        sig_alg_name = _OID_NAME_MAP.get(
            sig_alg.dotted_string,
            getattr(sig_alg, "_name", None) or sig_alg.dotted_string,
        ).lower()

        key_size, key_type = _key_details(cert.public_key())

        is_self_signed = cert.issuer == cert.subject

        # Hostname check via SAN
        hostname_matches = False
        try:
            san = cert.extensions.get_extension_for_class(
                x509.SubjectAlternativeName
            ).value
            dns_names = san.get_values_for_type(x509.DNSName)
            hostname_matches = any(
                _match_dns(hostname, name) for name in dns_names
            )
        except x509.ExtensionNotFound:
            # Fall back to CN
            for attr in cert.subject.get_attributes_for_oid(
                x509.oid.NameOID.COMMON_NAME
            ):
                if _match_dns(hostname, attr.value):
                    hostname_matches = True
                    break

        return CertificateInfo(
            available=True,
            hostname=hostname,
            subject=cert.subject.rfc4514_string(),
            issuer=cert.issuer.rfc4514_string(),
            serial_number=format(cert.serial_number, "x"),
            not_before=not_before,
            not_after=not_after,
            days_to_expiry=days_to_expiry,
            is_self_signed=is_self_signed,
            hostname_matches=hostname_matches,
            signature_algorithm=sig_alg_name,
            key_size=key_size,
            key_type=key_type,
            tls_version=tls_version,
        )

    except (socket.timeout, TimeoutError):
        base.error = "Connection timed out"
        return base
    except socket.gaierror:
        base.error = "DNS resolution failed"
        return base
    except ssl.SSLError as exc:
        base.error = f"TLS error: {exc.reason}"
        return base
    except Exception as exc:
        log.debug("ssl_fetch_failed", hostname=hostname, error=str(exc))
        base.error = "Certificate inspection failed"
        return base


def _match_dns(hostname: str, pattern: str) -> bool:
    hostname = hostname.lower().rstrip(".")
    pattern = pattern.lower().rstrip(".")

    if pattern == hostname:
        return True
    if pattern.startswith("*.") and hostname.endswith(pattern[1:]):
        prefix = hostname[: -len(pattern[1:])]
        return prefix.count(".") == 0
    return False


# Audit
def audit_ssl(url: str) -> list[Finding]:
    """Inspect the TLS configuration of an HTTPS target."""
    parsed = urlparse(url)
    if parsed.scheme != "https":
        return []

    hostname = parsed.hostname
    if not hostname:
        return []

    info = fetch_certificate(hostname)

    if not info.available:
        return [
            Finding(
                title="Unable to verify TLS certificate",
                severity=FindingSeverity.HIGH,
                category=FindingCategory.SSL_TLS_ISSUE,
                cwe_id="CWE-295",
                affected_item=f"TLS: {hostname}",
                description=(
                    f"The TLS certificate could not be retrieved or verified: "
                    f"{info.error or 'unknown error'}."
                ),
                remediation=(
                    "Ensure the server presents a valid certificate chain "
                    "signed by a trusted CA, and that TLS is properly configured."
                ),
            )
        ]

    findings: list[Finding] = []

    # Validity window
    now = datetime.now(tz=timezone.utc)
    if info.not_before and now < info.not_before:
        findings.append(
            Finding(
                title="TLS certificate is not yet valid",
                severity=FindingSeverity.HIGH,
                category=FindingCategory.SSL_TLS_ISSUE,
                cwe_id="CWE-298",
                affected_item=f"TLS: {hostname}",
                description=(
                    f"The certificate becomes valid at {info.not_before.isoformat()}."
                ),
                remediation="Check server clock and reissue the certificate.",
                raw_evidence=f"not_before={info.not_before.isoformat()}",
            )
        )

    if info.not_after and now > info.not_after:
        findings.append(
            Finding(
                title="TLS certificate has expired",
                severity=FindingSeverity.CRITICAL,
                category=FindingCategory.SSL_TLS_ISSUE,
                cwe_id="CWE-298",
                affected_item=f"TLS: {hostname}",
                description=(
                    f"The certificate expired on {info.not_after.isoformat()}."
                ),
                remediation="Renew the certificate immediately.",
                raw_evidence=f"not_after={info.not_after.isoformat()}",
            )
        )
    elif 0 <= info.days_to_expiry < 15:
        findings.append(
            Finding(
                title="TLS certificate expiring soon",
                severity=FindingSeverity.MEDIUM,
                category=FindingCategory.SSL_TLS_ISSUE,
                cwe_id="CWE-298",
                affected_item=f"TLS: {hostname}",
                description=(
                    f"The certificate expires in {info.days_to_expiry} days."
                ),
                remediation="Renew the certificate before it expires.",
                raw_evidence=f"days_to_expiry={info.days_to_expiry}",
            )
        )

    # Self-signed
    if info.is_self_signed:
        findings.append(
            Finding(
                title="Self-signed TLS certificate",
                severity=FindingSeverity.HIGH,
                category=FindingCategory.SSL_TLS_ISSUE,
                cwe_id="CWE-295",
                affected_item=f"TLS: {hostname}",
                description=(
                    "The certificate is self-signed and therefore not trusted "
                    "by browsers or standard TLS clients."
                ),
                remediation=(
                    "Obtain a certificate from a trusted CA (e.g., Let's Encrypt)."
                ),
                raw_evidence=f"issuer={info.issuer}",
            )
        )

    # Hostname mismatch
    if not info.hostname_matches and not info.is_self_signed:
        findings.append(
            Finding(
                title="TLS certificate hostname mismatch",
                severity=FindingSeverity.HIGH,
                category=FindingCategory.SSL_TLS_ISSUE,
                cwe_id="CWE-297",
                affected_item=f"TLS: {hostname}",
                description=(
                    f"The certificate does not cover the hostname '{hostname}'."
                ),
                remediation="Reissue the certificate with the correct SAN.",
            )
        )

    # Weak signature
    if any(weak in info.signature_algorithm for weak in _WEAK_SIGNATURE_NAMES):
        findings.append(
            Finding(
                title="Weak TLS signature algorithm",
                severity=FindingSeverity.HIGH,
                category=FindingCategory.SSL_TLS_ISSUE,
                cwe_id="CWE-327",
                affected_item=f"TLS: {hostname}",
                description=(
                    f"The certificate uses a weak signature algorithm "
                    f"({info.signature_algorithm})."
                ),
                remediation="Reissue with SHA-256 or stronger.",
                raw_evidence=f"signature={info.signature_algorithm}",
            )
        )

    # Weak key size
    if info.key_type == "RSA" and 0 < info.key_size < 2048:
        findings.append(
            Finding(
                title="Weak RSA key size",
                severity=FindingSeverity.HIGH,
                category=FindingCategory.SSL_TLS_ISSUE,
                cwe_id="CWE-326",
                affected_item=f"TLS: {hostname}",
                description=(
                    f"The RSA key is {info.key_size} bits — below the 2048-bit "
                    "minimum recommended today."
                ),
                remediation="Reissue with a 2048-bit or larger RSA key.",
                raw_evidence=f"key_size={info.key_size}",
            )
        )

    if info.key_type == "EC" and 0 < info.key_size < 224:
        findings.append(
            Finding(
                title="Weak EC key size",
                severity=FindingSeverity.MEDIUM,
                category=FindingCategory.SSL_TLS_ISSUE,
                cwe_id="CWE-326",
                affected_item=f"TLS: {hostname}",
                description=f"The EC key uses a {info.key_size}-bit curve.",
                remediation="Use a curve of at least 256 bits (e.g., P-256).",
                raw_evidence=f"key_size={info.key_size}",
            )
        )

    # Legacy TLS version
    if info.tls_version in ("TLSv1", "TLSv1.1", "SSLv2", "SSLv3"):
        findings.append(
            Finding(
                title=f"Outdated TLS version ({info.tls_version})",
                severity=FindingSeverity.HIGH,
                category=FindingCategory.SSL_TLS_ISSUE,
                cwe_id="CWE-326",
                affected_item=f"TLS: {hostname}",
                description=(
                    f"The server negotiated {info.tls_version}, which is "
                    "deprecated and considered insecure."
                ),
                remediation="Disable TLS 1.0/1.1 and enable TLS 1.2+.",
                raw_evidence=f"tls_version={info.tls_version}",
            )
        )

    return findings


__all__ = ["audit_ssl", "fetch_certificate", "CertificateInfo"]