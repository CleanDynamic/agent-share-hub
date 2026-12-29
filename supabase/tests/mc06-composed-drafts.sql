-- =============================================================================
-- MC-06 — composed drafts
-- =============================================================================
-- Proves, in Postgres, what 20261227120000_mc06_composed_drafts.sql claims:
--
--   1. the iht example (draftOf's rows, mc06-iht-rows.json, written by draft.test.ts's generator) becomes a draft the
--      connected tool's builder owns: status draft, published_at null, one session per session, every step a top-level
--      node, every piece inside the step that sent or made it (no output drawn as a step), links as uses, sources
--      beside each value, the rebuilt prompt flagged, client_id from the token
--   2. the same idempotency key again is the same draft; a document the check did not pass, a node type the registry
--      lacks and a link to a key the draft does not hold write nothing
--   3. a connector token cannot publish it, by the Data API, and cannot settle a rebuilt prompt
--   4. update: a stale base revision changes nothing and answers with the current one; a fresh one changes a step by
--      key and keeps where it sits; a node the builder changed is left alone; a published build cannot be changed
--   5. another builder cannot read, change or settle it; a revoked tool is refused
--   6. the builder keeps or removes the rebuilt prompt from the browser
--   7. files: declared, uploaded only where declared, checked by size; twenty at most
--   8. ten composed drafts a day
--   9. MC-01's loop, run again, leaves these functions alone
--  11. the description the tool wrote is tagged until the builder edits it
--  10. MC-01's file, run again, keeps draft-files writable by a connector, and each file drops only its own policies
--
-- USAGE, on a local database only (from the repository root):
--   supabase/tests/local/replay.sh mc06 supabase/migrations/20261227120000_mc06_composed_drafts.sql
--   psql -X -v ON_ERROR_STOP=1 -d mc06 -f supabase/tests/mc06-composed-drafts.sql
--
-- Everything runs in one transaction and is rolled back.
-- =============================================================================
\set ON_ERROR_STOP on
\set fixture `cat supabase/tests/mc06-iht-rows.json`
BEGIN;

CREATE FUNCTION pg_temp.become(_sub uuid, _client text DEFAULT NULL, _iat_offset int DEFAULT -60) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE
  _claims jsonb := jsonb_build_object(
    'iss', 'https://zybdotagjwektucfdkri.supabase.co/auth/v1', 'aud', 'authenticated', 'sub', _sub,
    'role', 'authenticated', 'iat', extract(epoch FROM now())::bigint + _iat_offset,
    'exp', extract(epoch FROM now())::bigint + 3600);
BEGIN
  IF _client IS NOT NULL THEN
    _claims := _claims || jsonb_build_object('client_id', _client);
  END IF;
  PERFORM set_config('request.jwt.claims', _claims::text, true);
END;
$$;

CREATE FUNCTION pg_temp.check(_ok boolean, _label text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF _ok IS NOT TRUE THEN RAISE EXCEPTION 'MC-06 FAILED: %', _label; END IF;
  RAISE NOTICE 'ok  %', _label;
END;
$$;

-- The SQLSTATE a statement raised, or 'none'.
CREATE FUNCTION pg_temp.state(_sql text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE _sql;
  RETURN 'none';
EXCEPTION WHEN OTHERS THEN
  RETURN SQLSTATE;
END;
$$;

-- Rows a statement touched, or -1 when it raised.
CREATE FUNCTION pg_temp.touched(_sql text) RETURNS integer LANGUAGE plpgsql AS $$
DECLARE
  _n integer;
BEGIN
  EXECUTE _sql;
  GET DIAGNOSTICS _n = ROW_COUNT;
  RETURN _n;
EXCEPTION WHEN OTHERS THEN
  RETURN -1;
END;
$$;

DO $$ BEGIN EXECUTE format('GRANT USAGE ON SCHEMA %I TO anon, authenticated', pg_my_temp_schema()::regnamespace); END $$;

CREATE TEMP TABLE ids AS SELECT
  'a0000000-0000-4000-8000-0000000006aa'::uuid AS a,
  'b0000000-0000-4000-8000-0000000006bb'::uuid AS b;
CREATE TEMP TABLE fx AS SELECT (:'fixture')::jsonb AS f;
CREATE TEMP TABLE got (k text PRIMARY KEY, v jsonb);
GRANT SELECT ON ids, fx TO authenticated;
GRANT ALL ON got TO authenticated;

-- draft-files is made with Lovable's bucket tool on the live project, not by a migration (supabase/BUCKETS.md).
INSERT INTO storage.buckets (id, name, public, file_size_limit) VALUES ('draft-files', 'draft-files', false, 20971520)
ON CONFLICT (id) DO UPDATE SET public = false, file_size_limit = 20971520;

INSERT INTO auth.users (id, email, invited_at) SELECT a, 'mc06a@example.com', now() FROM ids ON CONFLICT DO NOTHING;
INSERT INTO auth.users (id, email, invited_at) SELECT b, 'mc06b@example.com', now() FROM ids ON CONFLICT DO NOTHING;
INSERT INTO public.profiles (id, username) SELECT a, 'mc06_a' FROM ids ON CONFLICT (id) DO NOTHING;
INSERT INTO public.profiles (id, username) SELECT b, 'mc06_b' FROM ids ON CONFLICT (id) DO NOTHING;

CREATE FUNCTION pg_temp.rows() RETURNS jsonb LANGUAGE sql AS $$ SELECT f -> 'rows' FROM fx $$;
CREATE FUNCTION pg_temp.chk() RETURNS jsonb LANGUAGE sql AS $$ SELECT f -> 'check' FROM fx $$;
CREATE FUNCTION pg_temp.draft() RETURNS uuid LANGUAGE sql AS $$ SELECT (v ->> 'build_id')::uuid FROM got WHERE k = 'iht' $$;
CREATE FUNCTION pg_temp.node(_key text) RETURNS public.build_nodes LANGUAGE sql AS $$
  SELECT n FROM public.build_nodes n WHERE n.build_id = pg_temp.draft() AND n.source_ref -> 'composed' ->> 'key' = _key $$;

SET ROLE authenticated;

-- ---------------------------------------------------------------------------
-- 1. The iht example becomes a draft
-- ---------------------------------------------------------------------------
SELECT pg_temp.become((SELECT a FROM ids), 'claude-client');
INSERT INTO got SELECT 'iht', public.create_composed_draft(pg_temp.rows(), pg_temp.chk(), 'iht-key-0001', '{}', 'Claude');

SELECT pg_temp.check((SELECT creator_id = (SELECT a FROM ids) AND status = 'draft' AND published_at IS NULL
                         AND title = 'Inheritance tax desk calculator' AND outcome IS NOT NULL
                    FROM public.builds WHERE id = pg_temp.draft()),
  '1 a draft, the connected tool''s builder''s, never published');
SELECT pg_temp.check((SELECT count(*) FROM public.build_sessions WHERE build_id = pg_temp.draft()) = 8
                     AND (SELECT bool_and(session_key LIKE 'typed-%') FROM public.build_sessions WHERE build_id = pg_temp.draft()),
  '1 ... eight sessions, each typed-<uuid> as the composer makes one');
SELECT pg_temp.check((SELECT jsonb_array_length(making -> 'session_order') = 8 AND jsonb_array_length(making -> 'workstreams') = 4
                         AND (making -> 'sessions_meta' -> (making -> 'session_order' ->> 0) ->> 'tool') = 'gemini'
                    FROM public.builds WHERE id = pg_temp.draft()),
  '1 ... the sessions in order with their facts and parts');
SELECT pg_temp.check(
  (SELECT count(*) FROM jsonb_array_elements(pg_temp.rows() -> 'nodes') n
    WHERE n ->> 'type' IN ('prompt', 'manual_step', 'eval_run')
      AND (pg_temp.node(n ->> 'key')).parent_id IS NULL
      AND (pg_temp.node(n ->> 'key')).payload ->> 'made_by' IS NULL
      AND (pg_temp.node(n ->> 'key')).payload ->> 'session' LIKE 'typed-%') =
  (SELECT count(*) FROM jsonb_array_elements(pg_temp.rows() -> 'nodes') n WHERE n ->> 'type' IN ('prompt', 'manual_step', 'eval_run')),
  '1 ... every step a top-level node in its session');
SELECT pg_temp.check((pg_temp.node('data-1.1')).parent_id = (pg_temp.node('data-1')).id
                     AND (pg_temp.node('rules-1.1')).parent_id IS NULL
                     AND (pg_temp.node('rules-1.1')).payload ->> 'made_by' = (pg_temp.node('rules-1')).id::text,
  '1 ... a piece sent sits inside its step; a piece made names it');
SELECT pg_temp.check(
  (SELECT count(*) FROM public.build_nodes n
    WHERE n.build_id = pg_temp.draft() AND n.type NOT IN ('prompt', 'manual_step', 'eval_run', 'result')
      AND n.parent_id IS NULL AND n.payload ->> 'made_by' IS NULL AND n.payload -> 'setup' IS NULL) =
  (SELECT count(*) FROM jsonb_array_elements(pg_temp.rows() -> 'nodes') r
    WHERE r ->> 'type' NOT IN ('prompt', 'manual_step', 'eval_run', 'result')
      AND r ->> 'parent' IS NULL AND r ->> 'made_by' IS NULL AND r ->> 'setup' IS NULL),
  '1 ... no output drawn as a step: only a piece the document gave no producing step sits on its own');
SELECT pg_temp.check((SELECT bool_and((u ->> 'node_id')::uuid IN (SELECT id FROM public.build_nodes WHERE build_id = pg_temp.draft()))
                        FROM public.build_nodes n, jsonb_array_elements(n.payload -> 'uses') u WHERE n.build_id = pg_temp.draft())
                     AND (SELECT count(*) FROM public.build_nodes n WHERE n.build_id = pg_temp.draft() AND n.payload ? 'uses') > 0,
  '1 ... links are uses, each naming a node of this draft');
SELECT pg_temp.check((pg_temp.node('rules-1')).source_ref -> 'composed' -> 'values' -> 'text' ->> 'source' = 'quoted'
                     AND NOT (pg_temp.node('rules-1')).source_ref -> 'composed' -> 'values' -> 'text' ? 'ref'
                     AND (SELECT "values" -> 'by_key' -> 'rules-1' -> 'refs' -> 'text' ->> 'source_id' FROM public.composed_drafts WHERE build_id = pg_temp.draft()) = 'src-rules-gemini',
  '1 ... each value''s source beside it, and where it came from on the draft''s own record');
SELECT pg_temp.check((SELECT client_id = 'claude-client' AND composed_by = 'Claude' AND revision = 1
                         AND jsonb_array_length(rebuilt) = 1 AND rebuilt -> 0 ->> 'key' = 'chart-1' AND rebuilt -> 0 -> 'settled' = 'null'::jsonb
                         AND jsonb_array_length(skipped) > 0 AND (counts ->> 'values')::int > 0
                    FROM public.composed_drafts WHERE build_id = pg_temp.draft()),
  '1 ... the record: client_id from the token, the rebuilt prompt flagged, what could not be stored, the counts');

-- ---------------------------------------------------------------------------
-- 2. Idempotent; refusals write nothing
-- ---------------------------------------------------------------------------
SELECT pg_temp.check((public.create_composed_draft(pg_temp.rows(), pg_temp.chk(), 'iht-key-0001') ->> 'build_id')::uuid = pg_temp.draft()
                     AND (SELECT count(*) FROM public.builds WHERE creator_id = (SELECT a FROM ids)) = 1,
  '2 the same key again is the same draft');
SELECT pg_temp.check(pg_temp.state($q$SELECT public.create_composed_draft(pg_temp.rows(), '{"errors":[{"code":"schema"}]}'::jsonb)$q$) = 'BGCHK',
  '2 a document the check did not pass is refused');
SELECT pg_temp.check(pg_temp.state($q$SELECT public.create_composed_draft(jsonb_set(pg_temp.rows(), '{nodes,0,type}', '"no_such_type"'), pg_temp.chk())$q$) = 'BGTYP',
  '2 a node type the registry lacks is refused');
SELECT pg_temp.check(pg_temp.state($q$SELECT public.create_composed_draft(jsonb_set(pg_temp.rows(), '{nodes,0,made_by}', '"nope"'), pg_temp.chk())$q$) = 'BGKEY',
  '2 a maker the draft does not hold is refused');
SELECT pg_temp.check((SELECT count(*) FROM public.builds WHERE creator_id = (SELECT a FROM ids)) = 1,
  '2 ... and none of them wrote a build');

-- ---------------------------------------------------------------------------
-- 3. A connector token cannot publish it
-- ---------------------------------------------------------------------------
SELECT pg_temp.check(pg_temp.touched(format('UPDATE public.builds SET status = %L, published_at = now() WHERE id = %L', 'published', pg_temp.draft())) <= 0
                     AND (SELECT status FROM public.builds WHERE id = pg_temp.draft()) = 'draft',
  '3 the connector cannot publish it through the Data API');
SELECT pg_temp.check(pg_temp.touched(format('DELETE FROM public.build_nodes WHERE build_id = %L', pg_temp.draft())) <= 0,
  '3 ... nor change its nodes directly');
SELECT pg_temp.check(pg_temp.state(format('SELECT public.settle_composed_rebuilt(%L, %L, %L)', pg_temp.draft(), (pg_temp.node('chart-1')).id, 'kept')) = '42501',
  '3 ... nor settle a rebuilt prompt');

-- ---------------------------------------------------------------------------
-- 4. Update
-- ---------------------------------------------------------------------------
SELECT pg_temp.check((SELECT r ->> 'stale' = 'true' AND (r ->> 'revision')::int = 1 AND (r ->> 'changed')::int = 0
                        FROM (SELECT public.update_composed_draft(pg_temp.draft(), 7,
                          '[{"op":"set_title","value":"Changed","origin":{"source":"ai_written"}}]') AS r) x)
                     AND (SELECT title FROM public.builds WHERE id = pg_temp.draft()) = 'Inheritance tax desk calculator',
  '4 a stale base revision changes nothing and answers with the current one');
INSERT INTO got SELECT 'upd', public.update_composed_draft(pg_temp.draft(), 1, jsonb_build_array(jsonb_build_object(
    'op', 'replace', 'key', 'chart-1', 'type', 'prompt', 'title', NULL,
    'payload', '{"text":"Quoted now","session":"typed-elsewhere"}'::jsonb,
    'values', '{"text":{"source":"quoted","ref":{"source_id":"s","entry":"e"}}}'::jsonb)));
SELECT pg_temp.check((SELECT (v ->> 'revision')::int FROM got WHERE k = 'upd') = 2
                     AND (pg_temp.node('chart-1')).payload ->> 'text' = 'Quoted now'
                     AND (pg_temp.node('chart-1')).payload ->> 'session' LIKE 'typed-%'
                     AND (pg_temp.node('chart-1')).payload ->> 'session' <> 'typed-elsewhere'
                     AND (SELECT jsonb_array_length(rebuilt) FROM public.composed_drafts WHERE build_id = pg_temp.draft()) = 0,
  '4 a fresh revision changes a step by key, keeps where it sits, and a quoted prompt is no longer rebuilt');
RESET ROLE;
UPDATE public.build_nodes SET payload = payload || '{"text":"The builder''s words"}' WHERE id = (pg_temp.node('rules-1')).id;
SET ROLE authenticated;
SELECT pg_temp.check(pg_temp.state(format('SELECT public.update_composed_draft(%L, 2, %L)', pg_temp.draft(),
                       '[{"op":"remove","key":"rules-1"}]')) = 'BGEDT'
                     AND (pg_temp.node('rules-1')).payload ->> 'text' = 'The builder''s words',
  '4 a node the builder changed is left alone');
SELECT pg_temp.check(pg_temp.state(format('SELECT public.update_composed_draft(%L, 2, %L)', pg_temp.draft(),
                       '[{"op":"remove","key":"data-1.1"},{"op":"remove","key":"nope"}]')) = 'BGKEY'
                     AND (pg_temp.node('data-1.1')).id IS NOT NULL,
  '4 all or nothing: an unknown key undoes the whole change');

-- ---------------------------------------------------------------------------
-- 5. Another builder; a revoked tool
-- ---------------------------------------------------------------------------
SELECT pg_temp.become((SELECT b FROM ids), 'claude-client');
SELECT pg_temp.check((SELECT count(*) FROM public.composed_drafts) = 0, '5 B cannot read A''s record');
SELECT pg_temp.check(pg_temp.state(format('SELECT public.update_composed_draft(%L, 2, %L)', pg_temp.draft(), '[]')) = 'BGNOF',
  '5 ... nor change A''s draft');
SELECT pg_temp.check(pg_temp.state(format('SELECT public.declare_draft_file(%L, %L, %L, 10, %L)', pg_temp.draft(), 'a.png', 'image/png', repeat('a', 64))) = 'BGNOF',
  '5 ... nor send files to it');
SELECT pg_temp.become((SELECT b FROM ids));
SELECT pg_temp.check(pg_temp.state(format('SELECT public.settle_composed_rebuilt(%L, %L, %L)', pg_temp.draft(), (SELECT id FROM public.build_nodes LIMIT 1), 'kept')) = 'BGNOF',
  '5 ... nor settle its prompts, from the browser either');
SELECT pg_temp.become((SELECT a FROM ids));
SELECT public.block_connector('claude-client');
SELECT pg_temp.become((SELECT a FROM ids), 'claude-client', -120);
SELECT pg_temp.check(pg_temp.state($q$SELECT public.create_composed_draft(pg_temp.rows(), pg_temp.chk(), 'iht-key-0002')$q$) = 'BGBLK'
                     AND pg_temp.state(format('SELECT public.update_composed_draft(%L, 2, %L)', pg_temp.draft(), '[]')) = 'BGBLK',
  '5 a tool revoked after its token was issued is refused');

-- ---------------------------------------------------------------------------
-- 6. The builder settles a rebuilt prompt, from the browser
-- ---------------------------------------------------------------------------
SELECT pg_temp.become((SELECT a FROM ids), 'other-client');
INSERT INTO got SELECT 'two', public.create_composed_draft(pg_temp.rows(), pg_temp.chk(), 'iht-key-0003', '{}', 'Claude');
SELECT pg_temp.become((SELECT a FROM ids));
SELECT public.settle_composed_rebuilt((SELECT (v ->> 'build_id')::uuid FROM got WHERE k = 'two'),
  (SELECT (r ->> 'node_id')::uuid FROM public.composed_drafts d, jsonb_array_elements(d.rebuilt) r
    WHERE d.build_id = (SELECT (v ->> 'build_id')::uuid FROM got WHERE k = 'two')), 'removed');
SELECT pg_temp.check((SELECT rebuilt -> 0 ->> 'settled' FROM public.composed_drafts WHERE build_id = (SELECT (v ->> 'build_id')::uuid FROM got WHERE k = 'two')) = 'removed'
                     AND NOT EXISTS (SELECT 1 FROM public.build_nodes WHERE build_id = (SELECT (v ->> 'build_id')::uuid FROM got WHERE k = 'two')
                                       AND source_ref -> 'composed' ->> 'key' = 'chart-1'),
  '6 Remove takes the rebuilt prompt out and records the choice');

-- ---------------------------------------------------------------------------
-- 7. Files
-- ---------------------------------------------------------------------------
SELECT pg_temp.become((SELECT a FROM ids), 'other-client');
INSERT INTO got SELECT 'file', public.declare_draft_file((SELECT (v ->> 'build_id')::uuid FROM got WHERE k = 'two'), 'chart.png', 'image/png', 1234, repeat('b', 64));
SELECT pg_temp.check((SELECT v ->> 'state' = 'declared' AND v ->> 'path' = (SELECT a FROM ids)::text || '/' || (SELECT v ->> 'build_id' FROM got WHERE k = 'two') || '/' || repeat('b', 64)
                        FROM got WHERE k = 'file'),
  '7 a declared file has its narrow path');
SELECT pg_temp.check(pg_temp.touched(format('INSERT INTO storage.objects (bucket_id, name, metadata) VALUES (%L, %L, %L)', 'draft-files',
                       (SELECT a FROM ids)::text || '/elsewhere/x', '{"size":1}')) = -1,
  '7 an upload anywhere it was not declared is refused');
SELECT pg_temp.check(pg_temp.touched(format('INSERT INTO storage.objects (bucket_id, name, metadata) VALUES (%L, %L, %L)', 'draft-files',
                       (SELECT v ->> 'path' FROM got WHERE k = 'file'), '{"size":1234}')) = 1,
  '7 ... where it was declared is taken');
SELECT pg_temp.check(public.check_draft_file((SELECT (v ->> 'build_id')::uuid FROM got WHERE k = 'two'), repeat('b', 64), true) = 'checked',
  '7 ... and checked by its size and the hash the connector read');
SELECT pg_temp.check(pg_temp.touched(format('INSERT INTO storage.objects (bucket_id, name, metadata) VALUES (%L, %L, %L)', 'draft-files',
                       (SELECT v ->> 'path' FROM got WHERE k = 'file'), '{"size":9}')) = -1,
  '7 ... after which nothing can be uploaded over it');
SELECT pg_temp.check(pg_temp.touched(format('INSERT INTO storage.objects (bucket_id, name, metadata) VALUES (%L, %L, %L)', 'build-media',
                       (SELECT a FROM ids)::text || '/x.png', '{"size":1}')) = -1,
  '7 a connector still writes no other bucket');

-- ---------------------------------------------------------------------------
-- 8. Ten a day
-- ---------------------------------------------------------------------------
DO $$
DECLARE i int;
BEGIN
  FOR i IN 1..8 LOOP PERFORM public.create_composed_draft(pg_temp.rows(), pg_temp.chk(), 'iht-day-' || lpad(i::text, 4, '0')); END LOOP;
END $$;
SELECT pg_temp.check(pg_temp.state($q$SELECT public.create_composed_draft(pg_temp.rows(), pg_temp.chk(), 'iht-day-0011')$q$) = 'BGDAY'
                     AND (SELECT count(*) FROM public.composed_drafts) = 10,
  '8 the eleventh composed draft today is refused');

-- ---------------------------------------------------------------------------
-- 9. MC-01's loop leaves these functions alone
-- ---------------------------------------------------------------------------
RESET ROLE;
SELECT pg_temp.check((SELECT bool_and(position('refuse_connector' IN p.prosrc) > 0 AND p.prosrc !~ 'PERFORM public\.refuse_connector\(\);\n\s*--')
                        FROM pg_proc p WHERE p.proname IN ('create_composed_draft', 'update_composed_draft', 'declare_draft_file', 'check_draft_file'))
                     AND (SELECT bool_and(p.prosrc !~ 'PERFORM public\.refuse_connector')
                            FROM pg_proc p WHERE p.proname IN ('create_composed_draft', 'update_composed_draft', 'declare_draft_file', 'check_draft_file')),
  '9 the four connector functions name refuse_connector and do not call it, so MC-01''s loop skips them');


-- ---------------------------------------------------------------------------
-- 10. Running MC-01 again does not undo MC-06, and neither drops the other's policies
-- ---------------------------------------------------------------------------
\ir ../migrations/20261224120000_mc01_connector_writes.sql
SELECT pg_temp.check((SELECT added_by FROM public.connector_write_buckets WHERE bucket_id = 'draft-files') = 'MC-06'
                     AND (SELECT added_by FROM public.connector_write_buckets WHERE bucket_id = 'imports') = 'MC-01',
  '10 after MC-01 runs again, draft-files is still listed, by MC-06');
SELECT pg_temp.check((SELECT count(*) FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects'
                        AND policyname LIKE 'MC-01 connector tokens %' AND (coalesce(qual, '') || coalesce(with_check, '')) LIKE '%connector_may_write_bucket%') = 3
                     AND (SELECT count(*) FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects'
                            AND policyname LIKE 'Draft files: %') = 6,
  '10 MC-01''s three storage policies read the list, and MC-06''s six are still there');
SELECT pg_temp.become((SELECT a FROM ids), 'other-client');
INSERT INTO got SELECT 'file2', public.declare_draft_file((SELECT (v ->> 'build_id')::uuid FROM got WHERE k = 'two'), 'table.csv', 'text/csv', 10, repeat('c', 64));
SELECT pg_temp.check(pg_temp.touched(format('INSERT INTO storage.objects (bucket_id, name, metadata) VALUES (%L, %L, %L)', 'draft-files',
                       (SELECT v ->> 'path' FROM got WHERE k = 'file2'), '{"size":10}')) = 1,
  '10 ... so a connector still uploads a declared file');
RESET ROLE;


-- ---------------------------------------------------------------------------
-- 11. "Written by Claude" on the description, until the builder edits it
-- ---------------------------------------------------------------------------
CREATE FUNCTION pg_temp.two() RETURNS uuid LANGUAGE sql AS $$ SELECT (v ->> 'build_id')::uuid FROM got WHERE k = 'two' $$;
CREATE FUNCTION pg_temp.desc_ai() RETURNS boolean LANGUAGE sql AS $$ SELECT description_ai FROM public.composed_drafts WHERE build_id = pg_temp.two() $$;
SELECT pg_temp.become((SELECT a FROM ids), 'other-client');
SELECT pg_temp.check(pg_temp.desc_ai(), '11 a description the tool wrote is tagged');
SELECT public.update_composed_draft(pg_temp.two(), (SELECT revision FROM public.composed_drafts WHERE build_id = pg_temp.two()),
  '[{"op":"set_description","value":"Works out the tax a client owes.","origin":{"source":"ai_written"}}]');
SELECT pg_temp.check(pg_temp.desc_ai(), '11 ... and still tagged when the tool writes it again');
SELECT pg_temp.become((SELECT a FROM ids));
UPDATE public.builds SET title = title WHERE id = pg_temp.two();
SELECT pg_temp.check(pg_temp.desc_ai(), '11 ... a save that leaves the description as it was keeps the tag');
UPDATE public.builds SET outcome = 'Works out inheritance tax for my clients.' WHERE id = pg_temp.two();
SELECT pg_temp.check(NOT pg_temp.desc_ai(), '11 ... and the builder''s edit drops it');
SELECT pg_temp.become((SELECT a FROM ids), 'other-client');
SELECT public.update_composed_draft(pg_temp.two(), (SELECT revision FROM public.composed_drafts WHERE build_id = pg_temp.two()),
  '[{"op":"set_description","value":"Quoted from the session.","origin":{"source":"quoted"}}]');
SELECT pg_temp.check(NOT pg_temp.desc_ai(), '11 a description the tool quoted is not tagged');
RESET ROLE;

ROLLBACK;
