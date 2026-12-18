#!/usr/bin/env bash
# Replay every migration into a fresh local database, as near to the live catalogue as a bare Postgres allows (MC-01).
#
#   PGHOST=<socket dir> PGPORT=<port> PGUSER=postgres supabase/tests/local/replay.sh <db> [extra.sql ...]
#
# Makes <db>, loads bootstrap.sql's roles and auth schema and replay-stubs.sql, then applies every file in
# supabase/migrations/ in order WITHOUT stopping on errors: Lovable's history does not replay cleanly on a bare Postgres
# (tables it had already made, checks written for the live shapes), and each file that fails is listed at the end. Then
# each extra file is applied twice, stopping on the first error. Never point this at the live project.
set -uo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
migrations="$here/../../migrations"
db="${1:?name a database}"; shift

dropdb --if-exists "$db" && createdb "$db" || exit 1
awk '/^CREATE TABLE IF NOT EXISTS public.profiles/{exit} {print}' "$here/bootstrap.sql" | psql -q -X -v ON_ERROR_STOP=1 -d "$db" >/dev/null || exit 1
psql -q -X -v ON_ERROR_STOP=1 -d "$db" -f "$here/replay-stubs.sql" >/dev/null 2>&1 || exit 1
psql -q -X -d "$db" -c "ALTER DATABASE \"$db\" SET search_path = public, extensions" >/dev/null

failed=()
for f in $(ls "$migrations"/*.sql | sort); do
  errors="$(sed -E 's/CREATE EXTENSION IF NOT EXISTS (pg_cron|pg_net|vector)[^;]*;//I; s/vector\(1536\)/vector/g; s/EXTRACT\(EPOCH FROM \(now\(\) - created_at\)\)/0/' "$f" \
    | psql -q -X -v ON_ERROR_STOP=0 -d "$db" 2>&1 | grep -E '(^|: )ERROR' || true)"
  [[ -n "$errors" ]] && failed+=("$(basename "$f")")
done
echo "replayed; ${#failed[@]} historical files did not apply cleanly:"
printf '  %s\n' "${failed[@]}"

for extra in "$@"; do
  for pass in 1 2; do
    echo "== apply $extra (pass $pass)"
    psql -q -X -v ON_ERROR_STOP=1 -d "$db" -f "$extra" 2>&1 | grep -v '^psql:.*NOTICE' || true
    [[ ${PIPESTATUS[0]} -eq 0 ]] || { echo "FAIL: $extra did not apply on pass $pass"; exit 1; }
  done
done
