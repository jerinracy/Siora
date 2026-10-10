"""Celery app for background jobs.

Worker (from the Backend directory, venv active):

    celery -A app.core.celery_app.celery_app worker --loglevel=info
"""

from celery import Celery

from app.core.config import settings

celery_app = Celery(
    "siora",
    broker=settings.redis_url,
    include=["app.modules.auth.tasks"],
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
    task_ignore_result=True,
)
