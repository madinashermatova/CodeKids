#!/usr/bin/env bash
# Restore a backup into a NEW database (Phase 10, task 10.6). Never overwrites an existing database.
#
#   ADMIN_DATABASE_URL=postgresql://user:pass@host:5432/postgres \
#   ./deploy/restore.sh /var/backups/codekids/codekids-20261217T020000Z.dump codekids_restored
#
# Steps: verify checksum -> create the new database -> pg_restore -> print row counts.
# To replace production: restore into a new name, check the counts, stop the API, then rename
# databases (see docs/DEPLOYMENT.md). The user needs CREATEDB.
set -euo pipefail
umask 077

dump="${1:?usage: restore.sh <dump-file> <new-database-name>}"
target="${2:?usage: restore.sh <dump-file> <new-database-name>}"
: "${ADMIN_DATABASE_URL:?ADMIN_DATABASE_URL (connection to the maintenance database, e.g. .../postgres) is required}"

[[ "$target" =~ ^[A-Za-z0-9_]+$ ]] || { echo "database name may contain only letters, digits and _" >&2; exit 2; }
[[ -f "$dump" ]] || { echo "dump file not found: $dump" >&2; exit 2; }

if [[ -f "$dump.sha256" ]]; then
  (cd "$(dirname "$dump")" && sha256sum --check --status "$(basename "$dump").sha256") || { echo "checksum mismatch: the backup is damaged" >&2; exit 1; }
  echo "checksum ok"
else
  echo "warning: no .sha256 file next to the dump; skipping checksum" >&2
fi

. "$(dirname "${BASH_SOURCE[0]}")/pg-env.sh"
export PGCONNECT_TIMEOUT=15
pg_env_from_url "$ADMIN_DATABASE_URL"
exists="$(psql --no-password --no-psqlrc --tuples-only --no-align --command "SELECT 1 FROM pg_database WHERE datname = '$target'")"
[[ -z "$exists" ]] || { echo "database '$target' already exists; refusing to overwrite it" >&2; exit 1; }

psql --no-password --no-psqlrc --quiet --command "CREATE DATABASE \"$target\""

# Same server and credentials, different database.
pg_env_from_url "$ADMIN_DATABASE_URL" "$target"
pg_restore --no-password --no-owner --no-privileges --exit-on-error --dbname="$PGDATABASE" "$dump"

echo "restored into '$target'. Exact row counts:"
psql --no-password --no-psqlrc --tuples-only --no-align --quiet <<'SQL'
SELECT format('SELECT %L || '' = '' || count(*) FROM %I', tablename, tablename)
FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename
\gexec
SQL
