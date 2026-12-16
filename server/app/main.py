"""
FastAPI application factory + middleware wiring.

Run in dev:
    uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

Run in prod:
    uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 4

Import discipline: this module imports sub-routers DIRECTLY (not via
`app.api.v1.__init__`) to avoid circular imports.
"""

from __future__ import annotations

import time
import uuid

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app import __version__
from app.config import settings
from app.core.exceptions import AppError
from app.lifespan import lifespan
from app.logging import configure_logging, get_logger, request_id_ctx, user_id_ctx


# Bootstrap logging before anything else
configure_logging()
log = get_logger(__name__)


# OpenAPI metadata
API_DESCRIPTION = """
**WebGuard AI** — Unified Phishing Detection & Vulnerability Audit Platform.

This API powers a full-stack security suite with:

- **Phishing Inspector** — ML-driven URL classification using lexical, domain,
  SSL, and reputation features.
- **Vulnerability Auditor** — Non-destructive OWASP-aligned scanner for headers,
  cookies, CORS, SSL/TLS, and reflection probes.
- **Live Progress** — WebSocket streams for real-time scan updates.
- **Reports** — Export audit results as PDF or JSON.

### Responsible Use

Only scan targets you own or have **explicit written authorization** to test.
Every scan requires an authorization acknowledgment. Private/localhost targets
are blocked by default. All scans are logged.
"""

TAGS_METADATA = [
    {"name": "health", "description": "Liveness, readiness, and dependency status."},
    {"name": "auth", "description": "Registration, login, JWT refresh, profile."},
    {"name": "phishing", "description": "Synchronous URL phishing analysis."},
    {"name": "scans", "description": "Async vulnerability scans + results."},
    {"name": "dashboard", "description": "Aggregated metrics for the UI."},
    {"name": "settings", "description": "User profile, preferences, API keys."},
    {"name": "websocket", "description": "Live scan progress streams."},
]


# Application factory
def create_app() -> FastAPI:
    app = FastAPI(
        title=settings.APP_NAME,
        description=API_DESCRIPTION.strip(),
        version=__version__,
        openapi_tags=TAGS_METADATA,
        docs_url="/docs" if not settings.is_production else None,
        redoc_url="/redoc" if not settings.is_production else None,
        openapi_url="/openapi.json" if not settings.is_production else None,
        lifespan=lifespan,
        contact={
            "name": "WebGuard AI Team",
            "email": "support@webguard.ai",
            "url": "https://webguard.ai",
        },
        license_info={"name": "MIT", "url": "https://opensource.org/licenses/MIT"},
        servers=[{"url": "/", "description": "Current host"}],
    )

    _register_middleware(app)
    _register_exception_handlers(app)
    _register_routes(app)

    if settings.RATE_LIMIT_ENABLED:
        _register_rate_limiter(app)

    return app


# Middleware
def _register_middleware(app: FastAPI) -> None:
    # TrustedHost
    if settings.is_production:
        app.add_middleware(
            TrustedHostMiddleware,
            allowed_hosts=["webguard.ai", "*.webguard.ai", "api.webguard.ai"],
        )

    # CORS
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=settings.CORS_ALLOW_CREDENTIALS,
        allow_methods=settings.cors_methods_list,
        allow_headers=settings.cors_headers_list,
        expose_headers=["X-Request-ID", "X-Process-Time"],
        max_age=3600,
    )

    # GZip
    app.add_middleware(GZipMiddleware, minimum_size=1024)

    # Request ID + timing
    @app.middleware("http")
    async def request_context_middleware(request: Request, call_next):  # type: ignore[no-untyped-def]
        request_id = request.headers.get("X-Request-ID") or str(uuid.uuid4())
        token_rid = request_id_ctx.set(request_id)
        token_uid = user_id_ctx.set(None)

        start = time.perf_counter()
        try:
            response = await call_next(request)
        except Exception:
            duration_ms = round((time.perf_counter() - start) * 1000, 2)
            log.error(
                "request_failed",
                method=request.method,
                path=request.url.path,
                duration_ms=duration_ms,
                exc_info=True,
            )
            raise
        finally:
            request_id_ctx.reset(token_rid)
            user_id_ctx.reset(token_uid)

        duration_ms = round((time.perf_counter() - start) * 1000, 2)
        response.headers["X-Request-ID"] = request_id
        response.headers["X-Process-Time"] = str(duration_ms)

        # OWASP Security Headers Hardening
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["X-XSS-Protection"] = "1; mode=block"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = "geolocation=(), camera=(), microphone=(), payment=()"
        if not request.url.path.startswith(("/docs", "/redoc")):
            response.headers["Content-Security-Policy"] = (
                "default-src 'self'; "
                "img-src 'self' data: https:; "
                "style-src 'self' 'unsafe-inline'; "
                "script-src 'self'; "
                "connect-src 'self' ws: wss:; "
                "frame-ancestors 'none';"
            )

        log.info(
            "request_completed",
            method=request.method,
            path=request.url.path,
            status_code=response.status_code,
            duration_ms=duration_ms,
        )

        return response


# Rate limiter
def _register_rate_limiter(app: FastAPI) -> None:
    try:
        from slowapi.errors import RateLimitExceeded
        from slowapi.middleware import SlowAPIMiddleware

        from app.core.rate_limit import limiter

        app.state.limiter = limiter
        app.add_middleware(SlowAPIMiddleware)

        @app.exception_handler(RateLimitExceeded)
        async def _rate_limit_handler(  # type: ignore[no-untyped-def]
            request: Request, exc: RateLimitExceeded
        ):
            log.warning(
                "rate_limit_exceeded",
                path=request.url.path,
                client=request.client.host if request.client else None,
            )
            return JSONResponse(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                content={
                    "detail": "Too many requests. Please slow down.",
                    "code": "RATE_LIMIT_EXCEEDED",
                },
            )

    except Exception as exc:  # pragma: no cover
        log.warning("rate_limiter_init_failed", error=str(exc))


# Exception handlers
def _register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def _app_error_handler(request: Request, exc: AppError):  # type: ignore[no-untyped-def]
        log.warning(
            "app_error",
            code=exc.code,
            status_code=exc.status_code,
            path=request.url.path,
            message=exc.message,
        )
        return JSONResponse(
            status_code=exc.status_code,
            content=exc.to_dict(),
        )

    @app.exception_handler(RequestValidationError)
    async def _validation_error_handler(  # type: ignore[no-untyped-def]
        request: Request, exc: RequestValidationError
    ):
        errors = [
            {
                "loc": list(err.get("loc", [])),
                "msg": err.get("msg", "Invalid value"),
                "type": err.get("type", "value_error"),
            }
            for err in exc.errors()
        ]
        log.info(
            "validation_error",
            path=request.url.path,
            errors=errors,
        )
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            content={
                "detail": "Validation failed",
                "code": "VALIDATION_ERROR",
                "errors": errors,
            },
        )

    @app.exception_handler(StarletteHTTPException)
    async def _http_exception_handler(  # type: ignore[no-untyped-def]
        request: Request, exc: StarletteHTTPException
    ):
        return JSONResponse(
            status_code=exc.status_code,
            content={
                "detail": exc.detail,
                "code": f"HTTP_{exc.status_code}",
            },
        )

    @app.exception_handler(Exception)
    async def _unhandled_exception_handler(  # type: ignore[no-untyped-def]
        request: Request, exc: Exception
    ):
        log.error(
            "unhandled_exception",
            path=request.url.path,
            method=request.method,
            error=str(exc),
            exc_info=True,
        )
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={
                "detail": "Internal server error",
                "code": "INTERNAL_ERROR",
            },
        )


# Routes
def _register_routes(app: FastAPI) -> None:
    # Import directly — do NOT go through app.api.v1.__init__
    from app.api.v1.admin import router as admin_router
    from app.api.v1.ai import router as ai_router
    from app.api.v1.auth import router as auth_router
    from app.api.v1.dashboard import router as dashboard_router
    from app.api.v1.health import router as health_router
    from app.api.v1.phishing import router as phishing_router
    from app.api.v1.scans import router as scans_router
    from app.api.v1.settings import router as settings_router
    from app.api.v1.ws import router as ws_router

    # API v1
    app.include_router(health_router, prefix="/api/v1", tags=["health"])
    app.include_router(auth_router, prefix="/api/v1/auth", tags=["auth"])
    app.include_router(phishing_router, prefix="/api/v1/phishing", tags=["phishing"])
    app.include_router(scans_router, prefix="/api/v1/scans", tags=["scans"])
    app.include_router(dashboard_router, prefix="/api/v1/dashboard", tags=["dashboard"])
    app.include_router(settings_router, prefix="/api/v1/settings", tags=["settings"])
    app.include_router(admin_router, prefix="/api/v1/admin", tags=["admin"])
    app.include_router(ai_router, prefix="/api/v1/ai", tags=["ai"])

    # WebSocket (no /api prefix)
    app.include_router(ws_router, prefix="/ws", tags=["websocket"])

    @app.get("/", include_in_schema=False)
    async def _root() -> dict[str, str]:
        return {
            "name": settings.APP_NAME,
            "version": __version__,
            "status": "ok",
            "docs": "/docs" if not settings.is_production else "disabled",
        }


# Module-level app instance (imported by Uvicorn)
app = create_app()


__all__ = ["app", "create_app"]