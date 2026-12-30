-- =============================================================================
-- RE-02 — the breakdown
-- =============================================================================
-- Proves, in Postgres, what 20270116120000_re02_breakdowns.sql claims:
--
--   1. The tool that started one works on it with Compose drafts; the same call twice changes nothing
--   2. Listing again never undoes a reading; a changed file does
--   3. One bad finding is refused by itself, and says which and why, never what
--   4. A pass is done only when its units were read in it, and it led to a detail or was said to lead to none
--   5. Four that ask get four different passes; one that ran out is offered again; a done one twice changes nothing
--   6. Another tool needs Read your Sources, and its reads are logged apart from the sixty an hour
--   7. Another person, nobody signed in, a revoked tool and a switched-off tool get nothing; no tool reads the tables
--   8. Nothing is written once its build is posted, and a posted build's rows say nothing of it
--   9. Limits: five in progress, 5,000 units, 5,000 details, 200 questions, 200 in a call
--  10. Deleted by the builder, never by a tool; with the account; and 90 days after it was last worked on
--
-- Two writers at once are in supabase/tests/local/re02-races.sh.
--
-- USAGE, on a local database only:
--   supabase/tests/local/replay.sh re02 && psql -X -v ON_ERROR_STOP=1 -d re02 -f supabase/tests/re02-breakdowns.sql
-- Everything runs in one transaction and is rolled back.
-- =============================================================================
\set ON_ERROR_STOP on
\pset format unaligned
\pset tuples_only on
BEGIN;

CREATE FUNCTION pg_temp.become(_sub uuid, _client text DEFAULT NULL) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE
  _claims jsonb := jsonb_build_object(
    'iss', 'https://zybdotagjwektucfdkri.supabase.co/auth/v1', 'aud', 'authenticated', 'sub', _sub,
    'role', 'authenticated', 'iat', extract(epoch FROM now())::bigint - 60,
    'exp', extract(epoch FROM now())::bigint + 3600);
BEGIN
  IF _client IS NOT NULL THEN _claims := _claims || jsonb_build_object('client_id', _client); END IF;
  PERFORM set_config('request.jwt.claims', _claims::text, true);
END;
$$;
GRANT EXECUTE ON FUNCTION pg_temp.become(uuid, text) TO anon, authenticated;

CREATE FUNCTION pg_temp.check(_ok boolean, _label text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF _ok IS NOT TRUE THEN RAISE EXCEPTION 'RE-02 FAILED: %', _label; END IF;
  RAISE NOTICE 'ok  %', _label;
END;
$$;
GRANT EXECUTE ON FUNCTION pg_temp.check(boolean, text) TO anon, authenticated;

-- Runs _sql and passes when it raises _code (a SQLSTATE), fails otherwise.
CREATE FUNCTION pg_temp.raises(_sql text, _code text, _label text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  BEGIN
    EXECUTE _sql;
  EXCEPTION WHEN OTHERS THEN
    IF SQLSTATE = _code THEN RAISE NOTICE 'ok  %', _label; RETURN; END IF;
    RAISE EXCEPTION 'RE-02 FAILED: % (raised % %)', _label, SQLSTATE, SQLERRM;
  END;
  RAISE EXCEPTION 'RE-02 FAILED: % (nothing was raised)', _label;
END;
$$;
GRANT EXECUTE ON FUNCTION pg_temp.raises(text, text, text) TO anon, authenticated;

CREATE TEMP TABLE ids AS SELECT
  '02000000-0000-4000-8000-00000000000a'::uuid AS a,     -- the builder
  '02000000-0000-4000-8000-00000000000b'::uuid AS b,     -- someone else
  '02000000-0000-4000-8000-0000000000b1'::uuid AS draft; -- a's composed draft
GRANT SELECT ON ids TO anon, authenticated;
INSERT INTO auth.users (id, email, invited_at) SELECT a, 're02a@example.com', now() FROM ids UNION ALL SELECT b, 're02b@example.com', now() FROM ids;
INSERT INTO public.profiles (id, username) SELECT a, 're02_a' FROM ids UNION ALL SELECT b, 're02_b' FROM ids ON CONFLICT (id) DO NOTHING;
INSERT INTO public.builds (id, creator_id, title, slug, status) SELECT draft, a, 'Invoice reader', 're02-draft', 'draft' FROM ids;
INSERT INTO public.composed_drafts (build_id, user_id) SELECT draft, a FROM ids;
INSERT INTO public.connector_permissions (user_id, client_id, drafts_write, sources_read)
SELECT a, 'reads', true, true FROM ids UNION ALL SELECT a, 'off', false, false FROM ids;

-- ---------------------------------------------------------------------------
-- 1. Started, recorded, and the same again
-- ---------------------------------------------------------------------------
SET ROLE authenticated;
SELECT pg_temp.become((SELECT a FROM ids), 'claude');
SELECT public.start_breakdown('An invoice reader', 'software') ->> 'id' AS bd \gset
SELECT pg_temp.check((public.start_breakdown('An invoice reader', 'software') ->> 'id') = :'bd', 'starting the same project again, before anything is listed, is the same breakdown');
SELECT pg_temp.raises($q$SELECT public.start_breakdown('x', 'a secret kind')$q$, 'BGARG', 'a kind outside the list is refused');

CREATE TEMP TABLE sent AS SELECT jsonb_build_object(
  'units', jsonb_build_array(
    jsonb_build_object('key', 'read', 'area', 'reader', 'kind', 'file', 'name', 'src/read.ts', 'sha256', repeat('a', 64)),
    jsonb_build_object('key', 'dates', 'area', 'reader', 'kind', 'file', 'name', 'src/dates.ts', 'sha256', repeat('b', 64)),
    jsonb_build_object('key', 'sheet', 'area', 'sheet', 'kind', 'file', 'name', 'src/sheet.ts'),
    jsonb_build_object('key', 'lock', 'area', 'reader', 'kind', 'file', 'name', 'package-lock.json', 'state', 'set_aside', 'reason', 'generated'))) AS f;
SELECT public.record_findings(:'bd', f) AS r FROM sent \gset
SELECT pg_temp.check(:'r'::jsonb -> 'recorded' = '{"units": 4}' AND :'r'::jsonb -> 'refused' = '[]', 'four units are recorded');
SELECT pg_temp.check((:'r'::jsonb #>> '{totals,units_unread}')::int = 3, 'three are waiting to be read');
SELECT public.breakdown_state(:'bd', true) - 'worked_at' AS before \gset
SELECT public.record_findings(:'bd', f) FROM sent \g /dev/null
SELECT pg_temp.check(public.breakdown_state(:'bd', true) - 'worked_at' = :'before'::jsonb, 'the same call twice changes nothing');

-- ---------------------------------------------------------------------------
-- 5 and 4. Passes
-- ---------------------------------------------------------------------------
CREATE TEMP TABLE cands AS SELECT jsonb_build_array(
  jsonb_build_object('stage', 'read', 'subject', 'does', 'area', 'reader', 'units', jsonb_build_array('read', 'dates')),
  jsonb_build_object('stage', 'read', 'subject', 'does', 'area', 'sheet', 'units', jsonb_build_array('sheet')),
  jsonb_build_object('stage', 'read', 'subject', 'rules', 'area', 'reader', 'units', jsonb_build_array('read', 'dates')),
  jsonb_build_object('stage', 'read', 'subject', 'rules', 'area', 'sheet', 'units', jsonb_build_array('sheet'))) AS c;
CREATE TEMP TABLE lent AS SELECT i, public.lend_breakdown_passes(:'bd', c, 1) AS l FROM cands, generate_series(1, 5) i;
SELECT pg_temp.check((SELECT count(DISTINCT l #>> '{lent,0,candidate}') FROM lent WHERE i <= 4) = 4, 'four that ask get four different passes');
SELECT pg_temp.check((SELECT l -> 'lent' = '[]' AND (l ->> 'with_others')::int = 4 AND l ->> 'first_back' IS NOT NULL FROM lent WHERE i = 5), 'a fifth is told four are with others, and when the first comes back');
SELECT l #>> '{lent,0,id}' AS p1 FROM lent WHERE i = 1 \gset
SELECT l #>> '{lent,0,id}' AS p2 FROM lent WHERE i = 2 \gset
SELECT l #>> '{lent,0,id}' AS p3 FROM lent WHERE i = 3 \gset

SELECT public.record_findings(:'bd', '{"units": [{"key": "read", "state": "read"}], "pass_done": {}}', :'p1') AS r \gset
SELECT pg_temp.check(:'r'::jsonb -> 'pass' ->> 'refused' = 'unread' AND :'r'::jsonb -> 'pass' -> 'unread' = '["dates"]', 'a pass with a unit unread is not done, and names it');
SELECT pg_temp.check((:'r'::jsonb #>> '{recorded,units}')::int = 1, 'and what was read is kept');
SELECT public.record_findings(:'bd', '{"units": [{"key": "dates", "state": "read"}], "pass_done": {}}', :'p1') AS r \gset
SELECT pg_temp.check(:'r'::jsonb -> 'pass' ->> 'refused' = 'no_detail', 'a pass that found nothing has to say so');
SELECT public.record_findings(:'bd', '{"details": [
  {"key": "d1", "subject": "does", "text": "Reads a PDF invoice", "known": "seen", "from": ["read"], "exact": ["2p"]}], "pass_done": {}}', :'p1') AS r \gset
SELECT pg_temp.check((:'r'::jsonb #>> '{pass,done}')::boolean AND :'r'::jsonb #> '{pass,led_to_nothing}' = '["dates"]', 'read, with a detail, it is done, and says which unit led to nothing');
SELECT public.breakdown_state(:'bd', true) - 'worked_at' AS before \gset
SELECT public.record_findings(:'bd', '{"pass_done": {"nothing": true}}', :'p1') \g /dev/null
SELECT pg_temp.check(public.breakdown_state(:'bd', true) - 'worked_at' = :'before'::jsonb, 'a pass done twice changes nothing');
SELECT public.record_findings(:'bd', '{"pass_done": {"nothing": true}}', :'p3') AS r \gset
SELECT pg_temp.check(:'r'::jsonb -> 'pass' ->> 'refused' = 'unread', 'a unit read for one subject has not been read for another');
SELECT pg_temp.check(public.lend_breakdown_passes(:'bd', (SELECT c FROM cands), 4) -> 'lent' = '[]', 'a done pass is not lent again');
RESET ROLE;
UPDATE public.breakdown_passes SET lent_until = now() - interval '1 minute' WHERE id = :'p2';
SET ROLE authenticated;
SELECT public.lend_breakdown_passes(:'bd', (SELECT c FROM cands), 4) -> 'lent' AS l \gset
SELECT pg_temp.check(jsonb_array_length(:'l'::jsonb) = 1 AND (:'l'::jsonb #>> '{0,candidate}')::int = 1, 'one that ran out is offered again');
SELECT public.record_findings(:'bd', '{"units": [{"key": "sheet", "state": "read"}], "pass_done": {"nothing": true}}', :'p2') AS r \gset
SELECT pg_temp.check((:'r'::jsonb #>> '{pass,done}')::boolean, 'an agent that was slow still hands in its pass');

-- 2. Listed again
SELECT public.record_findings(:'bd', '{"units": [{"key": "read", "state": "unread"}]}') \g /dev/null
SELECT pg_temp.check((SELECT u ->> 'state' FROM jsonb_array_elements(public.breakdown_state(:'bd') -> 'units') u WHERE u ->> 'key' = 'read') = 'read', 'listing again does not undo a reading');
SELECT public.record_findings(:'bd', jsonb_build_object('units', jsonb_build_array(jsonb_build_object('key', 'read', 'sha256', repeat('c', 64))))) \g /dev/null
SELECT pg_temp.check((SELECT u ->> 'sha256' <> u ->> 'read_sha256' FROM jsonb_array_elements(public.breakdown_state(:'bd') -> 'units') u WHERE u ->> 'key' = 'read'), 'a changed file is seen to have changed since it was read');
SELECT pg_temp.check(jsonb_array_length(public.lend_breakdown_passes(:'bd', (SELECT c FROM cands), 4) -> 'lent') = 1, 'and its pass is offered again');

-- Every other kind of pass is one at a time, and handed back to a new chat of the same tool.
SELECT public.start_breakdown('Another', 'agent') ->> 'id' AS bd2 \gset
SELECT public.lend_breakdown_passes(:'bd2', '[{"stage": "list"}]', 1) #>> '{lent,0,id}' AS lp \gset
SELECT pg_temp.check(public.lend_breakdown_passes(:'bd2', '[{"stage": "list"}]', 1) -> 'lent' = '[]', 'the list is made by one at a time');
SELECT pg_temp.check(public.lend_breakdown_passes(:'bd2', '[{"stage": "list"}]', 1, true) #>> '{lent,0,id}' = :'lp', 'a new chat gets back the pass its tool held');
SELECT pg_temp.check(public.record_findings(:'bd2', '{"pass_done": {}}', :'lp') #>> '{pass,refused}' = 'nothing_listed', 'a list of nothing is not done');
SAVEPOINT writing;
RESET ROLE;
UPDATE public.breakdown_passes SET stage = 'write' WHERE id = :'lp';
SET ROLE authenticated;
SELECT pg_temp.check(public.record_findings(:'bd2', '{"pass_done": {}}', :'lp') #>> '{pass,refused}' = 'no_draft', 'the writing is not done until a draft is stored');
ROLLBACK TO writing;

-- ---------------------------------------------------------------------------
-- 3. One bad finding
-- ---------------------------------------------------------------------------
SELECT public.record_findings(:'bd', jsonb_build_object(
  'units', '[{"key": "new"}, {"key": "sheet", "state": "set_aside"}, {"key": "../etc", "area": "a", "kind": "file", "name": "n"}, {"key": "ok", "area": "sheet", "kind": "file", "name": "ok.ts"}]'::jsonb,
  'details', jsonb_build_array(
    '{"key": "d2", "subject": "rules", "text": "t", "known": "seen", "from": ["nowhere"]}'::jsonb,
    '{"key": "d3", "subject": "rules", "text": "t", "known": "seen"}'::jsonb,
    '{"key": "d4", "subject": "magic", "text": "t", "known": "told"}'::jsonb,
    jsonb_build_object('key', 'd5', 'subject', 'rules', 'known', 'told', 'text', repeat('s3cret ', 100)),
    '{"key": "d6", "subject": "rules", "text": "Rounds down", "known": "told"}'::jsonb),
  'questions', '[{"key": "q1", "text": "Why 2p?", "guess": "Rounding", "details": ["d1"]}, {"key": "q2", "text": "?", "details": ["none"]}]'::jsonb,
  'answers', '[{"question": "q1", "answer": "Rounding"}, {"question": "q9", "answer": "x"}]'::jsonb,
  'homes', '[{"detail": "d1", "how": "said", "in": "step-1"}, {"detail": "d6", "how": "kept_back"}, {"detail": "d9", "how": "said", "in": "s"}]'::jsonb)) AS r \gset
SELECT pg_temp.check(:'r'::jsonb -> 'recorded' = '{"units": 1, "details": 1, "questions": 1, "answers": 1, "homes": 1}', 'the good ones are kept');
SELECT pg_temp.check((SELECT string_agg((x ->> 'key') || ' ' || (x ->> 'why'), ', ') FROM jsonb_array_elements(:'r'::jsonb -> 'refused') x) =
  'new new_and_incomplete, sheet no_reason, ../etc malformed, d2 unknown_unit, d3 from_nothing, d4 malformed, d5 malformed, q2 unknown_detail, q9 unknown_question, d6 malformed, d9 unknown_detail', 'each bad one is refused by itself, with why');
SELECT pg_temp.check(:'r' NOT LIKE '%s3cret%' AND :'r' NOT LIKE '%Rounds down%', 'a refusal never carries what was said');
SELECT pg_temp.check((SELECT q ->> 'answered_by' FROM jsonb_array_elements(public.breakdown_state(:'bd') -> 'questions') q) = 'builder_in_chat', 'an answer through a tool says so');
SELECT pg_temp.check(public.breakdown_state(:'bd')::text NOT LIKE '%Reads a PDF%' AND public.breakdown_state(:'bd')::text NOT LIKE '%2p%', 'without its texts, a breakdown carries none');
SELECT pg_temp.check((SELECT string_agg(k, ',') FROM jsonb_object_keys(public.breakdown_state(:'bd')) k WHERE k IN ('client_id', 'user_id', 'started_by')) IS NULL, 'and never whose tool');

SELECT pg_temp.become((SELECT a FROM ids));
SELECT public.record_findings(:'bd', '{"answers": [{"question": "q1", "answer": "Suppliers round each line"}]}') \g /dev/null
SELECT pg_temp.check((SELECT answered_by || ': ' || answer FROM public.breakdown_questions WHERE key = 'q1') = 'builder: Suppliers round each line', 'the builder answers in the browser, and reads their own tables');
SELECT pg_temp.become((SELECT a FROM ids), 'claude');
SELECT pg_temp.check(public.record_findings(:'bd', '{"answers": [{"question": "q1", "answer": "No"}]}') #>> '{refused,0,why}' = 'answered_by_the_builder', 'and a tool does not write over it');

-- ---------------------------------------------------------------------------
-- 6. Another tool
-- ---------------------------------------------------------------------------
SELECT pg_temp.become((SELECT a FROM ids), 'other');
SELECT pg_temp.raises(format('SELECT public.breakdown_state(%L)', :'bd'), 'BGSCP', 'another tool without Read your Sources reads nothing');
SELECT pg_temp.raises(format('SELECT public.record_findings(%L, ''{}'')', :'bd'), 'BGSCP', 'and records nothing');
SELECT pg_temp.check(public.list_breakdowns() = '{"items": [], "hidden": 2}', 'it is told there are two, and nothing of them');
SELECT pg_temp.become((SELECT a FROM ids), 'reads');
SELECT pg_temp.check(public.breakdown_state(:'bd') ->> 'title' = 'An invoice reader', 'with it on, it carries on from where the first stopped');
SELECT pg_temp.check((public.record_findings(:'bd', '{"units": [{"key": "ok", "state": "read", "nothing_here": true}]}') #>> '{recorded,units}')::int = 1, 'and records');
SELECT pg_temp.check(jsonb_array_length(public.list_breakdowns() -> 'items') = 2, 'and lists both');
SELECT pg_temp.become((SELECT a FROM ids), 'claude');
SELECT public.breakdown_state(:'bd') \g /dev/null
RESET ROLE;
SELECT pg_temp.check((SELECT string_agg(client_id || ' ' || (breakdown_id IS NOT NULL)::text, ', ' ORDER BY breakdown_id NULLS LAST) FROM public.source_reads WHERE user_id = (SELECT a FROM ids) AND kind = 'breakdown') = 'reads true, reads false',
  'its two reads are in the log, one of a breakdown and one of the list; the tool that started it logs none');
SET ROLE authenticated;
SELECT pg_temp.become((SELECT a FROM ids), 'reads');
SELECT pg_temp.check((public.log_source_read('list_sources') ->> 'reads_this_hour')::int = 1, 'and they do not use up its reads of Sources');
SELECT pg_temp.raises($q$SELECT public.log_source_read('breakdown')$q$, 'BGARG', 'nobody writes such a line by hand');

-- ---------------------------------------------------------------------------
-- 7. Everyone else
-- ---------------------------------------------------------------------------
SELECT pg_temp.become((SELECT b FROM ids));
SELECT pg_temp.raises(format('SELECT public.breakdown_state(%L)', :'bd'), 'BGNOF', 'someone else has no such breakdown');
SELECT pg_temp.raises(format('SELECT public.record_findings(%L, ''{}'')', :'bd'), 'BGNOF', 'nor writes to it');
SELECT pg_temp.raises(format('SELECT public.lend_breakdown_passes(%L, ''[]'', 1)', :'bd'), 'BGNOF', 'nor takes a pass');
SELECT pg_temp.check(NOT public.delete_breakdown(:'bd'), 'nor deletes it');
SELECT pg_temp.check((SELECT count(*) FROM public.breakdowns) + (SELECT count(*) FROM public.breakdown_units) + (SELECT count(*) FROM public.breakdown_details)
  + (SELECT count(*) FROM public.breakdown_questions) + (SELECT count(*) FROM public.breakdown_passes) = 0, 'nor reads a row of the five tables');
SELECT pg_temp.become((SELECT a FROM ids), 'claude');
SELECT pg_temp.check((SELECT count(*) FROM public.breakdowns) + (SELECT count(*) FROM public.breakdown_units) + (SELECT count(*) FROM public.breakdown_details)
  + (SELECT count(*) FROM public.breakdown_questions) + (SELECT count(*) FROM public.breakdown_passes) = 0, 'no connected tool reads the tables, not even the one that started it');
SELECT pg_temp.raises(format('INSERT INTO public.breakdown_units (breakdown_id, key, user_id, area, kind, name) SELECT %L, ''x'', a, ''a'', ''file'', ''n'' FROM ids', :'bd'), '42501', 'or writes them');
SELECT pg_temp.raises(format('SELECT public.breakdown_gate(%L, true)', :'bd'), '42501', 'or calls the gate');
SELECT pg_temp.raises('SELECT public.expire_breakdowns()', '42501', 'or runs the sweep');
SELECT pg_temp.become((SELECT a FROM ids), 'off');
SELECT pg_temp.raises($q$SELECT public.start_breakdown('x', 'agent')$q$, 'BGSWT', 'a tool with Compose drafts off starts none');
SELECT pg_temp.raises('SELECT public.list_breakdowns()', 'BGSWT', 'nor lists any');
SELECT pg_temp.raises(format('SELECT public.breakdown_state(%L)', :'bd'), 'BGSWT', 'nor reads one');
RESET ROLE;
INSERT INTO public.blocked_grants (user_id, client_id, blocked_at) SELECT a, 'gone', now() FROM ids;
SET ROLE authenticated;
SELECT pg_temp.become((SELECT a FROM ids), 'gone');
SELECT pg_temp.raises($q$SELECT public.start_breakdown('x', 'agent')$q$, 'BGBLK', 'a revoked tool starts none');
SELECT pg_temp.raises('SELECT public.list_breakdowns()', 'BGBLK', 'nor lists any');
SELECT pg_temp.raises(format('SELECT public.record_findings(%L, ''{}'')', :'bd'), 'BGBLK', 'nor records');
RESET ROLE;
SELECT pg_temp.check(NOT has_function_privilege('anon', 'public.' || f, 'EXECUTE'), 'nobody signed out calls ' || f)
  FROM unnest(ARRAY['start_breakdown(text, text)', 'list_breakdowns()', 'breakdown_state(uuid, boolean)', 'record_findings(uuid, jsonb, uuid)',
                    'lend_breakdown_passes(uuid, jsonb, integer, boolean)', 'join_breakdown_draft(uuid, uuid, jsonb)', 'delete_breakdown(uuid)']) f;
SELECT pg_temp.check(NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename LIKE 'breakdown%'
  AND (coalesce(qual, '') || coalesce(with_check, '')) ~ 'auth\.uid\(\)' AND (coalesce(qual, '') || coalesce(with_check, '')) !~* 'SELECT auth\.uid\(\)'), 'every policy selects auth.uid() once');

-- ---------------------------------------------------------------------------
-- 8. Its draft, and once that is posted
-- ---------------------------------------------------------------------------
SET ROLE authenticated;
SELECT pg_temp.become((SELECT a FROM ids), 'claude');
SELECT pg_temp.raises(format('SELECT public.join_breakdown_draft(%L, gen_random_uuid())', :'bd'), 'BGNOF', 'it joins only a composed draft of the builder''s');
RESET ROLE;
UPDATE public.composed_drafts SET gaps = '[{"text": "The document''s own", "node_id": null}]' WHERE build_id = (SELECT draft FROM ids);
INSERT INTO public.build_nodes (id, build_id, position, type, title, payload, source_ref)
SELECT '02000000-0000-4000-8000-0000000000c1', draft, 1, 'prompt', 'x', '{"text": "x"}', '{"composed": {"key": "step-1", "values": {}}}' FROM ids;
SET ROLE authenticated;
SELECT public.join_breakdown_draft(:'bd', (SELECT draft FROM ids), '[{"text": "One file wasn''t read", "where": null}, {"text": "Second", "where": "step-1"}]');
SELECT public.join_breakdown_draft(:'bd', (SELECT draft FROM ids), '[{"text": "The builder kept part of this step private", "where": "step-1"}]');
SELECT pg_temp.become((SELECT a FROM ids));
SELECT pg_temp.check((SELECT string_agg((g ->> 'text') || ' ' || coalesce(right(g ->> 'node_id', 2), '-'), ' / ') FROM public.composed_drafts, jsonb_array_elements(gaps) g WHERE build_id = (SELECT draft FROM ids))
  = 'The document''s own - / The builder kept part of this step private c1', 'what it left open replaces what it left last time, on its step, and the document''s own gaps stay');
SELECT pg_temp.become((SELECT a FROM ids), 'claude');
SELECT pg_temp.check(public.breakdown_state(:'bd') ->> 'state' = 'drafted' AND (public.breakdown_state(:'bd') ->> 'build_id')::uuid = (SELECT draft FROM ids), 'its draft is joined to it');
RESET ROLE;
SET LOCAL session_replication_role = replica;
UPDATE public.builds SET status = 'published' WHERE id = (SELECT draft FROM ids);
SET LOCAL session_replication_role = origin;
SET ROLE authenticated;
SELECT pg_temp.raises(format('SELECT public.record_findings(%L, ''{}'')', :'bd'), 'BGPUB', 'once it is posted, nothing more is recorded');
SELECT pg_temp.raises(format('SELECT public.lend_breakdown_passes(%L, ''[]'', 1)', :'bd'), 'BGPUB', 'and no pass is lent');
SELECT pg_temp.check(jsonb_array_length(public.list_breakdowns() -> 'items') = 1, 'and it is not offered to carry on');
RESET ROLE;
SELECT pg_temp.check((SELECT row_to_json(x)::text FROM public.builds x WHERE id = (SELECT draft FROM ids)) NOT LIKE '%' || :'bd' || '%', 'the posted build''s row does not name it');

-- ---------------------------------------------------------------------------
-- 9. Limits
-- ---------------------------------------------------------------------------
SET ROLE authenticated;
SELECT pg_temp.become((SELECT a FROM ids), 'claude');
SELECT public.start_breakdown('Number ' || i, 'agent') FROM generate_series(1, 4) i \g /dev/null
SELECT pg_temp.raises($q$SELECT public.start_breakdown('One more', 'agent')$q$, 'BGOPN', 'five in progress is the most; a drafted one is not in progress');
SELECT pg_temp.raises(format($q$SELECT public.record_findings(%L, jsonb_build_object('units', (SELECT jsonb_agg('{}'::jsonb) FROM generate_series(1, 201))))$q$, :'bd2'), 'BGARG', '201 findings in a call are refused');
RESET ROLE;
INSERT INTO public.breakdown_units (breakdown_id, key, user_id, area, kind, name) SELECT :'bd2', 'u' || i, a, 'x', 'file', 'n' FROM ids, generate_series(1, 5000) i;
INSERT INTO public.breakdown_details (breakdown_id, key, user_id, subject, text, known) SELECT :'bd2', 'd' || i, a, 'does', 't', 'told' FROM ids, generate_series(1, 5000) i;
INSERT INTO public.breakdown_questions (breakdown_id, key, user_id, text) SELECT :'bd2', 'q' || i, a, 't' FROM ids, generate_series(1, 200) i;
SET ROLE authenticated;
SELECT public.record_findings(:'bd2', '{"units": [{"key": "more", "area": "a", "kind": "file", "name": "n"}, {"key": "u1", "state": "read"}],
  "details": [{"key": "more", "subject": "does", "text": "t", "known": "told"}], "questions": [{"key": "more", "text": "t"}]}') AS r \gset
SELECT pg_temp.check((SELECT string_agg((x ->> 'list') || ' ' || (x ->> 'why'), ', ') FROM jsonb_array_elements(:'r'::jsonb -> 'refused') x) = 'units full, details full, questions full',
  '5,000 units, 5,000 details and 200 questions are the most');
SELECT pg_temp.check((:'r'::jsonb #>> '{recorded,units}')::int = 1, 'and one already there can still be read');
SELECT pg_temp.check(jsonb_array_length(public.breakdown_state(:'bd2', true) -> 'units') = 5000, 'all 5,000 come back in one read');

-- ---------------------------------------------------------------------------
-- 10. Gone
-- ---------------------------------------------------------------------------
SELECT pg_temp.raises(format('SELECT public.delete_breakdown(%L)', :'bd2'), '42501', 'a connected tool deletes none');
SELECT pg_temp.become((SELECT a FROM ids));
SELECT pg_temp.check(public.delete_breakdown(:'bd2'), 'the builder deletes one');
RESET ROLE;
SELECT pg_temp.check((SELECT count(*) FROM public.breakdown_units WHERE breakdown_id = :'bd2') = 0, 'and everything in it');
UPDATE public.breakdowns SET worked_at = now() - interval '91 days' WHERE id = :'bd';
SELECT pg_temp.check(public.expire_breakdowns() = 1, 'one last worked on 91 days ago goes, and no other');
UPDATE public.breakdowns SET worked_at = now() - interval '91 days' WHERE title = 'Number 1' AND user_id = (SELECT a FROM ids);
SET ROLE authenticated;
SELECT pg_temp.become((SELECT a FROM ids), 'claude');
SELECT pg_temp.check(jsonb_array_length(public.list_breakdowns() -> 'items') = 3, 'listing sweeps the builder''s own old ones');
RESET ROLE;
SELECT set_config('request.jwt.claims', '{}', true) \g /dev/null
SELECT public.delete_account_rows((SELECT a FROM ids)) \g /dev/null
DELETE FROM auth.users WHERE id = (SELECT a FROM ids);
SELECT pg_temp.check((SELECT count(*) FROM public.breakdowns) + (SELECT count(*) FROM public.breakdown_passes) = 0, 'and all of them go with the account');

ROLLBACK;
