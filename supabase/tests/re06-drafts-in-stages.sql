-- =============================================================================
-- RE-06: a draft in stages — who may, what is refused, and that a refusal changes nothing
-- =============================================================================
-- On a local database only, from the repository root:
--   supabase/tests/local/replay.sh re06
--   psql -X -v ON_ERROR_STOP=1 -d re06 -f supabase/tests/re06-drafts-in-stages.sql
-- What the changes make, row by row, is supabase/tests/local/re06-stages.ts. One transaction, rolled back.
\set ON_ERROR_STOP on
\set fixture `cat supabase/tests/mc06-iht-rows.json`
BEGIN;
CREATE FUNCTION pg_temp.become(_sub uuid, _client text DEFAULT NULL, _scope text DEFAULT NULL) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', (jsonb_build_object('aud', 'authenticated', 'sub', _sub, 'role', 'authenticated',
    'iat', extract(epoch FROM now())::bigint - 60, 'exp', extract(epoch FROM now())::bigint + 3600)
    || CASE WHEN _client IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('client_id', _client) END
    || CASE WHEN _scope IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('scope', _scope) END)::text, true);
$$;
CREATE FUNCTION pg_temp.check(_ok boolean, _label text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF _ok IS NOT TRUE THEN RAISE EXCEPTION 'RE-06 FAILED: %', _label; END IF;
  RAISE NOTICE 'ok  %', _label;
END;
$$;
CREATE FUNCTION pg_temp.state(_sql text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE _sql;
  RETURN 'none';
EXCEPTION WHEN OTHERS THEN
  RETURN SQLSTATE;
END;
$$;
DO $$ BEGIN EXECUTE format('GRANT USAGE ON SCHEMA %I TO anon, authenticated', pg_my_temp_schema()::regnamespace); END $$;

CREATE TEMP TABLE ids AS SELECT 'a0000000-0000-4000-8000-0000000006aa'::uuid AS a, 'b0000000-0000-4000-8000-0000000006bb'::uuid AS b, NULL::uuid AS d;
GRANT ALL ON ids TO authenticated;
CREATE TEMP TABLE fx AS SELECT (:'fixture')::jsonb AS f;
GRANT SELECT ON fx TO authenticated;
INSERT INTO auth.users (id, email, invited_at) SELECT a, 're06a@example.com', now() FROM ids UNION ALL SELECT b, 're06b@example.com', now() FROM ids ON CONFLICT DO NOTHING;
INSERT INTO public.profiles (id, username) SELECT a, 're06_a' FROM ids UNION ALL SELECT b, 're06_b' FROM ids ON CONFLICT (id) DO NOTHING;
INSERT INTO public.connector_permissions (user_id, client_id, sources_read) SELECT a, 'reader', true FROM ids;

CREATE FUNCTION pg_temp.d() RETURNS uuid LANGUAGE sql AS $$ SELECT d FROM ids $$;
CREATE FUNCTION pg_temp.a() RETURNS uuid LANGUAGE sql AS $$ SELECT a FROM ids $$;
CREATE FUNCTION pg_temp.rev() RETURNS int LANGUAGE sql AS $$ SELECT revision FROM public.composed_drafts WHERE build_id = pg_temp.d() $$;
CREATE FUNCTION pg_temp.send(_patches text) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.state(format('SELECT public.update_composed_draft(%L, %s, %L::jsonb)', pg_temp.d(), coalesce(pg_temp.rev(), 1), _patches)) $$;
CREATE FUNCTION pg_temp.node(_key text) RETURNS public.build_nodes LANGUAGE sql AS $$
  SELECT n FROM public.build_nodes n WHERE n.build_id = pg_temp.d() AND n.source_ref -> 'composed' ->> 'key' = _key $$;
-- Everything a refusal could have changed.
CREATE FUNCTION pg_temp.print() RETURNS text LANGUAGE sql AS $$
  SELECT md5((SELECT string_agg(n::text, '|' ORDER BY n.id) FROM public.build_nodes n WHERE build_id = pg_temp.d())
    || (SELECT b.making::text || b.title || coalesce(b.live_url, '') FROM public.builds b WHERE b.id = pg_temp.d())
    || (SELECT string_agg(s::text, '|' ORDER BY s.position) FROM public.build_sessions s WHERE build_id = pg_temp.d())
    || (SELECT c::text FROM public.composed_drafts c WHERE build_id = pg_temp.d())) $$;
CREATE FUNCTION pg_temp.step(_key text) RETURNS jsonb LANGUAGE sql AS $$
  SELECT jsonb_build_object('key', _key, 'type', 'prompt', 'title', NULL, 'parent', NULL, 'made_by', NULL, 'position', 0,
    'payload', jsonb_build_object('text', 'Do ' || _key), 'setup', NULL, 'tried_with', '[]'::jsonb, 'values', '{"text":{"source":"written_from_output"}}'::jsonb) $$;

SELECT pg_temp.check(NOT EXISTS (
  SELECT 1 FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname IN ('composed_node_id', 'composed_session_key', 'composed_make_room', 'composed_place')
     AND (has_function_privilege('authenticated', p.oid, 'EXECUTE') OR has_function_privilege('anon', p.oid, 'EXECUTE'))), '1 the helpers are nobody''s to call');
SELECT pg_temp.check(NOT EXISTS (
  SELECT 1 FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname IN ('draft_limits', 'composed_draft_state', 'set_draft_writing', 'update_composed_draft', 'declare_draft_file')
     AND has_function_privilege('anon', p.oid, 'EXECUTE')), '1 nor is anything here an anonymous visitor''s');

SET ROLE authenticated;
SELECT pg_temp.become(pg_temp.a(), 'writer');
UPDATE ids SET d = (public.create_composed_draft((SELECT f -> 'rows' FROM fx), (SELECT f -> 'check' FROM fx), 're06-key-0001', '{}', 'Claude') ->> 'build_id')::uuid;

-- 2. Being written
SELECT pg_temp.check((public.set_draft_writing(pg_temp.d(), true) ->> 'writing')::boolean, '2 the tool that composed it says it is still writing');
SELECT pg_temp.become(pg_temp.a());
SELECT pg_temp.check(pg_temp.state(format('UPDATE public.builds SET status = ''published'' WHERE id = %L', pg_temp.d())) = '23514', '2 it can''t be posted while it is being written');
SELECT pg_temp.check(pg_temp.state(format('SELECT public.set_draft_writing(%L, true)', pg_temp.d())) = 'BGARG', '2 the browser doesn''t start it');
SELECT pg_temp.check((public.set_draft_writing(pg_temp.d(), false) ->> 'revision')::int = 2, '2 the builder takes it over in one press, and the revision moves on');
SELECT pg_temp.check((SELECT writing_since IS NULL AND taken_over_at IS NOT NULL FROM public.composed_drafts WHERE build_id = pg_temp.d()), '2 ... which is kept');
SELECT pg_temp.become(pg_temp.a(), 'writer');
SELECT pg_temp.check((public.update_composed_draft(pg_temp.d(), 1, '[{"op":"set_title","value":"Mine"}]') ->> 'stale')::boolean
                     AND (SELECT title FROM public.builds WHERE id = pg_temp.d()) <> 'Mine', '2 the tool''s next change is stale');
SELECT pg_temp.check(pg_temp.state(format('SELECT public.set_draft_writing(%L, true)', pg_temp.d())) = 'BGTKN', '2 a tool can''t take it back');

-- 3. Who may read, and change
SELECT pg_temp.check(pg_temp.state(format('SELECT public.composed_draft_state(%L, ''read'')', pg_temp.d())) = 'BGSCP', '3 reading needs Read your Sources');
SELECT pg_temp.check(pg_temp.state(format('SELECT public.composed_draft_state(%L, ''change'')', pg_temp.d())) = 'none', '3 changing a draft needs Compose drafts, which is on');
SELECT pg_temp.become(pg_temp.a(), 'reader');
SELECT pg_temp.check(jsonb_array_length(public.composed_draft_state(pg_temp.d(), 'read') -> 'nodes') > 0, '3 another tool with it on reads what the first wrote');
SELECT public.composed_draft_state(pg_temp.d(), 'read') \g /dev/null
RESET ROLE;
SELECT pg_temp.check((SELECT count(*) = 1 AND bool_and(client_id = 'reader' AND kind = 'draft') FROM public.source_reads WHERE build_id = pg_temp.d()), '3 ... which is on the builder''s list, once for one draft in an hour');
SET ROLE authenticated;
SELECT pg_temp.check(pg_temp.send('[{"op":"set_title","value":"By another tool"}]') = 'none', '3 ... and changes it');
SELECT pg_temp.become((SELECT b FROM ids), 'writer');
SELECT pg_temp.check(pg_temp.state(format('SELECT public.composed_draft_state(%L, ''change'')', pg_temp.d())) = 'BGNOF'
                     AND pg_temp.state(format('SELECT public.set_draft_writing(%L, false)', pg_temp.d())) = 'BGNOF'
                     AND pg_temp.state(format('SELECT public.update_composed_draft(%L, 3, ''[]'')', pg_temp.d())) = 'BGNOF', '3 another builder''s tool finds nothing');
SELECT pg_temp.become(pg_temp.a(), 'writer');

-- 4. One bad change changes nothing
CREATE TEMP TABLE was AS SELECT pg_temp.print() AS p;
SELECT pg_temp.check(pg_temp.send(format('[{"op":"add_part","key":"p-new","name":"New"},{"op":"add_nodes","session":"rules","nodes":[%s]},{"op":"remove","key":"nothing"}]', pg_temp.step('n-1'))) = 'BGKEY', '4 a key it doesn''t hold');
SELECT pg_temp.check(pg_temp.send(format('[{"op":"add_nodes","session":"nowhere","nodes":[%s]}]', pg_temp.step('n-1'))) = 'BGKEY', '4 a session it doesn''t hold');
SELECT pg_temp.check(pg_temp.send(format('[{"op":"add_nodes","session":"rules","nodes":[%s]}]', pg_temp.step('rules-1'))) = 'BGKEY', '4 a key already taken');
SELECT pg_temp.check(pg_temp.send(format('[{"op":"add_nodes","session":"rules","nodes":[%s]}]', jsonb_set(pg_temp.step('n-1'), '{type}', '"no_such"'))) = 'BGTYP', '4 a kind the registry lacks');
SELECT pg_temp.check(pg_temp.send('[{"op":"move_step","key":"rules-1.1","session":"rules"}]') = 'BGKEY', '4 a piece moved as a step');
SELECT pg_temp.check(pg_temp.send('[{"op":"drop_everything"}]') = 'BGARG', '4 a change it doesn''t know');
SELECT pg_temp.check(pg_temp.send((SELECT jsonb_agg(jsonb_build_object('op', 'add_session', 'key', 's' || i)) FROM generate_series(1, 101) i)::text) = 'BGBIG', '4 past a hundred sessions');
SELECT pg_temp.check(pg_temp.send(format('[{"op":"add_nodes","session":"rules","nodes":[%s]}]', jsonb_set(pg_temp.step('n-1'), '{payload,text}', to_jsonb(repeat('x', 800001))))) = 'BGBIG', '4 past the characters a draft can hold');
SELECT pg_temp.check((SELECT p = pg_temp.print() FROM was), '4 ... and after all of them, nothing has changed');

-- 5. What the builder changed is theirs
SELECT pg_temp.become(pg_temp.a());
UPDATE public.build_nodes SET payload = payload || '{"text":"My own words"}' WHERE id = (pg_temp.node('rules-1')).id;
SELECT pg_temp.become(pg_temp.a(), 'writer');
SELECT pg_temp.check((SELECT bool_and((n ->> 'changed')::boolean = (n ->> 'key' = 'rules-1')) FROM jsonb_array_elements(public.composed_draft_state(pg_temp.d(), 'change') -> 'nodes') n), '5 the one they changed is marked, and no other');
SELECT pg_temp.check(pg_temp.send('[{"op":"remove","key":"rules-1"}]') = 'BGEDT' AND pg_temp.send('[{"op":"move_step","key":"rules-1","session":"data"}]') = 'BGEDT'
                     AND pg_temp.send('[{"op":"add_use","key":"rules-1","use":{"kind":"output","key":"data-1.1"}}]') = 'BGEDT', '5 nothing is taken from it, moved or linked');
SELECT pg_temp.check(pg_temp.send(format('[{"op":"add_nodes","session":"rules","after":"rules-1","nodes":[%s]}]', pg_temp.step('n-after'))) = 'none'
                     AND (pg_temp.node('rules-1')).payload ->> 'text' = 'My own words', '5 a step can go after it, and their words stay');
SELECT pg_temp.check(pg_temp.send('[{"op":"set_gaps","gaps":[{"where":"rules-1","text":"A gap"}]},{"op":"set_result","payload":{"summary":"Done"},"values":{"summary":{"source":"ai_written"}},"live_url":null}]') = 'none', '5 gaps and the Result are sent again');
SELECT pg_temp.check((SELECT jsonb_array_length(gaps) = 1 FROM public.composed_drafts WHERE build_id = pg_temp.d()) AND (pg_temp.node('result')).payload ->> 'summary' = 'Done', '5 gaps and the Result are replaced');

-- 6. Files, and a tool that was revoked, and a posted build
SELECT pg_temp.check((SELECT count(public.declare_draft_file(pg_temp.d(), 'f', 'image/png', 1000, lpad(to_hex(i), 64, '0'))) FROM generate_series(1, 100) i) = 100
                     AND pg_temp.state(format('SELECT public.declare_draft_file(%L, ''f'', ''image/png'', 1000, %L)', pg_temp.d(), repeat('f', 64))) = 'BGFIL', '6 a hundred files, and no more');
RESET ROLE;
UPDATE public.draft_files SET size = 20971520 WHERE build_id = pg_temp.d() AND sha256 <= lpad(to_hex(20), 64, '0');
DELETE FROM public.draft_files WHERE build_id = pg_temp.d() AND sha256 > lpad(to_hex(20), 64, '0');
SET ROLE authenticated;
SELECT pg_temp.check(pg_temp.state(format('SELECT public.declare_draft_file(%L, ''f'', ''image/png'', 1000, %L)', pg_temp.d(), repeat('f', 64))) = 'BGFIL', '6 nor more than 400 MiB together');
SELECT pg_temp.become(pg_temp.a());
SELECT pg_temp.check(pg_temp.state(format('UPDATE public.builds SET status = ''published'' WHERE id = %L', pg_temp.d())) = 'none', '6 once nothing is writing it, it can be posted');
SELECT pg_temp.become(pg_temp.a(), 'writer');
SELECT pg_temp.check(pg_temp.send('[{"op":"set_title","value":"x"}]') = 'BGPUB' AND pg_temp.state(format('SELECT public.composed_draft_state(%L, ''change'')', pg_temp.d())) = 'BGPUB', '6 a posted build is refused');
RESET ROLE;
INSERT INTO public.blocked_grants (user_id, client_id) SELECT a, 'writer' FROM ids;
SET ROLE authenticated;
SELECT pg_temp.check(pg_temp.send('[]') = 'BGBLK' AND pg_temp.state(format('SELECT public.composed_draft_state(%L, ''read'')', pg_temp.d())) = 'BGBLK'
                     AND pg_temp.state(format('SELECT public.set_draft_writing(%L, false)', pg_temp.d())) = 'BGBLK', '6 a revoked tool is refused');
ROLLBACK;
