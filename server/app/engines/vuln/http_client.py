"""
Shared HTTP client for the vulnerability scanner.

Safety guardrails:
    - Enforces target allowlist / blocklist (from settings)
    - Blocks private / localhost targets unless explicitly enabled
    - Limits redirects, request timeout, response size
    - Sets an identifiable User-Agent
    - Refuses non-http(s) schemes

Every check goes through this client so safety is centralized.
"""

from __future__ import annotations

import ipaddress
import socket
from dataclasses import dataclass
from typing import Any
from urllib.parse import urlparse

import httpx

from app.config import settings
from app.core.exceptions import (
    TargetNotAllowedError,
    TargetUnreachableError,
)
from app.logging import get_logger

log = get_logger(__name__)


# Response wrapper
@dataclass(slots=True)
class ProbeResponse:
    url: str
    final_url: str
    status_code: int
    headers: dict[str, str]
    body_snippet: str
    elapsed_ms: int
    redirect_chain: list[str]
    error: str | None = None

    @property
    def ok(self) -> bool:
        return self.error is None and 200 <= self.status_code < 400


# Safety checks
def _is_private_ip(host: str) -> bool:
    try:
        ip = ipaddress.ip_address(host)
        return (
            ip.is_private
            or ip.is_loopback
            or ip.is_link_local
            or ip.is_reserved
            or ip.is_multicast
        )
    except ValueError:
        return False


def _resolve_host(hostname: str) -> list[str]:
    try:
        info = socket.getaddrinfo(hostname, None)
        return list({sockaddr[0] for _, _, _, _, sockaddr in info})
    except Exception:
        return []


def validate_target(url: str) -> str:
    """
    Validate a target URL against all safety rules.

    Returns the normalized URL or raises `TargetNotAllowedError`.
    """
    if not url or len(url) > settings.SCANNER_MAX_URL_LENGTH:
        raise TargetNotAllowedError("URL is empty or too long")

    parsed = urlparse(url)
    if parsed.scheme not in ("http", "https"):
        raise TargetNotAllowedError(f"Unsupported scheme: {parsed.scheme}")

    hostname = (parsed.hostname or "").lower()
    if not hostname:
        raise TargetNotAllowedError("URL has no hostname")

    # Explicit allowlist short-circuits everything else
    allowed = settings.allowed_domains_set
    if allowed:
        if not any(hostname == d or hostname.endswith(f".{d}") for d in allowed):
            raise TargetNotAllowedError("Target is not in the allowlist")
        return url

    # Blocklist
    blocked = settings.blocked_domains_set
    if blocked:
        for d in blocked:
            if hostname == d or hostname.endswith(f".{d}"):
                raise TargetNotAllowedError("Target is blocked")

    # Localhost / private network
    is_localhost = hostname in ("localhost", "127.0.0.1", "::1")
    if is_localhost and not settings.SCANNER_ALLOW_LOCALHOST:
        raise TargetNotAllowedError("Localhost targets are disabled")

    ips = _resolve_host(hostname) if not _is_private_ip(hostname) else [hostname]
    for ip in ips:
        if _is_private_ip(ip) and not settings.SCANNER_ALLOW_PRIVATE_TARGETS:
            raise TargetNotAllowedError("Private network targets are disabled")

    return url


# Client factory
def build_client(
    *,
    follow_redirects: bool = True,
    verify_tls: bool = True,
) -> httpx.AsyncClient:
    return httpx.AsyncClient(
        timeout=httpx.Timeout(
            settings.SCANNER_REQUEST_TIMEOUT_SECONDS,
            connect=settings.SCANNER_REQUEST_TIMEOUT_SECONDS,
        ),
        follow_redirects=follow_redirects,
        max_redirects=settings.SCANNER_MAX_REDIRECTS,
        verify=verify_tls,
        headers={
            "User-Agent": settings.SCANNER_USER_AGENT,
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "en-US,en;q=0.5",
            "Accept-Encoding": "gzip, deflate, br",
            "Connection": "close",
        },
    )


# Probe
async def probe(
    client: httpx.AsyncClient,
    url: str,
    *,
    method: str = "GET",
    body_snippet_size: int = 5000,
) -> ProbeResponse:
    """
    Perform a single HTTP probe with safety validation and error handling.
    """
    import time

    try:
        validate_target(url)
    except TargetNotAllowedError as exc:
        return ProbeResponse(
            url=url,
            final_url=url,
            status_code=0,
            headers={},
            body_snippet="",
            elapsed_ms=0,
            redirect_chain=[],
            error=str(exc),
        )

    start = time.perf_counter()
    try:
        response = await client.request(method, url)
        elapsed_ms = int((time.perf_counter() - start) * 1000)

        # httpx lowercases header keys
        headers = {k.lower(): v for k, v in response.headers.items()}

        # Read body with a cap to avoid OOM on huge pages
        body = response.text[:body_snippet_size] if response.text else ""

        redirect_chain = [str(r.url) for r in response.history]

        return ProbeResponse(
            url=url,
            final_url=str(response.url),
            status_code=response.status_code,
            headers=headers,
            body_snippet=body,
            elapsed_ms=elapsed_ms,
            redirect_chain=redirect_chain,
        )
    except httpx.TimeoutException:
        return ProbeResponse(
            url=url,
            final_url=url,
            status_code=0,
            headers={},
            body_snippet="",
            elapsed_ms=int((time.perf_counter() - start) * 1000),
            redirect_chain=[],
            error="Request timed out",
        )
    except httpx.TooManyRedirects:
        return ProbeResponse(
            url=url,
            final_url=url,
            status_code=0,
            headers={},
            body_snippet="",
            elapsed_ms=int((time.perf_counter() - start) * 1000),
            redirect_chain=[],
            error="Too many redirects",
        )
    except httpx.RequestError as exc:
        return ProbeResponse(
            url=url,
            final_url=url,
            status_code=0,
            headers={},
            body_snippet="",
            elapsed_ms=int((time.perf_counter() - start) * 1000),
            redirect_chain=[],
            error=f"Request failed: {exc.__class__.__name__}",
        )
    except Exception as exc:
        log.warning("probe_unexpected_error", url=url, error=str(exc))
        return ProbeResponse(
            url=url,
            final_url=url,
            status_code=0,
            headers={},
            body_snippet="",
            elapsed_ms=int((time.perf_counter() - start) * 1000),
            redirect_chain=[],
            error="Unexpected error",
        )


def ensure_reachable(response: ProbeResponse) -> None:
    """Raise TargetUnreachableError if the probe failed at the transport level."""
    if response.error and response.status_code == 0:
        raise TargetUnreachableError(response.error)


__all__ = [
    "ProbeResponse",
    "validate_target",
    "build_client",
    "probe",
    "ensure_reachable",
]