#!/usr/bin/env bash
# Daily PostgreSQL backup (Phase 10, task 10.6). Read-only on the database.
#
#   DATABASE_URL=postgresql://user:pass@host:5432/codekids \
#   BACKUP_DIR=/var/backups/codekids KEEP_DAYS=14 ./deploy/backup.sh
#
# - Custom-format dump (pg_dump -Fc): compressed, restorable table by table with pg_restore.
# - File is created with mode 600 (it contains student data); a .sha256 file is written next to it.
# - Files older than KEEP_DAYS are removed from BACKUP_DIR (only files this script names).
# - The URL is converted to PG* environment variables (deploy/pg-env.sh), so the password never
#   appears in the process list or in output.
# Exit code is non-zero on any failure, so cron/systemd can alert.
set -euo pipefail
umask 077

: "${DATABASE_URL:?DATABASE_URL is required}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
KEEP_DAYS="${KEEP_DAYS:-14}"
case "$KEEP_DAYS" in '' | *[!0-9]*) echo "KEEP_DAYS must be a whole number" >&2; exit 2 ;; esac

mkdir -p "$BACKUP_DIR"
stamp="$(date -u +%Y%m%dT%H%M%SZ)"
file="$BACKUP_DIR/codekids-$stamp.dump"

# shellcheck source=pg-env.sh
. "$(dirname "${BASH_SOURCE[0]}")/pg-env.sh"
pg_env_from_url "$DATABASE_URL"
export PGCONNECT_TIMEOUT=15
pg_dump --no-password --format=custom --no-owner --no-privileges --file="$file.partial"
mv "$file.partial" "$file"
(cd "$BACKUP_DIR" && sha256sum "$(basename "$file")" > "$(basename "$file").sha256")

# Retention: dumps and checksums created by this script only.
find "$BACKUP_DIR" -maxdepth 1 -type f \( -name 'codekids-*.dump' -o -name 'codekids-*.dump.sha256' \) -mtime +"$KEEP_DAYS" -delete

size="$(wc -c < "$file" | tr -d ' ')"
echo "backup ok: $file ($size bytes)"
