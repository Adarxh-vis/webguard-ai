# ═════════════════════════════════════════════════════════════
# WebGuard AI — API Dockerfile
# Multi-stage build: builder → runtime
# ═════════════════════════════════════════════════════════════

# ─────────────────────────────────────────────
# Stage 1: Builder — compile deps, no runtime cruft
# ─────────────────────────────────────────────
FROM python:3.11-slim-bookworm AS builder

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

# Build-time system deps
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    gcc \
    g++ \
    libpq-dev \
    libffi-dev \
    libssl-dev \
    libxml2-dev \
    libxslt1-dev \
    zlib1g-dev \
    curl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install Python deps into an isolated venv we can copy later
RUN python -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"

COPY requirements.txt ./
RUN pip install --upgrade pip setuptools wheel && \
    pip install -r requirements.txt

# ─────────────────────────────────────────────
# Stage 2: Runtime — slim image with only what's needed
# ─────────────────────────────────────────────
FROM python:3.11-slim-bookworm AS runtime

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PYTHONPATH=/app \
    PATH="/opt/venv/bin:$PATH" \
    APP_HOME=/app

# Runtime system deps only
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    libpq5 \
    libxml2 \
    libxslt1.1 \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && update-ca-certificates

# Create non-root user
RUN groupadd --gid 1000 webguard && \
    useradd --uid 1000 --gid webguard --shell /bin/bash --create-home webguard

WORKDIR /app

# Copy venv from builder
COPY --from=builder /opt/venv /opt/venv

# Copy application code
COPY --chown=webguard:webguard app ./app
COPY --chown=webguard:webguard alembic ./alembic
COPY --chown=webguard:webguard alembic.ini ./alembic.ini
COPY --chown=webguard:webguard scripts ./scripts
COPY --chown=webguard:webguard models ./models

# Create writable dirs for the non-root user
RUN mkdir -p /app/reports /app/logs /app/tmp && \
    chown -R webguard:webguard /app

# Drop privileges
USER webguard

EXPOSE 8000

# Healthcheck — FastAPI exposes /api/v1/health
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD curl -fsS http://localhost:8000/api/v1/health || exit 1

# Entrypoint script handles migrations + graceful shutdown
COPY --chown=webguard:webguard scripts/docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh

ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]

# Default command — overridden in dev for --reload
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "2", "--proxy-headers", "--forwarded-allow-ips", "*"]
