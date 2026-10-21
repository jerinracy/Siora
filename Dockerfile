# syntax=docker/dockerfile:1
# ---------------------------------------------------------------------------
# Siora API - FastAPI + Celery worker + Alembic migrations
#
# Build context is ./Backend (see compose.yaml); this Dockerfile lives at the
# repo root. Multi-stage: dependencies are installed once in the builder and
# copied into a clean slim runtime, so no compiler ships to production.
# ---------------------------------------------------------------------------

# ---------- Stage 1: install dependencies into a self-contained prefix ----------
FROM python:3.12-slim AS builder

ENV PIP_DISABLE_PIP_VERSION_CHECK=1 \
    PIP_NO_CACHE_DIR=1 \
    PYTHONDONTWRITEBYTECODE=1

# Build tooling exists only in this stage and is discarded afterwards.
RUN apt-get update \
 && apt-get install -y --no-install-recommends build-essential \
 && rm -rf /var/lib/apt/lists/*

COPY requirements.txt /tmp/requirements.txt

# All pinned dependencies publish manylinux wheels, so nothing compiles.
RUN pip install --prefix=/opt/deps --only-binary=:all: -r /tmp/requirements.txt

# ---------- Stage 2: runtime ----------
FROM python:3.12-slim AS runtime

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PYTHONPATH=/opt/deps/lib/python3.12/site-packages \
    PATH=/opt/deps/bin:$PATH \
    MEDIA_DIR=/app/media

# libpq5 backs psycopg at runtime; curl drives the container healthcheck.
RUN apt-get update \
 && apt-get install -y --no-install-recommends libpq5 curl \
 && rm -rf /var/lib/apt/lists/*

COPY --from=builder /opt/deps /opt/deps

WORKDIR /app

# Application code only. Backend/.dockerignore keeps .env, media/, venv/,
# caches and local databases out of the build context.
COPY alembic.ini ./
COPY alembic ./alembic
COPY app ./app
COPY requirements.txt ./

# Unprivileged runtime user. /app/media is where the media volume is mounted.
RUN useradd --create-home --uid 10001 siora \
 && mkdir -p /app/media \
 && chown -R siora:siora /app \
 && chmod -R a+rX /opt/deps

USER siora

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD curl -fsS http://127.0.0.1:8000/health || exit 1

# Overridden per service in compose.yaml:
#   api     -> uvicorn app.main:app
#   worker  -> celery -A app.core.celery_app.celery_app worker
#   migrate -> alembic upgrade head
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]