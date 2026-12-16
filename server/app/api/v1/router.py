"""
Aggregated API v1 router.

Mounts every sub-router under `/api/v1`. WebSocket routes are registered
separately in `main.py` under `/ws`.
"""

from __future__ import annotations

from fastapi import APIRouter

from app.api.v1.admin import router as admin_router
from app.api.v1.ai import router as ai_router
from app.api.v1.auth import router as auth_router
from app.api.v1.dashboard import router as dashboard_router
from app.api.v1.health import router as health_router
from app.api.v1.phishing import router as phishing_router
from app.api.v1.scans import router as scans_router
from app.api.v1.settings import router as settings_router


api_router = APIRouter()


# Health (no prefix)
api_router.include_router(health_router)


# Feature routers
api_router.include_router(auth_router, prefix="/auth", tags=["auth"])
api_router.include_router(phishing_router, prefix="/phishing", tags=["phishing"])
api_router.include_router(scans_router, prefix="/scans", tags=["scans"])
api_router.include_router(dashboard_router, prefix="/dashboard", tags=["dashboard"])
api_router.include_router(settings_router, prefix="/settings", tags=["settings"])
api_router.include_router(admin_router, prefix="/admin", tags=["admin"])
api_router.include_router(ai_router, prefix="/ai", tags=["ai"])


__all__ = ["api_router"]