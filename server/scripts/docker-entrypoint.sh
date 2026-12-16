#!/bin/bash
set -e

# Wait for Postgres if DATABASE_URL is set
if [ -n "$DATABASE_URL" ]; then
    echo "Waiting for database connection..."
    python -c "
import sys, time, urllib.parse
from sqlalchemy import create_engine
url = '${DATABASE_SYNC_URL:-$DATABASE_URL}'.replace('+asyncpg', '')
for i in range(30):
    try:
        engine = create_engine(url)
        with engine.connect() as conn:
            print('Database is ready!')
            sys.exit(0)
    except Exception as e:
        time.sleep(1)
print('Database connection timed out')
sys.exit(1)
"
fi

# Apply database migrations if in runtime mode
if [ "$AUTO_MIGRATE" = "true" ] || [ "$ENVIRONMENT" = "production" ]; then
    echo "Applying database migrations..."
    alembic upgrade head
fi

exec "$@"
