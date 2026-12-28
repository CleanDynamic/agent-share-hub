#!/usr/bin/env bash
# RE-02: two tools at one breakdown at once, in real sessions.
#
#   PGHOST=<socket dir> PGPORT=<port> PGUSER=postgres supabase/tests/local/re02-races.sh <db>
#
# <db> is a local replay with 20270116120000_re02_breakdowns.sql applied. Never point this at the live project. It makes its
# own builder, and removes them at the end.
#
#   1. Two record at once, some of it the same: everything is there once.
#   2. Four ask for a pass at once: four different passes.
#   3. Two start at once with four in progress: one is refused.
set -euo pipefail
db="${1:?name a database}"
uid="02000000-0000-4000-8000-0000000000ee"
fail=0
tmp="$(mktemp -d)"
cleanup() { rm -rf "$tmp"; psql -X -q -d "$db" -c "DELETE FROM auth.users WHERE id = '$uid'" >/dev/null; }
trap cleanup EXIT

as_builder() {
  psql -X -q -t -A -v ON_ERROR_STOP=1 -d "$db" <<SQL
SET ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"$uid","role":"authenticated","aud":"authenticated","client_id":"race-client","iat":$(($(date +%s) - 60))}', false) \g /dev/null
$1
SQL
}
check() { if [[ "$1" == "$2" ]]; then echo "ok  $3"; else echo "FAILED: $3 (expected '$2', got '$1')"; fail=1; fi; }

psql -X -q -v ON_ERROR_STOP=1 -d "$db" <<SQL >/dev/null
DELETE FROM auth.users WHERE id = '$uid';
INSERT INTO auth.users (id, email, invited_at) VALUES ('$uid', 're02race@example.com', now());
INSERT INTO public.profiles (id, username) VALUES ('$uid', 're02_race') ON CONFLICT (id) DO NOTHING;
SQL

bd="$(as_builder "SELECT public.start_breakdown('Race', 'software') ->> 'id';")"
units() { echo "SELECT jsonb_build_object('units', jsonb_agg(jsonb_build_object('key', 'u' || i, 'area', 'a' || (i % 4), 'kind', 'file', 'name', 'n' || i))) FROM generate_series($1, $2) i"; }
( as_builder "BEGIN; SELECT public.record_findings('$bd', ($(units 1 120))); SELECT pg_sleep(1); COMMIT;" >/dev/null ) &
sleep 0.3
( as_builder "SELECT public.record_findings('$bd', ($(units 100 220)));" > "$tmp/second" ) &
wait
check "$(grep -o '"units": 220' "$tmp/second")" '"units": 220' "1 the second waited for the first, and both are there once"

cands="$(as_builder "SELECT jsonb_agg(jsonb_build_object('stage', 'read', 'subject', 'does', 'area', 'a' || i, 'units', jsonb_build_array('u' || (i + 4)))) FROM generate_series(0, 3) i;")"
for n in 1 2 3 4; do ( as_builder "SELECT public.lend_breakdown_passes('$bd', '$cands', 1) #>> '{lent,0,candidate}';" > "$tmp/pass$n" ) & done
wait
check "$(cat "$tmp"/pass? | sort | tr '\n' ' ')" "0 1 2 3 " "2 four that ask at once get four different passes"

as_builder "SELECT public.start_breakdown('Number ' || i, 'agent') FROM generate_series(1, 3) i;" >/dev/null
( as_builder "BEGIN; SELECT public.start_breakdown('Fifth', 'agent'); SELECT pg_sleep(1); COMMIT;" >/dev/null ) &
sleep 0.3
( as_builder "SELECT public.start_breakdown('Sixth', 'agent');" >/dev/null 2>"$tmp/sixth" || true ) &
wait
check "$(grep -c 'five in progress' "$tmp/sixth")" "1" "3 two that start at once can't both be the fifth"
exit $fail
