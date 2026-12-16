"""
WebGuard AI — Backend application package.

This package exposes the FastAPI application via `app.main:app`.
Modules are organized by concern:

    app.api         — HTTP + WebSocket routes
    app.core        — Security, dependencies, exceptions
    app.db          — Database engine, session, base
    app.engines     — Phishing + vulnerability scanning engines
    app.models      — SQLAlchemy ORM models
    app.schemas     — Pydantic request/response schemas
    app.services    — Business logic orchestrators
    app.tasks       — Celery tasks + progress pub/sub
"""

__version__ = "0.1.0"
__app_name__ = "WebGuard AI"
__author__ = "WebGuard AI Team"
__license__ = "MIT"

__all__ = [
    "__version__",
    "__app_name__",
    "__author__",
    "__license__",
]