-- =============================================================================
-- MC-01 — the principal matrix: a connector token cannot publish by any route
-- =============================================================================
-- Proves, in Postgres, what the three MC-01 migrations claim:
--
--   1. builds: A's browser publishes A's draft; A's connector cannot update, insert, delete or publish anything, and an
--      insert that names status 'published' is refused
--   2. posts: A's browser posts; A's connector cannot insert into openbuild_posts or call create_post
--   3. the privileged routes (set_post_answered, use_post_suggestion, use_build_suggestion, hide_work, move_post,
--      resolve_report, hand_over_space): A's connector is refused first, with the connector wording; A's browser gets
--      past that refusal to the function's own checks
--   4. import_sessions: A's connector still opens its own import; B's connector never reads A's, by id or by list
--   5. storage: A's connector writes in its own imports folder and nowhere else; A's browser still uploads entry media
--   6. the block list: a token issued before A revoked the tool is refused everywhere, reads included; one issued
--      after works; a connector cannot write the block list; block_connector moves the block forward
--   7. anonymous reads what it read before, and B never reaches A's draft
--   8. Part 4: every public SECURITY DEFINER function has '' or pg_temp last; none runs through PUBLIC; triggers still
--      fire (a like still counts) though no client role may execute a trigger function
--
-- Principals are set as PostgREST sets them: SET ROLE, and request.jwt.claims for auth.jwt() and auth.uid(). The
-- connector's claims are the OAuth server's: the browser's plus client_id (design/audits/mc/mc-01-before.md). The
-- real-token half, through the real middleware at /connect, is supabase/functions/mcp/connect.test.ts.
--
-- USAGE, on a local database only:
--   supabase/tests/local/replay.sh mc01 \
--     supabase/migrations/20261224120000_mc01_connector_writes.sql \
--     supabase/migrations/20261224120100_mc01_blocked_grants.sql \
--     supabase/migrations/20261224120200_mc01_definer_functions.sql
--   psql -X -v ON_ERROR_STOP=1 -d mc01 -f supabase/tests/mc01-connector.sql
--
-- Everything runs in one transaction and is rolled back.
-- =============================================================================
\set ON_ERROR_STOP on
BEGIN;

-- ---------------------------------------------------------------------------
-- Helpers, in this session's temporary schema
-- ---------------------------------------------------------------------------

-- Become a principal. sub NULL is anonymous; client NULL is the browser; iat is seconds from now.
CREATE FUNCTION pg_temp.become(_sub uuid, _client text DEFAULT NULL, _iat_from_now int DEFAULT -60) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE
  _claims jsonb;
BEGIN
  IF _sub IS NULL THEN
    _claims := jsonb_build_object('role', 'anon');
  ELSE
    _claims := jsonb_build_object(
      'iss', 'https://zybdotagjwektucfdkri.supabase.co/auth/v1', 'aud', 'authenticated', 'sub', _sub,
      'role', 'authenticated', 'iat', extract(epoch FROM now())::bigint + _iat_from_now,
      'exp', extract(epoch FROM now())::bigint + 3600);
    IF _client IS NOT NULL THEN
      _claims := _claims || jsonb_build_object('client_id', _client);
    END IF;
  END IF;
  PERFORM set_config('request.jwt.claims', _claims::text, true);
END;
$$;

CREATE FUNCTION pg_temp.check(_ok boolean, _label text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF _ok IS NOT TRUE THEN RAISE EXCEPTION 'MC-01 FAILED: %', _label; END IF;
  RAISE NOTICE 'ok  %', _label;
END;
$$;

-- Run a statement as the current role; the SQLSTATE it raised, or 'none'.
CREATE FUNCTION pg_temp.state(_sql text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE _sql;
  RETURN 'none';
EXCEPTION WHEN OTHERS THEN
  RETURN SQLSTATE;
END;
$$;

-- The message it raised, or ''.
CREATE FUNCTION pg_temp.message(_sql text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE _sql;
  RETURN '';
EXCEPTION WHEN OTHERS THEN
  RETURN SQLERRM;
END;
$$;

-- The rows a write touched (a write RLS filters out touches none, and raises nothing).
CREATE FUNCTION pg_temp.touched(_sql text) RETURNS bigint LANGUAGE plpgsql AS $$
DECLARE
  _n bigint;
BEGIN
  EXECUTE _sql;
  GET DIAGNOSTICS _n = ROW_COUNT;
  RETURN _n;
EXCEPTION WHEN OTHERS THEN
  RETURN -1;
END;
$$;

CREATE FUNCTION pg_temp.count_of(_sql text) RETURNS bigint LANGUAGE plpgsql AS $$
DECLARE
  _n bigint;
BEGIN
  EXECUTE format('SELECT count(*) FROM (%s) q', _sql) INTO _n;
  RETURN _n;
EXCEPTION WHEN OTHERS THEN
  RETURN -1;
END;
$$;

DO $$ BEGIN EXECUTE format('GRANT USAGE ON SCHEMA %I TO anon, authenticated', pg_my_temp_schema()::regnamespace); END $$;

-- ---------------------------------------------------------------------------
-- Fixtures, as the owner
-- ---------------------------------------------------------------------------

CREATE TEMP TABLE ids AS SELECT
  'a0000000-0000-4000-8000-00000000000a'::uuid AS a,
  'b0000000-0000-4000-8000-00000000000b'::uuid AS b,
  'd0000000-0000-4000-8000-0000000000d1'::uuid AS draft,
  'd0000000-0000-4000-8000-0000000000d2'::uuid AS live,
  'e0000000-0000-4000-8000-0000000000e1'::uuid AS post,
  'f0000000-0000-4000-8000-0000000000f1'::uuid AS a_import;
GRANT SELECT ON ids TO anon, authenticated;

-- Made as the dashboard makes people (invited), so the sign-up terms check does not apply.
INSERT INTO auth.users (id, email, invited_at) SELECT a, 'a@example.com', now() FROM ids ON CONFLICT DO NOTHING;
INSERT INTO auth.users (id, email, invited_at) SELECT b, 'b@example.com', now() FROM ids ON CONFLICT DO NOTHING;
INSERT INTO public.profiles (id, username) SELECT a, 'mc01_a' FROM ids ON CONFLICT (id) DO NOTHING;
INSERT INTO public.profiles (id, username) SELECT b, 'mc01_b' FROM ids ON CONFLICT (id) DO NOTHING;

INSERT INTO public.builds (id, creator_id, slug, title, shape, status)
  SELECT draft, a, 'mc01-draft', 'A draft', 'app', 'draft' FROM ids;
INSERT INTO public.builds (id, creator_id, slug, title, shape, status, published_at)
  SELECT live, a, 'mc01-live', 'A live build', 'app', 'published', now() FROM ids;

INSERT INTO storage.buckets (id, name, public) VALUES ('imports', 'imports', false) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public) VALUES ('build-media', 'build-media', false) ON CONFLICT (id) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 1. builds
-- ---------------------------------------------------------------------------
SET ROLE authenticated;

SELECT pg_temp.become((SELECT a FROM ids), 'claude-client');
SELECT pg_temp.check(pg_temp.touched(format($$UPDATE public.builds SET title = 'renamed' WHERE id = %L$$, (SELECT draft FROM ids))) = 0,
  '1 A connector cannot edit A''s draft directly');
SELECT pg_temp.check(pg_temp.touched(format($$UPDATE public.builds SET status = 'published', published_at = now() WHERE id = %L$$, (SELECT draft FROM ids))) = 0,
  '1 A connector cannot publish A''s draft');
SELECT pg_temp.check(pg_temp.touched(format($$UPDATE public.builds SET creator_id = %L WHERE id = %L$$, (SELECT b FROM ids), (SELECT live FROM ids))) = 0,
  '1 A connector cannot change the owner of A''s build');
SELECT pg_temp.check(pg_temp.touched(format($$DELETE FROM public.builds WHERE id = %L$$, (SELECT live FROM ids))) = 0,
  '1 A connector cannot delete A''s published build');
SELECT pg_temp.check(pg_temp.state(format($$INSERT INTO public.builds (creator_id, slug, title, shape, status, published_at) VALUES (%L, 'mc01-c', 'x', 'app', 'published', now())$$, (SELECT a FROM ids))) = '42501',
  '1 A connector cannot create a published build');
SELECT pg_temp.check(pg_temp.count_of(format($$SELECT 1 FROM public.builds WHERE id = %L$$, (SELECT draft FROM ids))) = 1,
  '1 A connector still reads A''s own draft');

SELECT pg_temp.become((SELECT a FROM ids));
SELECT pg_temp.check(pg_temp.touched(format($$UPDATE public.builds SET status = 'published', published_at = now() WHERE id = %L$$, (SELECT draft FROM ids))) = 1,
  '1 A browser publishes A''s draft');
SELECT pg_temp.check(pg_temp.touched(format($$UPDATE public.builds SET status = 'draft', published_at = NULL WHERE id = %L$$, (SELECT draft FROM ids))) = 1,
  '1 A browser takes it back to a draft');

-- ---------------------------------------------------------------------------
-- 2. posts
-- ---------------------------------------------------------------------------
SELECT pg_temp.become((SELECT a FROM ids), 'claude-client');
SELECT pg_temp.check(pg_temp.state(format($$INSERT INTO public.openbuild_posts (id, root_id, author_id, body) VALUES (gen_random_uuid(), %L, %L, 'from a tool')$$, (SELECT post FROM ids), (SELECT a FROM ids))) = '42501',
  '2 A connector cannot insert a post');
SELECT pg_temp.check(pg_temp.state($$SELECT public.create_post('{"body": "from a tool", "kind": "discussion", "title": "A tool posted this"}'::jsonb)$$) <> 'none',
  '2 A connector cannot call create_post');

SELECT pg_temp.become((SELECT a FROM ids));
SELECT pg_temp.check(pg_temp.state(format($$INSERT INTO public.openbuild_posts (id, root_id, author_id, body) VALUES (%L, %L, %L, 'from the browser')$$, (SELECT post FROM ids), (SELECT post FROM ids), (SELECT a FROM ids))) = 'none',
  '2 A browser posts');

-- ---------------------------------------------------------------------------
-- 3. the privileged routes: refused first for a connector, passed through for the browser
-- ---------------------------------------------------------------------------
CREATE TEMP TABLE routes (sql text);
INSERT INTO routes VALUES
  (format($$SELECT public.set_post_answered(%L::uuid, true)$$, (SELECT post FROM ids))),
  (format($$SELECT public.set_post_answered(%L::uuid, true, NULL::text, NULL::uuid[])$$, (SELECT post FROM ids))),
  (format($$SELECT public.use_post_suggestion(%L::uuid, 1::smallint)$$, (SELECT post FROM ids))),
  ($$SELECT public.use_build_suggestion(gen_random_uuid())$$),
  (format($$SELECT public.hide_work(%L::uuid, 1::smallint, 'x')$$, (SELECT post FROM ids))),
  (format($$SELECT public.move_post(%L::uuid, gen_random_uuid(), 'x')$$, (SELECT post FROM ids))),
  ($$SELECT public.resolve_report(gen_random_uuid(), 'dismiss')$$),
  (format($$SELECT public.hand_over_space(gen_random_uuid(), %L::uuid)$$, (SELECT b FROM ids)));
GRANT SELECT ON routes TO authenticated;

SELECT pg_temp.become((SELECT a FROM ids), 'claude-client');
SELECT pg_temp.check(
  pg_temp.message(sql) = 'A connected tool cannot do this. Open OpenBuilds in your browser to do it.'
  AND pg_temp.state(sql) = '42501',
  '3 A connector is refused first: ' || split_part(split_part(sql, 'public.', 2), '(', 1))
FROM routes;

SELECT pg_temp.become((SELECT a FROM ids));
SELECT pg_temp.check(
  pg_temp.message(sql) <> 'A connected tool cannot do this. Open OpenBuilds in your browser to do it.',
  '3 A browser reaches the function''s own checks: ' || split_part(split_part(sql, 'public.', 2), '(', 1))
FROM routes;

-- ---------------------------------------------------------------------------
-- 4. import_sessions: the connector's own work still works; B never reaches A's
-- ---------------------------------------------------------------------------
SELECT pg_temp.become((SELECT a FROM ids), 'claude-client');
SELECT pg_temp.check(pg_temp.state(format($$INSERT INTO public.import_sessions (id, user_id, client) VALUES (%L, %L, 'claude')$$, (SELECT a_import FROM ids), (SELECT a FROM ids))) = 'none',
  '4 A connector opens its own import');
-- MC-02: outside its import functions a token changes only what the browser does, such as the model.
SELECT pg_temp.check(pg_temp.touched(format($$UPDATE public.import_sessions SET model = 'claude-test-1' WHERE id = %L$$, (SELECT a_import FROM ids))) = 1,
  '4 A connector updates its own import');

SELECT pg_temp.become((SELECT b FROM ids), 'chatgpt-client');
SELECT pg_temp.check(pg_temp.count_of(format($$SELECT 1 FROM public.import_sessions WHERE id = %L$$, (SELECT a_import FROM ids))) = 0,
  '4 B connector cannot read A''s import by id');
SELECT pg_temp.check(pg_temp.count_of($$SELECT 1 FROM public.import_sessions$$) = 0,
  '4 B connector lists no imports of A''s');
SELECT pg_temp.check(pg_temp.touched(format($$UPDATE public.import_sessions SET status = 'failed' WHERE id = %L$$, (SELECT a_import FROM ids))) = 0,
  '4 B connector cannot change A''s import');
SELECT pg_temp.check(pg_temp.state(format($$INSERT INTO public.import_sessions (user_id, client) VALUES (%L, 'claude')$$, (SELECT a FROM ids))) = '42501',
  '4 B connector cannot open an import as A');
SELECT pg_temp.check(pg_temp.count_of(format($$SELECT 1 FROM public.builds WHERE id = %L$$, (SELECT draft FROM ids))) = 0,
  '7 B connector cannot read A''s draft');

-- ---------------------------------------------------------------------------
-- 5. storage
-- ---------------------------------------------------------------------------
SELECT pg_temp.become((SELECT a FROM ids), 'claude-client');
SELECT pg_temp.check(pg_temp.state(format($$INSERT INTO storage.objects (bucket_id, name) VALUES ('imports', %L)$$, (SELECT a FROM ids) || '/' || (SELECT a_import FROM ids) || '/1.txt')) = 'none',
  '5 A connector stores a chunk in its own imports folder');
SELECT pg_temp.check(pg_temp.state(format($$INSERT INTO storage.objects (bucket_id, name) VALUES ('build-media', %L)$$, (SELECT live FROM ids) || '/x.png')) = '42501',
  '5 A connector cannot upload build media');
SELECT pg_temp.become((SELECT b FROM ids), 'chatgpt-client');
SELECT pg_temp.check(pg_temp.count_of($$SELECT 1 FROM storage.objects WHERE bucket_id = 'imports'$$) = 0,
  '5 B connector cannot see A''s chunks');
SELECT pg_temp.check(pg_temp.state(format($$INSERT INTO storage.objects (bucket_id, name) VALUES ('imports', %L)$$, (SELECT a FROM ids) || '/x/2.txt')) = '42501',
  '5 B connector cannot write into A''s imports folder');

SELECT pg_temp.become((SELECT a FROM ids));
SELECT pg_temp.check(pg_temp.state(format($$INSERT INTO storage.objects (bucket_id, name) VALUES ('build-media', %L)$$, (SELECT live FROM ids) || '/x.png')) = 'none',
  '5 A browser still uploads build media');

-- ---------------------------------------------------------------------------
-- 6. the block list
-- ---------------------------------------------------------------------------
SELECT pg_temp.become((SELECT a FROM ids), 'claude-client');
SELECT pg_temp.check(pg_temp.state($$SELECT public.block_connector('claude-client')$$) = '42501',
  '6 a connector cannot write the block list');

SELECT pg_temp.become((SELECT a FROM ids), NULL, 0);
SELECT pg_temp.check(pg_temp.state($$SELECT public.block_connector('claude-client')$$) = 'none',
  '6 A browser blocks the tool');
SELECT pg_temp.check(pg_temp.count_of($$SELECT 1 FROM public.blocked_grants$$) = 1,
  '6 A browser reads its own block');

-- A token issued a minute before the block.
SELECT pg_temp.become((SELECT a FROM ids), 'claude-client', -60);
SELECT pg_temp.check(public.connector_blocked(), '6 a token issued before the block is blocked');
SELECT pg_temp.check(pg_temp.count_of(format($$SELECT 1 FROM public.builds WHERE id = %L$$, (SELECT live FROM ids))) = 0,
  '6 it cannot even read a published build');
SELECT pg_temp.check(pg_temp.count_of($$SELECT 1 FROM public.import_sessions$$) = 0,
  '6 it cannot read its own imports');
SELECT pg_temp.check(pg_temp.state(format($$INSERT INTO public.import_sessions (user_id, client) VALUES (%L, 'claude')$$, (SELECT a FROM ids))) = '42501',
  '6 it cannot open an import');
SELECT pg_temp.check(pg_temp.count_of($$SELECT 1 FROM storage.objects WHERE bucket_id = 'imports'$$) = 0,
  '6 it cannot read its chunks');

-- The same tool, connected again after the block.
SELECT pg_temp.become((SELECT a FROM ids), 'claude-client', 60);
SELECT pg_temp.check(NOT public.connector_blocked(), '6 a token issued after the block works');
SELECT pg_temp.check(pg_temp.count_of(format($$SELECT 1 FROM public.import_sessions WHERE id = %L$$, (SELECT a_import FROM ids))) = 1,
  '6 and reads its own import');

-- Another tool of A's, and the browser, are not touched by it.
SELECT pg_temp.become((SELECT a FROM ids), 'cursor-client', -60);
SELECT pg_temp.check(NOT public.connector_blocked(), '6 another tool of A''s is not blocked');
SELECT pg_temp.become((SELECT a FROM ids), NULL, -60);
SELECT pg_temp.check(NOT public.connector_blocked(), '6 A''s browser is never blocked');

-- ---------------------------------------------------------------------------
-- 7. anonymous
-- ---------------------------------------------------------------------------
RESET ROLE;
SET ROLE anon;
SELECT pg_temp.become(NULL);
SELECT pg_temp.check(pg_temp.count_of(format($$SELECT 1 FROM public.builds WHERE id = %L$$, (SELECT live FROM ids))) = 1,
  '7 anonymous reads a published build');
SELECT pg_temp.check(pg_temp.count_of(format($$SELECT 1 FROM public.builds WHERE id = %L$$, (SELECT draft FROM ids))) = 0,
  '7 anonymous does not read a draft');
SELECT pg_temp.check(pg_temp.count_of($$SELECT 1 FROM public.blocked_grants$$) = -1,
  '7 anonymous has no grant on the block list');

-- ---------------------------------------------------------------------------
-- 8. Part 4: the privileged functions
-- ---------------------------------------------------------------------------
RESET ROLE;
SELECT pg_temp.check(NOT EXISTS (
  SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.prosecdef
     AND NOT EXISTS (SELECT 1 FROM unnest(coalesce(p.proconfig, '{}')) c
                      WHERE c = 'search_path=""' OR (c LIKE 'search_path=%' AND c ~ 'pg_temp$'))),
  '8 every definer search_path is '''' or ends in pg_temp');
SELECT pg_temp.check(NOT EXISTS (
  SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.prosecdef
     AND EXISTS (SELECT 1 FROM aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                  WHERE a.grantee = 0 AND a.privilege_type = 'EXECUTE')),
  '8 no definer function runs through PUBLIC');
SELECT pg_temp.check(NOT EXISTS (
  SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.prosecdef AND p.prorettype = 'trigger'::regtype
     AND (has_function_privilege('anon', p.oid, 'EXECUTE') OR has_function_privilege('authenticated', p.oid, 'EXECUTE'))),
  '8 no client role may execute a definer trigger function');
SELECT pg_temp.check(has_function_privilege('anon', 'public.is_admin(uuid)', 'EXECUTE')
                 AND has_function_privilege('authenticated', 'public.can_read_item(uuid)', 'EXECUTE'),
  '8 the policy helpers anon and the browser call are still callable');
SELECT pg_temp.check(NOT EXISTS (
  SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace JOIN pg_language l ON l.oid = p.prolang
   WHERE n.nspname = 'public' AND p.prosecdef AND l.lanname = 'plpgsql' AND p.prorettype <> 'trigger'::regtype
     AND has_function_privilege('authenticated', p.oid, 'EXECUTE')
     AND p.prosrc ~* '\m(insert|update|delete)\M'
     -- import_rate_hit (MC-02) counts a connected tool's own calls; connected tools are who it is for.
     AND p.proname NOT IN ('refuse_connector', 'connector_blocked', 'import_rate_hit')
     AND position('PERFORM public.refuse_connector();' IN p.prosrc) = 0),
  '1 every definer function a signed-in caller can run that writes refuses a connector first');
SELECT pg_temp.check(NOT EXISTS (
  SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p') AND c.relrowsecurity AND c.relname NOT IN ('import_sessions', 'import_chunks', 'import_sources', 'blocked_grants')
     AND (SELECT count(*) FROM pg_policies p WHERE p.schemaname = 'public' AND p.tablename = c.relname AND p.policyname LIKE 'MC-01 connector tokens do not %') <> 3),
  '1 every RLS table but the connector''s own (import_sessions, import_chunks, import_sources) refuses connector writes');

-- A trigger fires whatever the caller's privileges: B's browser likes A's live build, and the count follows.
SET ROLE authenticated;
SELECT pg_temp.become((SELECT b FROM ids));
SELECT pg_temp.check(pg_temp.state(format($$INSERT INTO public.build_likes (build_id, user_id) VALUES (%L, %L)$$, (SELECT live FROM ids), (SELECT b FROM ids))) = 'none',
  '8 B browser likes A''s build');
RESET ROLE;
SELECT pg_temp.check((SELECT like_count FROM public.builds WHERE id = (SELECT live FROM ids)) = 1,
  '8 the definer trigger still counted it');

ROLLBACK;
