#!/usr/bin/env bash
# Compressed PostgreSQL backup with 14-day retention. Schedule with cron.
set -euo pipefail
cd "$(dirname "$0")/.."
set -a; [ -f .env ] && . ./.env; set +a
mkdir -p backups
FILE="backups/app_db_$(date +%Y%m%d_%H%M%S).sql.gz"
pg_dump "${DATABASE_URL}" | gzip > "$FILE"
find backups -name 'app_db_*.sql.gz' -mtime +14 -delete
echo "Backup written to $FILE"
