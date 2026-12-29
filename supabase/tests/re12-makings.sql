-- =============================================================================
-- RE-12 — builds you're making
-- =============================================================================
-- Proves, in Postgres, what 20270120120000_re12_makings.sql claims:
--
--   0. The step rule is the page's: the same cases as src/lib/build/stepRule.test.ts
--   1. Started once: a copy of every step, with what it uses, what came back and nothing the builder kept private
--   2. Carried on, not started twice; a part, a session and a piece of a step
--   3. A tool is stopped at a Check until it is recorded, and past one that wasn't as expected until it is put right
--   4. Recorded, and the same again; what the person saw stands over what their AI says; changes from two tools both stay
--   5. The builder edits step 2 after the start: the copy doesn't change, and it says the build did. A like isn't an edit
--   6. Hidden, then deleted: what was reached stays, the rest can't be fetched
--   7. The builder, a stranger, nobody signed in, a revoked tool and a switched-off tool see nothing, by any function or table
--   8. Another tool needs Read your Sources, and is logged once an hour
--  15. RE-15: a change keeps its kind and words, and a finished one its maker's own draft, never by a tool
--   9. Finished, put away, taken back; fifty at most; no key is kept; gone with the account
--
-- USAGE, on a local database only:
--   supabase/tests/local/replay.sh re12 && psql -X -v ON_ERROR_STOP=1 -d re12 -f supabase/tests/re12-makings.sql
-- Run from the repository root. Everything runs in one transaction and is rolled back.
-- =============================================================================
\set ON_ERROR_STOP on
\pset format unaligned
\pset tuples_only on
BEGIN;

CREATE FUNCTION pg_temp.become(_sub uuid, _client text DEFAULT NULL) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  PERFORM set_config('request.jwt.claims', (jsonb_strip_nulls(jsonb_build_object('aud', 'authenticated', 'sub', _sub, 'role', 'authenticated',
    'iat', extract(epoch FROM now())::bigint - 60, 'exp', extract(epoch FROM now())::bigint + 3600, 'client_id', _client)))::text, true);
END;
$$;
CREATE FUNCTION pg_temp.check(_ok boolean, _label text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF _ok IS NOT TRUE THEN RAISE EXCEPTION 'RE-12 FAILED: %', _label; END IF;
  RAISE NOTICE 'ok  %', _label;
END;
$$;
CREATE FUNCTION pg_temp.raises(_sql text, _code text, _label text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  BEGIN
    EXECUTE _sql;
  EXCEPTION WHEN OTHERS THEN
    IF SQLSTATE = _code THEN RAISE NOTICE 'ok  %', _label; RETURN; END IF;
    RAISE EXCEPTION 'RE-12 FAILED: % (raised % %)', _label, SQLSTATE, SQLERRM;
  END;
  RAISE EXCEPTION 'RE-12 FAILED: % (nothing was raised)', _label;
END;
$$;
GRANT EXECUTE ON FUNCTION pg_temp.become(uuid, text), pg_temp.check(boolean, text), pg_temp.raises(text, text, text) TO anon, authenticated;

CREATE TEMP TABLE ids AS SELECT
  '12000000-0000-4000-8000-00000000000a'::uuid AS a,      -- makes it
  '12000000-0000-4000-8000-00000000000b'::uuid AS b,      -- built it
  '12000000-0000-4000-8000-00000000000c'::uuid AS c,      -- a stranger
  '12000000-0000-4000-8000-0000000000b1'::uuid AS build;
GRANT SELECT ON ids TO anon, authenticated;
INSERT INTO auth.users (id, email, invited_at) SELECT unnest(ARRAY[a, b, c]), unnest(ARRAY['re12a@example.com', 're12b@example.com', 're12c@example.com']), now() FROM ids;
INSERT INTO public.profiles (id, username) SELECT unnest(ARRAY[a, b, c]), unnest(ARRAY['re12_a', 're12_b', 're12_c']) FROM ids ON CONFLICT (id) DO UPDATE SET username = excluded.username;
INSERT INTO public.node_types (key) SELECT k FROM unnest(ARRAY['command', 'text']) k WHERE NOT EXISTS (SELECT 1 FROM public.node_types t WHERE t.key = k);

-- ---------------------------------------------------------------------------
-- 0. The step rule
-- ---------------------------------------------------------------------------
\set rule `cat supabase/tests/re12-steps.json`
CREATE TEMP TABLE rule AS SELECT ord, c FROM jsonb_array_elements(:'rule'::jsonb -> 'cases') WITH ORDINALITY x(c, ord);
DO $$
DECLARE
  _c record;
  _build constant uuid := '12000000-0000-4000-8000-0000000000b0';
BEGIN
  FOR _c IN SELECT * FROM rule ORDER BY ord LOOP
    INSERT INTO public.builds (id, creator_id, title, slug, status, published_at) SELECT _build, b, 'Rule', 're12-rule', 'published', now() FROM ids;
    INSERT INTO public.build_nodes (id, build_id, parent_id, position, type, title, payload, source_ref)
    SELECT (n ->> 'id')::uuid, _build, (n ->> 'parent_id')::uuid, (n ->> 'position')::int, n ->> 'type', n ->> 'title', n -> 'payload', nullif(n -> 'source_ref', 'null'::jsonb)
      FROM jsonb_array_elements(_c.c -> 'nodes') n ORDER BY n ->> 'parent_id' NULLS FIRST;
    PERFORM pg_temp.check((SELECT to_jsonb(steps) FROM public.build_step_ids(_build)) = _c.c -> 'steps', '0 ' || (_c.c ->> 'name'));
    DELETE FROM public.builds WHERE id = _build;
  END LOOP;
END
$$;

-- ---------------------------------------------------------------------------
-- The build: two parts, three sessions, two of them side by side
-- ---------------------------------------------------------------------------
CREATE FUNCTION pg_temp.n(_n int) RETURNS uuid LANGUAGE sql IMMUTABLE AS $$ SELECT ('12000000-0000-4000-8000-' || lpad(_n::text, 12, '0'))::uuid $$;
GRANT EXECUTE ON FUNCTION pg_temp.n(int) TO authenticated;
INSERT INTO public.builds (id, creator_id, title, slug, status, published_at, outcome, making)
SELECT build, b, 'Edinburgh calculator', 're12-calc', 'published', now(), 'Works out the tax on an estate', '{
  "session_order": ["s1", "s2", "s3"],
  "sessions_meta": {"s1": {"title": "Read the rules", "tool": "Claude Code", "workstream": "ws-1", "secret_note": "not for you"},
                    "s2": {"title": "The page", "workstream": "ws-2", "parallelWith": ["s3"]}, "s3": {"title": "The sums", "workstream": "ws-2"}},
  "workstreams": [{"key": "ws-1", "name": "Rules"}, {"key": "ws-2", "name": "Calculator"}]}'::jsonb FROM ids;
INSERT INTO public.build_nodes (id, build_id, parent_id, position, type, title, payload)
SELECT pg_temp.n(v.n), ids.build, pg_temp.n(v.parent), v.position, v.type, v.title, v.payload::jsonb FROM ids, (VALUES
  (1, NULL::int, 0, 'dataset', 'House rules', '{"setup": {"kind": "rules", "session": "s1"}, "text": "Plain words"}'),
  (2, NULL, 1, 'prompt', 'Read the bands', '{"session": "s1", "text": "Read the bands for {city}", "uses": [{"kind": "file", "node_id": "12000000-0000-4000-8000-000000000003"}]}'),
  (3, NULL, 2, 'document', NULL, '{"step": true, "session": "s1", "title": "rules.pdf"}'),
  (4, NULL, 3, 'code', 'bands.ts', '{"session": "s1", "made_by": "12000000-0000-4000-8000-000000000002", "code": "export const bands = [325000];"}'),
  (5, NULL, 4, 'eval_run', NULL, '{"session": "s1", "tested": "The bands match", "seen": "Three bands"}'),
  (6, NULL, 5, 'prompt', 'Draw the page', '{"session": "s2", "text": "Draw it", "uses": [{"kind": "output", "node_id": "12000000-0000-4000-8000-000000000004"}]}'),
  (7, 6, 0, 'dataset', 'Estates', '{"sample": "a private row", "sample_public": false, "columns": 3}'),
  (8, NULL, 6, 'prompt', 'Do the sums', '{"session": "s3", "text": "Add it up"}'),
  (9, NULL, 7, 'eval_run', NULL, '{"session": "s3", "tested": "The sums"}'),
  (10, NULL, 8, 'manual_step', 'Post it', '{"text": "Press Publish"}')) v(n, parent, position, type, title, payload);
INSERT INTO public.connector_permissions (user_id, client_id, drafts_write, sources_read)
SELECT a, 'claude-code', true, false FROM ids UNION ALL SELECT a, 'reads', true, true FROM ids UNION ALL SELECT a, 'noreads', true, false FROM ids UNION ALL SELECT a, 'off', false, true FROM ids;

-- ---------------------------------------------------------------------------
-- 1. Started
-- ---------------------------------------------------------------------------
SET ROLE authenticated;
SELECT pg_temp.become((SELECT a FROM ids), 'claude-code');
SELECT public.start_making((SELECT build FROM ids), 'harness', _wants => 'Use Edinburgh') AS started \gset
SELECT (:'started'::jsonb) ->> 'id' AS m \gset
SELECT pg_temp.check((:'started'::jsonb) @> '{"title": "Edinburgh calculator", "builder": "re12_b", "step_count": 6, "on_step": 1, "done": 0, "changed": 0, "state": "making", "wants": "Use Edinburgh", "served": true, "build_changed": false, "reused": false}', '1 started: six steps, on the first, and nothing done');
SELECT public.making_state(:'m') AS st \gset
-- RE-14: what it asks for, without giving a step. Code's braces ask for nothing, and a Check is told without being reached.
SELECT pg_temp.check((SELECT o -> 'variables' = '[{"name": "city", "at": [1], "description": null}]' AND o #> '{checks,0,payload}' @> '{"tested": "The bands match"}' AND jsonb_array_length(o -> 'checks') = 2
  FROM public.making_outline(:'m') o), '14 the outline: its variables and its Checks');
SELECT pg_temp.check(NOT (public.making_state(:'m') #>> '{steps,2,reached}')::boolean, '14 and no step is reached by it');
SELECT pg_temp.check((SELECT string_agg(coalesce(s ->> 'title', '-'), ' | ' ORDER BY (s ->> 'at')::int) FROM jsonb_array_elements((:'st'::jsonb) -> 'steps') s)
  = 'Read the bands | The bands match | Draw the page | Do the sums | The sums | Post it', '1 its steps in the page''s order, without what was sent or made');
SELECT pg_temp.check(NOT (:'st')::text ~ 'Read the bands for|325000|not for you|private row', '1 listing it gives no step''s text, and nothing the builder kept');
SELECT pg_temp.check((:'st'::jsonb) #> '{frame,beside}' = '{"s2": ["s3"], "s3": ["s2"]}' AND (:'st'::jsonb) #>> '{frame,setup,0,title}' = 'House rules', '1 which sessions ran side by side, and what is set up first');
SELECT public.making_step_copies(:'m', '{1}') -> 0 -> 'step' AS one \gset
SELECT pg_temp.check((:'one'::jsonb) #>> '{payload,text}' = 'Read the bands for {city}'
  AND (SELECT string_agg((p ->> 'is') || ' ' || coalesce(p ->> 'title', p #>> '{payload,title}'), ', ') FROM jsonb_array_elements((:'one'::jsonb) -> 'pieces') p) = 'used rules.pdf, made bands.ts',
  '1 a step''s copy is its prompt as written, what was sent with it and what came back');

-- ---------------------------------------------------------------------------
-- 2. Not twice; and less than the whole
-- ---------------------------------------------------------------------------
SELECT pg_temp.check((SELECT (r ->> 'id') = :'m' AND (r ->> 'reused')::boolean AND r ->> 'wants' = 'Use Edinburgh' FROM public.start_making((SELECT build FROM ids), 'harness') r), '2 starting it again carries it on, and keeps what they wanted');
SELECT public.start_making((SELECT build FROM ids), 'chat', 'part', 'ws-2') AS part \gset
SELECT pg_temp.check((:'part'::jsonb) @> '{"step_count": 3, "what_name": "Calculator"}', '2 a part is the steps of its sessions');
SELECT pg_temp.check((public.making_step_copies((:'part'::jsonb ->> 'id')::uuid, '{1}') #> '{0,step,pieces}') @> '[{"is": "used", "from": 1, "payload": {"made_by": "12000000-0000-4000-8000-000000000002"}}]', '2 what it needs from a step that isn''t in it comes whole, with that step''s number');
SELECT pg_temp.check((public.making_step_copies((:'part'::jsonb ->> 'id')::uuid, '{1}') -> 0) @> '{"at": 1, "number": 3}', '2 and a step keeps its number on the page');
SELECT pg_temp.check((SELECT r ->> 'step_count' = '2' AND r ->> 'what_name' = 'The sums' FROM public.start_making((SELECT build FROM ids), 'chat', 'session', 's3') r), '2 a session');
SELECT pg_temp.check((SELECT r ->> 'what_key' = pg_temp.n(6)::text FROM public.start_making((SELECT build FROM ids), 'chat', 'step', pg_temp.n(7)::text) r), '2 a piece inside a step is made with its step');
SELECT pg_temp.check((SELECT r ->> 'what_key' = pg_temp.n(2)::text FROM public.start_making((SELECT build FROM ids), 'chat', 'step', pg_temp.n(4)::text) r), '2 and what a step made, with the step that made it');
SELECT pg_temp.raises($q$SELECT public.start_making((SELECT build FROM ids), 'chat', 'part', 'ws-9')$q$, 'BGNOF', '2 a part that isn''t there');
SELECT pg_temp.raises($q$SELECT public.start_making((SELECT build FROM ids), 'page')$q$, 'BGARG', '2 a tool can''t say it is the page');
SELECT pg_temp.raises($q$SELECT public.start_making(pg_temp.n(99), 'chat')$q$, 'BGNOF', '2 a build that isn''t there');

-- ---------------------------------------------------------------------------
-- 3. Stopped at a Check
-- ---------------------------------------------------------------------------
SELECT pg_temp.check(public.record_making_step(:'m', 1, '{"done": true, "changes": [{"what": "Edinburgh, not Glasgow", "why": "You asked for it"}]}') @> '{"done": true, "next": 2}', '3 the first is done, and the Check is next');
SELECT pg_temp.raises(format('SELECT public.making_step_copies(%L, ''{3}'')', :'m'), 'BGCHK', '3 nothing past the Check until it is recorded');
SELECT pg_temp.raises(format('SELECT public.record_making_step(%L, 3, ''{"done": true}'')', :'m'), 'BGNOF', '3 and a step not given yet can''t be recorded');
SELECT pg_temp.check(jsonb_array_length(public.making_step_copies(:'m', '{2}')) = 1, '3 the Check itself is given');
SELECT pg_temp.raises(format('SELECT public.record_making_step(%L, 2, ''{"outcome": "skipped"}'')', :'m'), 'BGARG', '3 an AI doesn''t skip one');
SELECT pg_temp.check(public.record_making_step(:'m', 2, '{"outcome": "not_as_expected", "got": "Two bands"}') @> '{"done": false, "next": 2, "said_by": "your_ai"}', '3 not as expected: the same step is next');
SELECT pg_temp.raises(format('SELECT public.making_step_copies(%L, ''{3}'')', :'m'), 'BGCHK', '3 and nothing after it');
SELECT pg_temp.raises(format('SELECT public.record_making_step(%L, 2, ''{"go_on": true}'')', :'m'), 'BGARG', '3 an AI doesn''t decide to go on');
SELECT pg_temp.check(public.record_making_step(:'m', 2, '{"go_on": true, "by": "you"}') @> '{"done": true, "went_on": true, "next": 3, "outcome": "not_as_expected"}', '3 the person does, and it is recorded as theirs');
SELECT pg_temp.check(public.record_making_step(:'m', 2, '{"outcome": "as_expected", "got": "Three bands"}') @> '{"done": true, "went_on": false, "outcome": "as_expected"}', '3 put right, it is as expected');
SELECT pg_temp.check(jsonb_array_length(public.making_step_copies(:'m', '{3,4}')) = 2, '3 two that ran side by side are given together');
SELECT pg_temp.raises(format('SELECT public.making_step_copies(%L, ''{6}'')', :'m'), 'BGCHK', '3 what comes after both waits for the Check in either');

-- ---------------------------------------------------------------------------
-- 4. Recorded, and again
-- ---------------------------------------------------------------------------
SELECT public.record_making_step(:'m', 1, '{"done": true, "changes": [{"what": "Edinburgh, not Glasgow", "why": "You asked for it"}]}') AS twice \gset
SELECT pg_temp.check(jsonb_array_length((:'twice'::jsonb) -> 'changes') = 1, '4 the same change twice is one');
SELECT pg_temp.become((SELECT a FROM ids), 'reads');
SELECT pg_temp.check(jsonb_array_length(public.record_making_step(:'m', 1, '{"changes": [{"what": "In pounds"}]}') -> 'changes') = 2, '4 another tool writes the same step, and both changes stay');
SELECT pg_temp.become((SELECT a FROM ids));
SELECT pg_temp.check(public.record_making_step(:'m', 2, '{"outcome": "not_as_expected", "got": "Four"}') @> '{"said_by": "you", "next": 2}', '4 in the browser it is the person who says so');
SELECT pg_temp.become((SELECT a FROM ids), 'claude-code');
SELECT pg_temp.check(public.record_making_step(:'m', 2, '{"outcome": "as_expected"}') @> '{"outcome": "not_as_expected", "said_by": "you", "stands": true}', '4 and their AI doesn''t say otherwise over them');
SELECT pg_temp.check(public.record_making_step(:'m', 2, '{"outcome": "as_expected", "by": "you"}') @> '{"outcome": "as_expected", "next": 3}', '4 unless they do');
SELECT pg_temp.raises(format('SELECT public.record_making_step(%L, 1, ''{"outcome": "as_expected"}'')', :'m'), 'BGARG', '4 only a Check has an outcome');

-- ---------------------------------------------------------------------------
-- 5. The builder edits it
-- ---------------------------------------------------------------------------
RESET ROLE;
UPDATE public.builds SET updated_at = now() + interval '1 day' FROM ids WHERE id = ids.build;
SELECT pg_temp.check(NOT (public.making_said(m) ->> 'build_changed')::boolean, '5 a like or a new cover isn''t an edit') FROM public.makings m WHERE id = :'m';
UPDATE public.build_nodes SET payload = payload || '{"text": "Something else"}' WHERE id IN (pg_temp.n(2), pg_temp.n(10));
SET ROLE authenticated;
SELECT pg_temp.become((SELECT a FROM ids), 'claude-code');
SELECT pg_temp.check((public.making_state(:'m') ->> 'build_changed')::boolean, '5 it says the build changed');
SELECT pg_temp.check(public.making_step_copies(:'m', '{1}') #>> '{0,step,payload,text}' = 'Read the bands for {city}', '5 a reached step''s copy doesn''t change');
SELECT pg_temp.become((SELECT a FROM ids));
SELECT pg_temp.check(public.making_step_copies(:'m', '{5}') #>> '{0,step,payload,tested}' = 'The sums', '5 in the browser any step opens');
SELECT pg_temp.check((SELECT count(*) FROM public.making_steps WHERE making_id = :'m') = 5, '5 and the owner reads the rows of those they reached, and no other');

-- ---------------------------------------------------------------------------
-- 7. Everyone else (before the build goes)
-- ---------------------------------------------------------------------------
CREATE TEMP TABLE said ON COMMIT DROP AS SELECT 1 AS none WHERE false;
DO $$
DECLARE
  _who record;
  _m uuid := (SELECT id FROM public.makings WHERE what = 'build' LIMIT 1);
BEGIN
  FOR _who IN SELECT b AS id, NULL::text AS client, 'the builder' AS name FROM ids UNION ALL SELECT b, 'claude-code', 'the builder''s tool' FROM ids UNION ALL SELECT c, NULL, 'a stranger' FROM ids LOOP
    PERFORM pg_temp.become(_who.id, _who.client);
    PERFORM pg_temp.check((SELECT count(*) FROM public.makings) = 0 AND (SELECT count(*) FROM public.making_steps) = 0, '7 ' || _who.name || ' reads no row');
    PERFORM pg_temp.check(public.list_makings() = '{"items": [], "hidden": 0}', '7 ' || _who.name || ' lists nothing');
    PERFORM pg_temp.raises(format('SELECT public.making_state(%L)', _m), 'BGNOF', '7 ' || _who.name || ' can''t open it');
    PERFORM pg_temp.raises(format('SELECT public.making_outline(%L)', _m), 'BGNOF', '14 nor its outline');
    PERFORM pg_temp.raises(format('SELECT public.making_step_copies(%L, ''{1}'')', _m), 'BGNOF', '7 ' || _who.name || ' can''t read a copy');
    PERFORM pg_temp.raises(format('SELECT public.record_making_step(%L, 1, ''{}'')', _m), 'BGNOF', '7 ' || _who.name || ' can''t write to it');
    PERFORM pg_temp.raises(format('SELECT public.set_making(%L, ''{"state": "put_away"}'')', _m), CASE WHEN _who.client IS NULL THEN 'BGNOF' ELSE 'BGARG' END, '7 ' || _who.name || ' can''t put it away');
  END LOOP;
  PERFORM pg_temp.become((SELECT b FROM ids));
  -- What the builder can read about their own build says nothing of it: the row, the published answer and their notifications.
  PERFORM pg_temp.check((SELECT count(*) FROM public.notifications WHERE recipient_id = (SELECT b FROM ids)) = 0, '7 the builder is told nothing');
  PERFORM pg_temp.check(NOT (public.published_build((SELECT build FROM ids))::text || (SELECT to_jsonb(x)::text FROM public.builds x WHERE x.id = (SELECT build FROM ids))) ~* 'making_id|re12_a|being made', '7 and their build carries no trace');
END
$$;
SELECT pg_temp.raises('INSERT INTO public.makings (user_id, title, place, stamp, step_count) SELECT a, ''x'', ''page'', ''x'', 1 FROM ids', '42501', '7 nobody writes the table itself');
SELECT pg_temp.become((SELECT a FROM ids), 'claude-code');
SELECT pg_temp.check((SELECT count(*) FROM public.makings) = 0, '7 a tool reads it only through the functions');
SELECT pg_temp.become((SELECT a FROM ids), 'off');
SELECT pg_temp.raises(format('SELECT public.making_state(%L)', :'m'), 'BGSWT', '7 a tool with Compose drafts off');
SELECT pg_temp.raises('SELECT public.list_makings()', 'BGSWT', '7 nor lists them');
RESET ROLE;
SELECT pg_temp.check(NOT has_function_privilege('anon', 'public.list_makings(integer)', 'EXECUTE') AND NOT has_function_privilege('anon', 'public.making_state(uuid)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.making_stamp(uuid)', 'EXECUTE') AND NOT has_table_privilege('anon', 'public.makings', 'SELECT'), '7 nobody signed out');
INSERT INTO public.blocked_grants (user_id, client_id) SELECT a, 'gone' FROM ids;
SET ROLE authenticated;
SELECT pg_temp.become((SELECT a FROM ids), 'gone');
SELECT pg_temp.raises(format('SELECT public.making_state(%L)', :'m'), 'BGBLK', '7 a revoked tool');
SELECT pg_temp.raises('SELECT public.list_makings()', 'BGBLK', '7 a revoked tool lists nothing');
SELECT pg_temp.raises(format('SELECT public.record_making_step(%L, 1, ''{}'')', :'m'), 'BGBLK', '7 nor writes');

-- ---------------------------------------------------------------------------
-- 8. Another tool
-- ---------------------------------------------------------------------------
SELECT pg_temp.become((SELECT a FROM ids), 'noreads');
SELECT pg_temp.raises(format('SELECT public.making_state(%L)', :'m'), 'BGSCP', '8 another tool without Read your Sources');
SELECT pg_temp.raises(format('SELECT public.making_outline(%L)', :'m'), 'BGSCP', '14 nor its outline');
SELECT pg_temp.check(public.list_makings() @> '{"items": [], "hidden": 5}', '8 is told how many there are, and no more');
SELECT pg_temp.become((SELECT a FROM ids), 'reads');
SELECT pg_temp.check((public.making_state(:'m') ->> 'id') = :'m', '8 with it, it carries on');
RESET ROLE;
SELECT pg_temp.check((SELECT count(*) = 1 FROM public.source_reads WHERE client_id = 'reads' AND kind = 'making' AND making_id = :'m') AND NOT EXISTS (SELECT 1 FROM public.source_reads WHERE client_id = 'claude-code'),
  '8 and is logged once an hour; the one that started it isn''t');

-- ---------------------------------------------------------------------------
-- 9. Finished, put away, taken back
-- ---------------------------------------------------------------------------
SET ROLE authenticated;
SELECT pg_temp.become((SELECT a FROM ids));
SELECT pg_temp.check(public.set_making(:'m', '{"variables": {"city": "Edinburgh", "openai_api_key": "sk-abc"}}') -> 'variables' = '{"city": "Edinburgh"}', '9 their values are kept, and never a key');
SELECT pg_temp.check(public.set_making(:'m', '{"state": "put_away"}') ->> 'state' = 'put_away', '9 put away');
SELECT pg_temp.check(public.start_making((SELECT build FROM ids), 'page') @> jsonb_build_object('id', :'m', 'state', 'making', 'reused', true), '9 started again, it is the same one');
SELECT public.record_making_step(:'m', s, '{"done": true}') FROM unnest(ARRAY[3, 4]) s \g /dev/null
SELECT pg_temp.check(public.record_making_step(:'m', 6, '{"done": true}') @> '{"next": 5, "state": "making", "left": 1}', '9 the last done with a Check still open isn''t finished');
SELECT pg_temp.check(public.record_making_step(:'m', 5, '{"outcome": "skipped"}') @> '{"state": "finished", "left": 0, "next": null}', '9 skipped by the person, nothing is left');
SELECT pg_temp.check((public.start_making((SELECT build FROM ids), 'page') ->> 'id') <> :'m', '9 after finishing, making it again is a new one');

-- 15. Their own version of it (RE-15)
SELECT pg_temp.check(public.record_making_step(:'m', 2, '{"changes": [{"what": "Firm named", "why": "Ours", "kind": "changed", "text": "Put {firm} on it."}, {"what": "Not needed", "kind": "left_out"}, {"what": "Say it aloud", "kind": "added", "text": "Read it back."}]}') -> 'changes'
  @> '[{"what": "Firm named", "why": "Ours", "text": "Put {firm} on it."}, {"what": "Not needed", "kind": "left_out"}, {"what": "Say it aloud", "kind": "added", "text": "Read it back."}]', '15 a change keeps its kind and the words sent');
SELECT pg_temp.raises(format('SELECT public.record_making_step(%L, 2, ''{"changes": [{"what": "x", "kind": "moved"}]}'')', :'m'), 'BGARG', '15 a kind there isn''t');
SELECT pg_temp.raises(format('SELECT public.record_making_step(%L, 2, ''{"changes": [{"what": "x", "kind": "left_out", "text": "y"}]}'')', :'m'), 'BGARG', '15 a step left out has no words');
SELECT pg_temp.raises(format('SELECT public.record_making_step(%L, 2, jsonb_build_object(''changes'', jsonb_build_array(jsonb_build_object(''what'', ''x'', ''text'', repeat(''a'', 40001)))))', :'m'), 'BGARG', '15 nor more than it holds');
SELECT pg_temp.check(public.record_making_step(:'m', 6, '{"done": true}') ->> 'slug' = (SELECT slug FROM public.builds WHERE id = (SELECT build FROM ids)), '15 finished, it says where the version is prepared');
INSERT INTO public.builds (id, creator_id, title, slug, status, parent_build_id) SELECT '15000000-0000-4000-8000-000000000001', a, 'Mine', 're15-mine', 'draft', build FROM ids;
INSERT INTO public.builds (id, creator_id, title, slug, status) SELECT '15000000-0000-4000-8000-000000000002', a, 'Not of it', 're15-other', 'draft' FROM ids;
SELECT pg_temp.check(public.set_making(:'m', '{"version_id": "15000000-0000-4000-8000-000000000001"}') -> 'version' = '{"id": "15000000-0000-4000-8000-000000000001", "slug": "re15-mine", "posted": false}', '15 the list knows the draft');
SELECT pg_temp.raises(format('SELECT public.set_making(%L, ''{"version_id": "15000000-0000-4000-8000-000000000002"}'')', :'m'), 'BGNOF', '15 a build that isn''t a rebuild of it');
SELECT pg_temp.raises(format('SELECT public.set_making(%L, jsonb_build_object(''version_id'', %L::text))', :'m', (SELECT build FROM ids)), 'BGNOF', '15 or somebody else''s');
SELECT pg_temp.become((SELECT a FROM ids), 'claude-code');
SELECT pg_temp.raises(format('SELECT public.set_making(%L, ''{"version_id": "15000000-0000-4000-8000-000000000001"}'')', :'m'), 'BGARG', '15 a connected tool can''t say it');
SELECT pg_temp.become((SELECT a FROM ids));
DELETE FROM public.builds WHERE id = '15000000-0000-4000-8000-000000000001';
SELECT pg_temp.check(jsonb_typeof(public.making_state(:'m') -> 'version') = 'null', '15 the draft deleted, it can be made again');

-- 6. Hidden, then deleted
SELECT (SELECT id FROM public.makings WHERE what = 'build' AND state = 'making') AS again \gset
SELECT public.making_step_copies(:'again', '{1}') \g /dev/null
RESET ROLE;
UPDATE public.builds SET is_hidden = true FROM ids WHERE id = ids.build;
SET ROLE authenticated;
SELECT pg_temp.become((SELECT a FROM ids));
SELECT pg_temp.check(public.making_step_copies(:'again', '{1}') #>> '{0,step,payload,text}' = 'Something else', '6 hidden: the step reached is still theirs');
SELECT pg_temp.raises(format('SELECT public.making_step_copies(%L, ''{2}'')', :'again'), 'BGGON', '6 and the rest can''t be fetched');
SELECT pg_temp.check((SELECT NOT (r ->> 'served')::boolean AND r ->> 'title' = 'Edinburgh calculator' AND r #> '{steps,1}' @> '{"title": null, "can_read": false}' AND NOT (r -> 'frame') ? 'setup' FROM public.making_state(:'again') r), '6 it says so, and says nothing of what they hadn''t reached');
RESET ROLE;
UPDATE public.builds SET is_hidden = false FROM ids WHERE id = ids.build;
SET ROLE authenticated;
SELECT pg_temp.check(jsonb_array_length(public.making_step_copies(:'again', '{2}')) = 1, '6 shown again, it can be');
SELECT pg_temp.become((SELECT b FROM ids));
WITH gone AS (DELETE FROM public.builds WHERE id = (SELECT build FROM ids) RETURNING 1) SELECT pg_temp.check((SELECT count(*) = 1 FROM gone), '6 the builder can delete their build, and isn''t told');
SELECT pg_temp.become((SELECT a FROM ids));
SELECT pg_temp.check((SELECT r @> '{"build_id": null, "title": "Edinburgh calculator", "builder": "re12_b", "served": false, "build_changed": false, "step_count": 6}' AND jsonb_array_length(r -> 'steps') = 2 FROM public.making_state(:'again') r), '6 deleted: its name and the two steps reached stay');
SELECT pg_temp.check(public.making_step_copies(:'again', '{1,2}') #>> '{0,step,payload,text}' = 'Something else', '6 and can be read');
SELECT pg_temp.raises(format('SELECT public.making_step_copies(%L, ''{3}'')', :'again'), 'BGGON', '6 the others are gone');
RESET ROLE;

-- 9, again. Fifty, and with the account
INSERT INTO public.builds (id, creator_id, title, slug, status, published_at) SELECT ('12000000-0000-4000-8000-1' || lpad(i::text, 11, '0'))::uuid, b, 'B' || i, 're12-b' || i, 'published', now() FROM ids, generate_series(1, 51) i;
INSERT INTO public.build_nodes (build_id, position, type, payload) SELECT ('12000000-0000-4000-8000-1' || lpad(i::text, 11, '0'))::uuid, 0, 'prompt', '{"text": "x"}' FROM generate_series(1, 51) i;
UPDATE public.makings SET state = 'put_away' WHERE user_id = (SELECT a FROM ids);
SET ROLE authenticated;
SELECT count(public.start_making(('12000000-0000-4000-8000-1' || lpad(i::text, 11, '0'))::uuid, 'page')) FROM generate_series(1, 50) i \g /dev/null
SELECT pg_temp.raises($q$SELECT public.start_making('12000000-0000-4000-8000-100000000051', 'page')$q$, 'BGOPN', '9 fifty being made at once, and no more');
SELECT pg_temp.raises(format('SELECT public.set_making(%L, ''{"state": "making"}'')', :'again'), 'BGOPN', '9 nor one taken back');
RESET ROLE;
DELETE FROM auth.users WHERE id = (SELECT a FROM ids);
SELECT pg_temp.check((SELECT count(*) FROM public.makings) = 0 AND (SELECT count(*) FROM public.making_steps) = 0, '9 gone with the account');
ROLLBACK;
