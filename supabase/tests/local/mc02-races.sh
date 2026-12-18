#!/usr/bin/env bash
# MC-02: the races the import functions close, in two real sessions at once.
#
#   PGHOST=<socket dir> PGPORT=<port> PGUSER=postgres supabase/tests/local/mc02-races.sh <db>
#
# <db> is a local replay with 20261225120000_mc02_imports_that_hold.sql applied (supabase/tests/local/replay.sh). Never
# point this at the live project. It makes its own builder, and removes them at the end.
#
#   1. Two appends that each fit and together pass the 400,000-character ceiling: one is stored, the other refused.
#   2. An append that lands while a finish seals: the seal waits for it and counts it.
#   3. Two finishes at once: one takes the lease, the other is told the import is busy.
#   4. Deleting the builder's account still removes their imports (the guard lets the cascade through).
set -euo pipefail
db="${1:?name a database}"
uid="e0000000-0000-4000-8000-0000000000ee"
fail=0

as_builder() {
  # One psql session as the builder's connector, as PostgREST would run it.
  psql -X -q -t -A -v ON_ERROR_STOP=1 -d "$db" <<SQL
SET ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"$uid","role":"authenticated","aud":"authenticated","client_id":"race-client","iat":$(($(date +%s) - 60))}', false) \g /dev/null
$1
SQL
}

check() {
  if [[ "$1" == "$2" ]]; then echo "ok  $3"; else echo "FAILED: $3 (expected '$2', got '$1')"; fail=1; fi
}

psql -X -q -v ON_ERROR_STOP=1 -d "$db" <<SQL >/dev/null
DELETE FROM auth.users WHERE id = '$uid';
INSERT INTO auth.users (id, email, invited_at) VALUES ('$uid', 'mc02race@example.com', now());
INSERT INTO public.profiles (id, username) VALUES ('$uid', 'mc02_race') ON CONFLICT (id) DO NOTHING;
SQL

hash() { printf "%s" "$1" | sha256sum | cut -c1-64; }

# --- 1. two appends past the ceiling ----------------------------------------------------------------------------
imp="$(as_builder "SELECT public.import_begin('claude') ->> 'id';")"
as_builder "SELECT count(*) FROM (SELECT public.import_append('$imp', s, encode(sha256(convert_to('c' || s, 'UTF8')), 'hex'), encode(sha256(convert_to('c' || s, 'UTF8')), 'hex'), 38000, 38000) FROM generate_series(1, 10) s) q;" >/dev/null
# 380,000 stored. Each of these brings it to 400,000; both together would be 420,000.
( as_builder "BEGIN; SELECT public.import_append('$imp', 11, '$(hash a11)', '$(hash a11)', 20000, 20000); SELECT pg_sleep(1.5); COMMIT;" >/dev/null 2>&1; echo $? > /tmp/mc02-race-1a ) &
sleep 0.4
( as_builder "SELECT public.import_append('$imp', 12, '$(hash a12)', '$(hash a12)', 20000, 20000);" >/dev/null 2>/tmp/mc02-race-1b.err; echo $? > /tmp/mc02-race-1b ) &
wait
check "$(cat /tmp/mc02-race-1a)" "0" "1 the first append is stored"
check "$(grep -c 'total exceeded' /tmp/mc02-race-1b.err)" "1" "1 the second, waiting on the first, is refused at the ceiling"
check "$(as_builder "SELECT total_chars || '/' || chunk_count FROM public.import_sessions WHERE id = '$imp';")" "400000/11" "1 the import holds 400,000 characters in 11 chunks, never more"

# --- 2. an append while a finish seals ---------------------------------------------------------------------------
imp2="$(as_builder "SELECT public.import_begin('claude') ->> 'id';")"
as_builder "SELECT public.import_append('$imp2', 1, '$(hash b1)', '$(hash b1)', 10, 10);" >/dev/null
( as_builder "BEGIN; SELECT public.import_append('$imp2', 2, '$(hash b2)', '$(hash b2)', 10, 10); SELECT pg_sleep(1.5); COMMIT;" >/dev/null ) &
sleep 0.4
sealed="$(as_builder "SELECT public.import_seal('$imp2', 2) ->> 'state';")"
wait
check "$sealed" "processing" "2 the seal waited for the append in flight and counted it"
check "$(as_builder "SELECT public.import_append('$imp2', 3, '$(hash b3)', '$(hash b3)', 10, 10);" 2>&1 | grep -c 'import closed')" "1" "2 after the seal, an append is refused"

# --- 3. two finishes at once -------------------------------------------------------------------------------------
imp3="$(as_builder "SELECT public.import_begin('claude') ->> 'id';")"
as_builder "SELECT public.import_append('$imp3', 1, '$(hash c1)', '$(hash c1)', 10, 10);" >/dev/null
( as_builder "BEGIN; SELECT public.import_seal('$imp3', 1) ->> 'state'; SELECT pg_sleep(1.5); COMMIT;" > /tmp/mc02-race-3a ) &
sleep 0.4
second="$(as_builder "SELECT public.import_seal('$imp3', 1) ->> 'state';")"
wait
check "$(head -1 /tmp/mc02-race-3a)" "processing" "3 the first finish takes the lease"
check "$second" "busy" "3 the second, at the same time, is told the import is busy"

# --- 4. the account goes, and its imports with it ------------------------------------------------------------------
psql -X -q -v ON_ERROR_STOP=1 -d "$db" <<SQL >/dev/null
DO \$\$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'mc02_auth_admin') THEN CREATE ROLE mc02_auth_admin; END IF; END \$\$;
GRANT USAGE ON SCHEMA auth TO mc02_auth_admin;
GRANT SELECT, DELETE ON auth.users TO mc02_auth_admin;
SET ROLE mc02_auth_admin;
DELETE FROM auth.users WHERE id = '$uid';
RESET ROLE;
SQL
check "$(psql -X -q -t -A -d "$db" -c "SELECT count(*) FROM public.import_sessions WHERE user_id = '$uid'")" "0" "4 deleting the account removed its imports through the guard"
psql -X -q -d "$db" -c "DROP OWNED BY mc02_auth_admin; DROP ROLE mc02_auth_admin;" >/dev/null

rm -f /tmp/mc02-race-*
exit $fail
