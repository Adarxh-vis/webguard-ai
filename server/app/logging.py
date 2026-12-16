"""
Structured logging configuration via structlog.

- Development: colorized, human-readable console output
- Production: JSON lines for log aggregation (Loki, Datadog, CloudWatch)
- Automatically injects request_id, user_id when available (via contextvars)
"""

from __future__ import annotations

import logging
import sys
from contextvars import ContextVar
from typing import Any

import structlog
from structlog.types import EventDict, Processor

from app.config import settings


# Context variables — bound per-request
request_id_ctx: ContextVar[str | None] = ContextVar("request_id", default=None)
user_id_ctx: ContextVar[str | None] = ContextVar("user_id", default=None)
scan_id_ctx: ContextVar[str | None] = ContextVar("scan_id", default=None)


# Custom processors
def add_request_context(
    _logger: Any, _method_name: str, event_dict: EventDict
) -> EventDict:
    """Inject request-scoped context values if set."""
    rid = request_id_ctx.get()
    uid = user_id_ctx.get()
    sid = scan_id_ctx.get()

    if rid is not None:
        event_dict.setdefault("request_id", rid)
    if uid is not None:
        event_dict.setdefault("user_id", uid)
    if sid is not None:
        event_dict.setdefault("scan_id", sid)

    return event_dict


def add_app_metadata(
    _logger: Any, _method_name: str, event_dict: EventDict
) -> EventDict:
    """Add app name, version, and environment to every log entry."""
    event_dict.setdefault("app", settings.APP_NAME)
    event_dict.setdefault("version", settings.APP_VERSION)
    event_dict.setdefault("env", settings.ENVIRONMENT)
    return event_dict


def drop_color_message_key(
    _logger: Any, _method_name: str, event_dict: EventDict
) -> EventDict:
    """Uvicorn injects `color_message` — drop it in JSON output."""
    event_dict.pop("color_message", None)
    return event_dict


def rename_event_key(
    _logger: Any, _method_name: str, event_dict: EventDict
) -> EventDict:
    """Rename `event` → `message` for log viewer compatibility."""
    if "event" in event_dict:
        event_dict["message"] = event_dict.pop("event")
    return event_dict


# Shared processors
SHARED_PROCESSORS: list[Processor] = [
    structlog.contextvars.merge_contextvars,
    structlog.stdlib.add_log_level,
    structlog.stdlib.add_logger_name,
    structlog.processors.TimeStamper(fmt="iso", utc=True),
    add_request_context,
    add_app_metadata,
    structlog.processors.StackInfoRenderer(),
    structlog.processors.format_exc_info,
    structlog.processors.UnicodeDecoder(),
]


# Configure structlog
def configure_logging() -> None:
    """Set up structlog + stdlib logging bridge. Idempotent."""

    is_dev = settings.is_development or settings.is_test
    log_level = getattr(logging, settings.LOG_LEVEL, logging.INFO)

    # Renderer: pretty console in dev, JSON in prod
    if is_dev:
        renderer: Processor = structlog.dev.ConsoleRenderer(
            colors=True,
            exception_formatter=structlog.dev.plain_traceback,
        )
    else:
        renderer = structlog.processors.JSONRenderer(sort_keys=True)

    structlog.configure(
        processors=[
            *SHARED_PROCESSORS,
            drop_color_message_key,
            rename_event_key,
            renderer,
        ],
        wrapper_class=structlog.make_filtering_bound_logger(log_level),
        context_class=dict,
        logger_factory=structlog.stdlib.LoggerFactory(),
        cache_logger_on_first_use=True,
    )

    # Bridge stdlib logging → structlog so third-party libs (uvicorn, sqlalchemy)
    # still emit structured logs.
    _configure_stdlib_logging(log_level, renderer)


def _configure_stdlib_logging(log_level: int, renderer: Processor) -> None:
    """Route stdlib log records through structlog."""
    formatter = structlog.stdlib.ProcessorFormatter(
        foreign_pre_chain=SHARED_PROCESSORS,
        processors=[
            structlog.stdlib.ProcessorFormatter.remove_processors_meta,
            drop_color_message_key,
            rename_event_key,
            renderer,
        ],
    )

    handler = logging.StreamHandler(sys.stdout)
    handler.setFormatter(formatter)

    root = logging.getLogger()
    root.handlers.clear()
    root.addHandler(handler)
    root.setLevel(log_level)

    # Silence noisy loggers
    noisy = [
        "uvicorn.access",
        "uvicorn.error",
        "sqlalchemy.engine.Engine",
        "sqlalchemy.pool",
        "httpx",
        "httpcore",
        "urllib3",
        "whois",
        "celery.utils.functional",
        "python_multipart",
    ]
    for name in noisy:
        logging.getLogger(name).setLevel(logging.WARNING)

    # SQLAlchemy echo is handled by its own setting; don't double-log
    if settings.DATABASE_ECHO:
        logging.getLogger("sqlalchemy.engine.Engine").setLevel(logging.INFO)


# Accessor
def get_logger(name: str | None = None) -> structlog.stdlib.BoundLogger:
    """Get a structlog logger bound to the given module name."""
    return structlog.get_logger(name) if name else structlog.get_logger()


__all__ = [
    "configure_logging",
    "get_logger",
    "request_id_ctx",
    "user_id_ctx",
    "scan_id_ctx",
]