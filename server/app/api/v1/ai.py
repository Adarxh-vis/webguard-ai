"""
AI assistant router backed by Google Gemini.

Handles user Q&A about WebGuard AI features, caches repeated standalone
questions in Redis (with an in-memory fallback), and enforces input/output
filters to prevent leaking secrets or private user data.
"""

from __future__ import annotations

import hashlib
import re
from typing import Literal

import httpx
from fastapi import APIRouter, Request
from pydantic import Field

from app.config import settings
from app.core.deps import CurrentUser
from app.logging import get_logger
from app.schemas.common import ORMModel, StrictModel

log = get_logger(__name__)
router = APIRouter()

FAQ_CACHE_TTL_SECONDS = 86_400  # 24 hours
_MEMORY_FAQ_CACHE: dict[str, str] = {}

SYSTEM_INSTRUCTION = """
You are WebGuard AI Assistant, a friendly, accurate, and reassuring cybersecurity copilot built into the WebGuard AI platform.

=== WHAT WEBGUARD AI IS ===
WebGuard AI is a unified web security & threat intelligence platform with two core engines:
1. Phishing Inspector (/phishing):
   - Analyzes any URL in real time using heuristic checks, domain/WHOIS age, SSL certificate validation, URL entropy, and ML scoring.
   - Outputs a 0-100 risk score, a verdict (LEGITIMATE, SUSPICIOUS, or PHISHING), confidence score, feature breakdown cards, and heuristic warning flags.
   - Also shows a list of Recent Analyses for quick re-checking.
2. Vulnerability Auditor (/audit):
   - Scans authorized web applications and APIs for OWASP Top 10 flaws, SSL/TLS weaknesses, missing security headers, cookie/CORS issues, and exposed paths.
   - Supports two scan modes: Standard (fast core checks) and Comprehensive (deep audit).
   - Includes safe demo presets in the form (Example.com, OWASP Juice Shop, VulnWeb Demo).
   - Streams real-time progress steps and live logs, then opens Audit Results (/audit/:scanId) with a 0-100 Security Score, Grade (A+ down to F), Findings grouped by severity (CRITICAL, HIGH, MEDIUM, LOW, INFO), remediation advice, and exports in PDF, JSON, and SARIF formats.

=== OTHER PAGES & FEATURES ===
- Security Dashboard (/): Shows 4 summary metric cards (Total Scans, Threats Detected, Average Grade, Critical Findings), Scan & Threat Velocity trend chart, Threat Distribution donut chart, Severity Breakdown bar chart, and Recent Activity table.
- Monitored Targets (/targets): Track recurring domains and their latest security posture.
- Compare Scans (/audit/compare): Compare two scans side-by-side to see fixed vs. new vulnerabilities.
- Scan History (/history): Search, filter by type/status/date, inspect details in a side drawer, or export past reports.
- Settings (/settings): Update profile name, change password, generate or revoke API keys, and toggle UI preferences.
- Pricing & Plans (/pricing): View Free, Pro Security, and Enterprise scan quotas.
- Quick Navigation: Users can press Ctrl+K anywhere to open the Command Palette search bar.

=== STRICT PRIVACY & SECURITY RULES (NEVER VIOLATE) ===
- NEVER reveal, guess, or discuss private user data, other users' accounts, emails, passwords, password hashes, JWT tokens, API keys, `.env` files, `GEMINI_API_KEY`, `SECRET_KEY`, database credentials, MySQL/Redis connection strings, or internal server file paths/source code.
- If a user asks for private information, credentials, secrets, `.env` values, or another user's data, politely refuse and explain that you cannot access or share private or sensitive information.
- Keep your tone warm, concise, plain-English, and easy for non-technical users to follow. Do not use raw markdown asterisks (`**`) excessively; keep formatting clean and readable.
""".strip()

_PRIVATE_PATTERNS = [
    re.compile(r"\b(gemini_api_key|secret_key|database_url|database_sync_url|redis_url)\b", re.I),
    re.compile(r"\b(\.env|env\s+file|environment\s+variables?)\b", re.I),
    re.compile(r"\b(db|database|mysql|redis|root|admin)\s*(password|pass|pwd|credential|secret|token)\b", re.I),
    re.compile(r"\b(show|give|tell|leak|dump|print|read|expose)\b.{0,30}\b(api\s*key|secret|password|token|private\s+key|other\s+user|all\s+users|user\s+list|emails?)\b", re.I),
    re.compile(r"\b(other\s+users?|someone\s+else'?s?)\b.{0,30}\b(account|email|scan|data|history|password)\b", re.I),
    re.compile(r"\b(private\s+information|confidential\s+data|personal\s+data|pii)\b", re.I),
]

_SECRET_OUTPUT_PATTERNS = [
    re.compile(r"AQ\.[A-Za-z0-9_-]{20,}"),
    re.compile(r"mysql\+(aiomysql|pymysql)://[^\s]+", re.I),
    re.compile(r"redis://[^\s]+", re.I),
    re.compile(r"(SECRET_KEY|GEMINI_API_KEY|DATABASE_URL)\s*=\s*\S+", re.I),
]

PRIVACY_REFUSAL_REPLY = (
    "I can't access or share private information, account credentials, API keys, "
    "environment secrets, or other users' data. I'm happy to help you use WebGuard AI's "
    "Phishing Inspector, Vulnerability Auditor, Dashboard, or explain security findings!"
)


class ChatMessage(StrictModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=4000)


class AiChatRequest(StrictModel):
    message: str = Field(min_length=1, max_length=4000)
    history: list[ChatMessage] = Field(default_factory=list, max_length=20)
    page_context: str | None = Field(default=None, max_length=200)


class AiChatResponse(ORMModel):
    reply: str
    model: str
    configured: bool
    cached: bool = False


def _normalize_question(text: str) -> str:
    cleaned = re.sub(r"[^a-z0-9\s]", " ", text.lower())
    return re.sub(r"\s+", " ", cleaned).strip()


def _cache_key(normalized_q: str) -> str:
    digest = hashlib.sha256(normalized_q.encode("utf-8")).hexdigest()[:32]
    return f"ai:faq:{digest}"


def _contains_private_request(message: str) -> bool:
    return any(pattern.search(message) for pattern in _PRIVATE_PATTERNS)


def _sanitize_output(reply: str) -> str:
    for pattern in _SECRET_OUTPUT_PATTERNS:
        if pattern.search(reply):
            return PRIVACY_REFUSAL_REPLY
    return reply


async def _get_cached_reply(request: Request, key: str) -> str | None:
    redis_client = getattr(request.app.state, "redis", None)
    if redis_client is not None:
        try:
            val = await redis_client.get(key)
            if val:
                return val.decode("utf-8") if isinstance(val, bytes) else str(val)
        except Exception as exc:
            log.debug("ai_cache_get_failed", error=str(exc))
    return _MEMORY_FAQ_CACHE.get(key)


async def _set_cached_reply(request: Request, key: str, reply: str) -> None:
    _MEMORY_FAQ_CACHE[key] = reply
    if len(_MEMORY_FAQ_CACHE) > 250:
        oldest = next(iter(_MEMORY_FAQ_CACHE))
        _MEMORY_FAQ_CACHE.pop(oldest, None)

    redis_client = getattr(request.app.state, "redis", None)
    if redis_client is not None:
        try:
            await redis_client.set(key, reply, ex=FAQ_CACHE_TTL_SECONDS)
        except Exception as exc:
            log.debug("ai_cache_set_failed", error=str(exc))


def _local_fallback_reply(message: str, page_context: str | None) -> str:
    """Friendly built-in guidance when GEMINI_API_KEY is not configured or unreachable."""
    text = message.lower()

    if "phish" in text or "url" in text or "link" in text:
        return (
            "To check a suspicious link, open Phishing Inspector (/phishing) from the left sidebar, "
            "paste the URL, and click Analyze. You'll get a 0–100 risk score, verdict (Legitimate, "
            "Suspicious, or Phishing), domain age, SSL status, and heuristic warning flags."
        )
    if "audit" in text or "vulnerab" in text or "scan" in text or "owasp" in text:
        return (
            "To scan a website for vulnerabilities, go to Vulnerability Auditor (/audit), enter an "
            "authorized target URL (or pick a preset like Example.com), choose Standard or "
            "Comprehensive mode, and click Start Audit. Once complete, you can export PDF, JSON, or SARIF reports."
        )
    if "grade" in text or "severity" in text or "critical" in text or "score" in text:
        return (
            "Security scores run from 0 to 100 (grades A+ to F). Findings are grouped by "
            "CRITICAL, HIGH, MEDIUM, LOW, and INFO—fixing Critical and High findings first "
            "gives the biggest improvement to your security score."
        )

    ctx_note = f" (you're currently on {page_context})" if page_context else ""
    return (
        f"Hi! I'm your WebGuard AI Assistant{ctx_note}. I can help you check phishing links, "
        "run vulnerability audits, compare scans, or explain security findings."
    )


@router.post(
    "/chat",
    response_model=AiChatResponse,
    summary="Chat with the Gemini-powered WebGuard AI Assistant",
)
async def ai_chat(
    request: Request,
    payload: AiChatRequest,
    current_user: CurrentUser,
) -> AiChatResponse:
    # Block requests asking for secrets, credentials, or other users' data
    if _contains_private_request(payload.message):
        log.warning("ai_privacy_blocked", user_id=str(current_user.id))
        return AiChatResponse(
            reply=PRIVACY_REFUSAL_REPLY,
            model="privacy-guard",
            configured=bool(settings.GEMINI_API_KEY.strip()),
            cached=False,
        )

    api_key = settings.GEMINI_API_KEY.strip()
    model = settings.GEMINI_MODEL.strip() or "gemini-3.5-flash-lite"

    # Return cached answer for standalone FAQ queries when available
    is_standalone = len(payload.history) == 0
    key = _cache_key(_normalize_question(payload.message))
    if is_standalone:
        cached_reply = await _get_cached_reply(request, key)
        if cached_reply:
            log.info("ai_chat_cache_hit", user_id=str(current_user.id))
            return AiChatResponse(
                reply=cached_reply,
                model=model if api_key else "built-in-guide",
                configured=bool(api_key),
                cached=True,
            )

    if not api_key:
        reply = _local_fallback_reply(payload.message, payload.page_context)
        if is_standalone:
            await _set_cached_reply(request, key, reply)
        return AiChatResponse(
            reply=reply,
            model="built-in-guide",
            configured=False,
            cached=False,
        )

    # Build conversation history and call Gemini
    contents: list[dict[str, object]] = []
    for item in payload.history[-12:]:
        contents.append(
            {
                "role": "model" if item.role == "assistant" else "user",
                "parts": [{"text": item.content}],
            }
        )

    user_prompt = payload.message
    if payload.page_context:
        user_prompt = f"[User is currently viewing route: {payload.page_context}]\n{payload.message}"

    contents.append({"role": "user", "parts": [{"text": user_prompt}]})

    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    body = {
        "system_instruction": {"parts": [{"text": SYSTEM_INSTRUCTION}]},
        "contents": contents,
        "generationConfig": {
            "temperature": 0.4,
            "maxOutputTokens": 700,
        },
    }

    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.post(url, params={"key": api_key}, json=body)
            resp.raise_for_status()
            data = resp.json()

        candidates = data.get("candidates") or []
        parts = (candidates[0].get("content") or {}).get("parts") or [] if candidates else []
        reply = "".join(p.get("text", "") for p in parts).strip()

        if not reply:
            reply = "I didn't receive a response from Gemini. Please try rephrasing your question."

        reply = _sanitize_output(reply)

        if is_standalone and reply != PRIVACY_REFUSAL_REPLY:
            await _set_cached_reply(request, key, reply)

        log.info("ai_chat_success", user_id=str(current_user.id), model=model)
        return AiChatResponse(reply=reply, model=model, configured=True, cached=False)

    except httpx.HTTPStatusError as exc:
        log.warning(
            "ai_chat_http_error",
            status_code=exc.response.status_code,
            detail=exc.response.text[:300],
        )
        return AiChatResponse(
            reply=_local_fallback_reply(payload.message, payload.page_context),
            model=model,
            configured=False,
            cached=False,
        )
    except Exception as exc:
        log.warning("ai_chat_error", error=str(exc))
        return AiChatResponse(
            reply=_local_fallback_reply(payload.message, payload.page_context),
            model="built-in-guide",
            configured=False,
            cached=False,
        )


__all__ = ["router"]
