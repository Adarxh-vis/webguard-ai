"""
Alembic environment — runs migrations against the sync database URL.

Reads DATABASE_SYNC_URL (falls back to DATABASE_URL with driver swap).
Imports all ORM models so autogenerate sees every table.
"""

from __future__ import annotations

import os
import sys
from logging.config import fileConfig
from pathlib import Path

from alembic import context
from sqlalchemy import engine_from_config, pool

# ── Ensure project root on sys.path ─────────
ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

# ── Load app config + models ────────────────
from app.config import settings  # noqa: E402
from app.db.base import Base  # noqa: E402
from app import models  # noqa: F401,E402  (registers all ORM models)

# ── Alembic config ──────────────────────────
config = context.config

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

# ── Determine target metadata ───────────────
target_metadata = Base.metadata


# ─────────────────────────────────────────────
# URL resolution — prefer sync driver for Alembic
# ─────────────────────────────────────────────
def _resolve_url() -> str:
    url = os.environ.get("DATABASE_SYNC_URL") or settings.DATABASE_SYNC_URL
    # If someone passed an async URL, strip the async driver
    return (
        url.replace("postgresql+asyncpg://", "postgresql://")
        .replace("postgresql+psycopg://", "postgresql://")
    )


# ─────────────────────────────────────────────
# Offline mode
# ─────────────────────────────────────────────
def run_migrations_offline() -> None:
    url = _resolve_url()
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        compare_type=True,
        compare_server_default=True,
        include_schemas=False,
    )

    with context.begin_transaction():
        context.run_migrations()


# ─────────────────────────────────────────────
# Online mode
# ─────────────────────────────────────────────
def run_migrations_online() -> None:
    configuration = config.get_section(config.config_ini_section) or {}
    configuration["sqlalchemy.url"] = _resolve_url()

    connectable = engine_from_config(
        configuration,
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
        future=True,
    )

    with connectable.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            compare_type=True,
            compare_server_default=True,
            include_schemas=False,
        )

        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()