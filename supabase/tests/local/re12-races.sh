#!/usr/bin/env bash
# RE-12: two tools at one build being made at once, in real sessions.
#
#   PGHOST=<socket dir> PGPORT=<port> PGUSER=postgres supabase/tests/local/re12-races.sh <db>
#
# <db> is a local replay with 20270120120000_re12_makings.sql applied. Never point this at the live project. It makes its
# own person and build, and removes them at the end.
#
#   1. Two start the same build at once: one making.
#   2. Two write one step at once: both changes are there.
set -euo pipefail
db="${1:?name a database}"
uid="12000000-0000-4000-8000-0000000000ee"
build="12000000-0000-4000-8000-0000000000ed"
fail=0
tmp="$(mktemp -d)"
cleanup() { rm -rf "$tmp"; psql -X -q -d "$db" -c "DELETE FROM public.builds WHERE id = '$build'; DELETE FROM auth.users WHERE id = '$uid'" >/dev/null; }
trap cleanup EXIT
as_tool() {
  psql -X -q -t -A -v ON_ERROR_STOP=1 -d "$db" <<SQL
SET ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"$uid","role":"authenticated","aud":"authenticated","client_id":"$1","iat":$(($(date +%s) - 60))}', false) \g /dev/null
$2
SQL
}
check() { if [[ "$1" == "$2" ]]; then echo "ok  $3"; else echo "FAILED: $3 (expected '$2', got '$1')"; fail=1; fi; }
psql -X -q -v ON_ERROR_STOP=1 -d "$db" <<SQL >/dev/null
DELETE FROM public.builds WHERE id = '$build';
DELETE FROM auth.users WHERE id = '$uid';
INSERT INTO auth.users (id, email, invited_at) VALUES ('$uid', 're12race@example.com', now());
INSERT INTO public.profiles (id, username) VALUES ('$uid', 're12_race') ON CONFLICT (id) DO NOTHING;
INSERT INTO public.builds (id, creator_id, title, slug, status, published_at) VALUES ('$build', '$uid', 'Race', 're12-race', 'published', now());
INSERT INTO public.build_nodes (build_id, position, type, payload) VALUES ('$build', 0, 'prompt', '{"text": "x"}');
INSERT INTO public.connector_permissions (user_id, client_id, drafts_write, sources_read) VALUES ('$uid', 'one', true, true), ('$uid', 'two', true, true);
SQL
start="SELECT public.start_making('$build', 'chat') ->> 'id';"
( as_tool one "BEGIN; $start SELECT pg_sleep(1) \g /dev/null
COMMIT;" > "$tmp/one" ) &
sleep 0.3
( as_tool two "$start" > "$tmp/two" ) &
wait
m="$(cat "$tmp/one")"
check "$(cat "$tmp/two")" "$m" "1 two that start it at once are making the same one"
as_tool one "SELECT public.making_step_copies('$m', '{1}');" >/dev/null
write() { echo "SELECT jsonb_array_length(public.record_making_step('$m', 1, '{\"changes\": [{\"what\": \"$1\"}]}') -> 'changes');"; }
( as_tool one "BEGIN; $(write first) SELECT pg_sleep(1) \g /dev/null
COMMIT;" >/dev/null ) &
sleep 0.3
( as_tool two "$(write second)" > "$tmp/both" ) &
wait
check "$(cat "$tmp/both")" "2" "2 the second waited for the first, and both changes are there"
exit $fail
