"""
Celery application instance + configuration.

Auto-discovers tasks in `app.tasks.*`, wires Redis as broker and result
backend, and enables late acknowledgment for at-least-once delivery.
"""

from __future__ import annotations

from celery import Celery
from celery.signals import after_setup_logger, after_setup_task_logger

from app.config import settings


# Celery app
celery_app = Celery(
    "webguard",
    broker=settings.REDIS_BROKER_URL,
    backend=settings.REDIS_RESULT_BACKEND,
    include=[
        "app.tasks.scan_tasks",
    ],
)


# Configuration
celery_app.conf.update(
    # Serialization
    task_serializer="json",
    result_serializer="json",
    accept_content=["json"],
    timezone="UTC",
    enable_utc=True,

    # Task behavior
    task_acks_late=settings.CELERY_TASK_ACKS_LATE,
    task_reject_on_worker_lost=True,
    task_track_started=True,
    task_time_limit=settings.CELERY_TASK_TIME_LIMIT,
    task_soft_time_limit=settings.CELERY_TASK_SOFT_TIME_LIMIT,
    task_default_retry_delay=5,
    task_max_retries=2,
    task_default_queue="default",
    task_queues={
        "default": {"exchange": "default", "routing_key": "default"},
        "audit": {"exchange": "audit", "routing_key": "audit"},
        "phishing": {"exchange": "phishing", "routing_key": "phishing"},
        "reports": {"exchange": "reports", "routing_key": "reports"},
    },
    task_routes={
        "app.tasks.scan_tasks.run_audit_task": {"queue": "audit"},
        "app.tasks.scan_tasks.analyze_phishing_task": {"queue": "phishing"},
        "app.tasks.scan_tasks.generate_report_task": {"queue": "reports"},
    },

    # Worker behavior
    worker_prefetch_multiplier=1,
    worker_max_tasks_per_child=200,
    worker_disable_rate_limits=False,
    worker_send_task_events=True,

    # Results
    result_expires=settings.CELERY_RESULT_EXPIRES,
    result_extended=True,
    result_backend_transport_options={
        "retry_policy": {"timeout": 5.0},
    },

    # Broker
    broker_connection_retry_on_startup=True,
    broker_connection_retry=True,
    broker_connection_max_retries=10,
    broker_transport_options={
        "visibility_timeout": 3600,
    },

    # Events / monitoring
    task_send_sent_event=True,
)


# Logging — route Celery logs through structlog
@after_setup_logger.connect
def _configure_celery_logger(**_: object) -> None:
    from app.logging import configure_logging

    configure_logging()


@after_setup_task_logger.connect
def _configure_task_logger(**_: object) -> None:
    from app.logging import configure_logging

    configure_logging()


__all__ = ["celery_app"]