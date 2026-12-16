#!/bin/bash
set -e

# Wait for Redis and Postgres readiness
if [ -n "$REDIS_URL" ]; then
    echo "Waiting for Redis connection..."
    python -c "
import sys, time
from redis import Redis
redis_url = '${REDIS_URL}'
for i in range(30):
    try:
        r = Redis.from_url(redis_url)
        if r.ping():
            print('Redis is ready!')
            sys.exit(0)
    except Exception as e:
        time.sleep(1)
print('Redis connection timed out')
sys.exit(1)
"
fi

exec "$@"
