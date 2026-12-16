"""
Celery tasks package.

The `celery_app` instance is the only eager import — tasks are discovered
by Celery's autodiscovery via the `include` list in `celery_app.py`.
"""

from app.tasks.celery_app import celery_app

__all__ = ["celery_app"]