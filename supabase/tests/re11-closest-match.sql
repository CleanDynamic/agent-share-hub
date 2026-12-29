-- =============================================================================
-- RE-11 — the closest match first
-- =============================================================================
-- Proves, in Postgres, what 20270119120000_re11_closest_match.sql claims:
--
--   1. the four searches of Part 0: six words no step holds all of, an error with a code, a file and a line, a word spelt wrong,
--      and a step's own title
--   2. the order: more of the words, then a title or prompt, then closer together, then newest; the same each time; the same
--      after likes and saves
--   3. a code, a file, a version and a quote are matched as written, and never by an English ending
--   4. a near spelling only when nothing holds the words
--   5. at most three steps of one build, the rest counted
--   6. a draft, a hidden, a reported build, a tray step, a hidden event's step and a private sample row never appear or are
--      counted, through published_matches either, and a revoked tool is told nothing
--   7. what each match says: its words, where, what it was made with and what it needs
--   8. published_place: a session and a part of a served build, and nothing else
--
-- USAGE, on a local database only, with every migration applied:
--   psql -X -v ON_ERROR_STOP=1 -d <db> -f supabase/tests/re11-closest-match.sql
--
-- Everything runs in one transaction and is rolled back.
-- =============================================================================
\set ON_ERROR_STOP on
BEGIN;

CREATE FUNCTION pg_temp.check(_ok boolean, _label text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF _ok IS NOT TRUE THEN RAISE EXCEPTION 'RE-11 FAILED: %', _label; END IF;
  RAISE NOTICE 'ok  %', _label;
END;
$$;
-- Readable ids: build 1 is …b01, step 1 is …c01.
CREATE FUNCTION pg_temp.b(_n integer) RETURNS uuid LANGUAGE sql IMMUTABLE AS $$ SELECT ('11000000-0000-4000-8000-000000000b' || lpad(_n::text, 2, '0'))::uuid $$;
CREATE FUNCTION pg_temp.c(_n integer) RETURNS uuid LANGUAGE sql IMMUTABLE AS $$ SELECT ('11000000-0000-4000-8000-000000000c' || lpad(_n::text, 2, '0'))::uuid $$;
-- What a search finds, in order: a step by its number, a build by its negative.
CREATE FUNCTION pg_temp.found(_query text, _kinds text[] DEFAULT ARRAY['piece'], _limit integer DEFAULT 10, _offset integer DEFAULT 0) RETURNS integer[] LANGUAGE sql AS $$
  SELECT coalesce(array_agg(CASE WHEN i ->> 'piece_id' IS NULL THEN -right(i ->> 'build_id', 2)::integer ELSE right(i ->> 'piece_id', 2)::integer END ORDER BY ord), '{}')
    FROM jsonb_array_elements(public.published_search(_query, _kinds, '{}'::jsonb, _limit, _offset) -> 'items') WITH ORDINALITY AS x(i, ord)
$$;
CREATE FUNCTION pg_temp.hit(_query text, _step integer) RETURNS jsonb LANGUAGE sql AS $$
  SELECT i FROM jsonb_array_elements(public.published_search(_query, ARRAY['piece'], '{}'::jsonb, 10, 0) -> 'items') i WHERE (i ->> 'piece_id')::uuid = pg_temp.c(_step)
$$;

INSERT INTO auth.users (id, email, invited_at) VALUES ('11000000-0000-4000-8000-00000000000a', 're11a@example.com', now()), ('11000000-0000-4000-8000-00000000000d', 're11d@example.com', now()) ON CONFLICT DO NOTHING;
INSERT INTO public.profiles (id, username) VALUES ('11000000-0000-4000-8000-00000000000a', 're11_a'), ('11000000-0000-4000-8000-00000000000d', 're11_d') ON CONFLICT (id) DO NOTHING;

INSERT INTO public.builds (id, creator_id, title, outcome, slug, status, published_at, is_hidden, facets, models_used, making)
SELECT pg_temp.b(n), '11000000-0000-4000-8000-00000000000a', title, outcome, 're11-' || n, status, CASE WHEN status <> 'draft' THEN timestamptz '2026-12-20' - make_interval(days => n) END, hidden, facets, '{}', making::jsonb
  FROM (VALUES
    (1, 'Expenses desk', 'Puts a photo of a receipt in a sheet', 'published', false, ARRAY['stack:databases.supabase'],
        '{"workstreams":[{"key":"w1","name":"Reading"},{"key":"w2","name":"Writing"}],"session_order":["s1","s2"],"sessions_meta":{"s1":{"title":"The importer","tool":"claude-code","model":"Opus 5.5","date":"2026-12-01","goal":"kept to the page"},"s2":{"title":"The sheet","tool":"codex","date":"2026-12-02","workstream":"w2"}}}'),
    (2, 'Order sync', 'Keeps orders in step', 'published', false, '{}'::text[], '{}'),
    (3, 'Tidy sheets', 'Cleans a sheet', 'published', false, '{}', '{}'),
    (4, 'Receipt draft', 'Google Sheets duplicate rows retry receipt import', 'draft', false, '{}', '{}'),
    (5, 'Receipt hidden', 'Google Sheets duplicate rows retry receipt import', 'published', true, '{}', '{}'),
    (6, 'Receipt reported', 'Google Sheets duplicate rows retry receipt import', 'published', false, '{}', '{}'),
    (7, 'Long build', 'Many steps', 'published', false, '{}', '{}')
  ) v(n, title, outcome, status, hidden, facets, making);
INSERT INTO public.content_reports (target_type, target_id, reporter_id, reason, status) VALUES ('build', pg_temp.b(6), '11000000-0000-4000-8000-00000000000a', 'harmful', 'open');
INSERT INTO public.build_events (id, build_id, ordinal, kind, payload, visibility) VALUES ('11000000-0000-4000-8000-0000000000e1', pg_temp.b(1), 1, 'prompt', '{}', 'hidden');

INSERT INTO public.build_nodes (id, build_id, parent_id, position, type, title, note, payload, event_id)
SELECT pg_temp.c(n), pg_temp.b(build), CASE WHEN parent IS NOT NULL THEN pg_temp.c(parent) END, pos, type, title, note, payload::jsonb, event::uuid
  FROM (VALUES
    -- holds six of the seven words of Part 0's first search, in its prompt
    (1, 1, NULL, 1, 'prompt', 'One row for each receipt', NULL, '{"session":"s1","text":"When a send is retried, Google Sheets ends up with duplicate rows. Give each receipt a key and look it up first."}', NULL),
    -- two of them
    (2, 2, NULL, 1, 'prompt', 'Try again when it fails', NULL, '{"text":"Retry the import three times."}', NULL),
    -- the error, with its file and a different line
    (3, 2, NULL, 2, 'breakage', 'It would not start', 'Moved the file and it ran', '{"text":"Error [ERR_MODULE_NOT_FOUND]: Cannot find module ./src/lib/orders.ts:118 imported from server.ts"}', NULL),
    -- only its words, in another order
    (4, 3, NULL, 1, 'prompt', 'Module not found', NULL, '{"text":"The module was not found, an err on my side."}', NULL),
    -- the same three words: far apart, then side by side
    (5, 3, NULL, 2, 'document', 'Notes', NULL, '{"content":"invoice one two three four five six seven eight nine ten eleven twelve ledger a b c d e f g h i j k l m n o p q r s t total"}', NULL),
    (6, 3, NULL, 3, 'document', 'More notes', NULL, '{"content":"invoice ledger total and a great deal more about other things that are not it"}', NULL),
    -- ... and one that has them in its prompt
    (7, 2, NULL, 3, 'prompt', 'Totals', NULL, '{"text":"The invoice, some words between, the ledger, and more words between, then a total."}', NULL),
    (8, 1, 1, 1, 'integration', 'Google Sheets', NULL, '{"service":"Google Sheets","session":"s1"}', NULL),
    (9, 1, NULL, 2, 'prompt', 'Send the row', NULL, '{"session":"s2","text":"Send it with walrus4 version v4.2.0 and set walrus4 off.","uses":[{"kind":"input","node_id":"11000000-0000-4000-8000-000000000c01"},{"kind":"input","node_id":"11000000-0000-4000-8000-000000000c11"}]}', NULL),
    (10, 1, NULL, 3, 'integration', 'sheets server', NULL, '{"setup":{"session":"s2","kind":"server"},"server":{"name":"sheets"}}', NULL),
    -- never served: the tray, a hidden event, and what is under each
    (11, 1, NULL, NULL, 'prompt', 'Google Sheets duplicate rows retry receipt import', NULL, '{"text":"zebrafish"}', NULL),
    (12, 1, 11, 1, 'prompt', 'zebrafish', NULL, '{"text":"zebrafish"}', NULL),
    (13, 1, NULL, 4, 'prompt', 'zebrafish', NULL, '{"text":"zebrafish"}', '11000000-0000-4000-8000-0000000000e1'),
    (14, 4, NULL, 1, 'prompt', 'zebrafish', NULL, '{"text":"zebrafish"}', NULL),
    (15, 5, NULL, 1, 'prompt', 'zebrafish', NULL, '{"text":"zebrafish"}', NULL),
    (16, 6, NULL, 1, 'prompt', 'zebrafish', NULL, '{"text":"zebrafish"}', NULL),
    -- served, with rows the builder kept private
    (17, 1, NULL, 5, 'dataset', 'Bank lines', NULL, '{"session":"s1","sample":["zebrafish | 12.00"],"sample_public":false}', NULL),
    (21, 7, NULL, 1, 'prompt', 'Narwhal one', NULL, '{"text":"narwhal"}', NULL),
    (22, 7, NULL, 2, 'prompt', 'Narwhal two', NULL, '{"text":"narwhal"}', NULL),
    (23, 7, NULL, 3, 'prompt', 'Narwhal three', NULL, '{"text":"narwhal"}', NULL),
    (24, 7, NULL, 4, 'prompt', 'Narwhal four', NULL, '{"text":"narwhal"}', NULL),
    (25, 7, NULL, 5, 'prompt', 'Narwhal five', NULL, '{"text":"narwhal"}', NULL)
  ) v(n, build, parent, pos, type, title, note, payload, event) ORDER BY n;

SET ROLE anon;

-- 1. Part 0's four
SELECT pg_temp.check(pg_temp.found('Google Sheets duplicate rows retry receipt import') = ARRAY[1, 8, 2, 9, 3],
  '1 seven words no step holds all of: the step with six first, then those with two in the title, two, and one');
SELECT pg_temp.check((pg_temp.found('Error [ERR_MODULE_NOT_FOUND]: Cannot find module ./src/lib/orders.ts:42 imported from server.ts'))[1] = 3,
  '1 an error with a code, a file and another line: the step with that error first');
SELECT pg_temp.check(pg_temp.found('reciept') = ARRAY[1], '1 one word spelt wrong: the step that has it');
SELECT pg_temp.check((pg_temp.found('One row for each receipt'))[1] = 1, '1 a step''s own title: that step first');

-- 2. The order
SELECT pg_temp.check(pg_temp.found('invoice ledger total') = ARRAY[7, 6, 5],
  '2 the same three words: in a prompt, then close together, then far apart');
SELECT pg_temp.check(pg_temp.found('total ledger invoice') = pg_temp.found('invoice ledger total'), '2 ... whatever order they are typed in');
SELECT pg_temp.check(pg_temp.found('narwhal') = ARRAY[21, 22, 23], '2 ties keep the build''s own order');
RESET ROLE;
CREATE TEMP TABLE before_likes AS SELECT pg_temp.found('Google Sheets duplicate rows retry receipt import', ARRAY['build', 'piece']) AS f, pg_temp.found('invoice ledger total', ARRAY['build', 'piece']) AS g;
INSERT INTO public.build_likes (user_id, build_id) SELECT u, pg_temp.b(b)
  FROM unnest(ARRAY['11000000-0000-4000-8000-00000000000a', '11000000-0000-4000-8000-00000000000d']::uuid[]) u, unnest(ARRAY[2, 3]) b;
INSERT INTO public.build_saves (user_id, build_id) VALUES ('11000000-0000-4000-8000-00000000000d', pg_temp.b(3));
SELECT pg_temp.check(count(*) = 4, '2 (two builds are liked)') FROM public.build_likes WHERE build_id IN (pg_temp.b(2), pg_temp.b(3));
SELECT pg_temp.check(f = pg_temp.found('Google Sheets duplicate rows retry receipt import', ARRAY['build', 'piece']) AND g = pg_temp.found('invoice ledger total', ARRAY['build', 'piece']),
  '2 likes and saves don''t change it') FROM before_likes;
SET ROLE anon;

-- 3. As written
SELECT pg_temp.check(pg_temp.hit('ERR_MODULE_NOT_FOUND', 3) -> 'exact' = '["code"]'::jsonb AND pg_temp.hit('ERR_MODULE_NOT_FOUND', 4) IS NULL,
  '3 a code is found as written, and not by its words in another order');
SELECT pg_temp.check((SELECT eng IS NULL AND smp::text = '''typeerror''' FROM public.search_terms('TypeError')) AND (SELECT smp::text = '''econnrefused''' FROM public.search_terms('ECONNREFUSED')),
  '3 an error code keeps its ending');
SELECT pg_temp.check((SELECT array_agg(kind || ':' || said ORDER BY n) FROM public.search_terms('at src/lib/orders.ts:42:7 with v4.2.0 and `cannot find` TS2345 rows/cols'))
                     = ARRAY['quoted:cannot find', 'file:src/lib/orders.ts', 'version:v4.2.0', 'code:TS2345', 'word:rows', 'word:cols'],
  '3 a file without its line, a version, a quote and a code; a slash between words is two words');
SELECT pg_temp.check(pg_temp.found('orders.ts') = ARRAY[3] AND pg_temp.found('v4.2.0') = ARRAY[9] AND pg_temp.found('"cannot find module"') = ARRAY[3] AND pg_temp.found('"module find cannot"') = '{}',
  '3 each finds its step, and a quote only in its own order');
SELECT pg_temp.check(position('ERR_MODULE_NOT_FOUND' IN pg_temp.hit('ERR_MODULE_NOT_FOUND', 3) ->> 'excerpt') > 0 AND char_length(pg_temp.hit('ERR_MODULE_NOT_FOUND', 3) ->> 'excerpt') <= 240,
  '3 its excerpt shows it');

-- 4. Near
SELECT pg_temp.check((pg_temp.hit('reciept', 1) ->> 'near')::boolean AND (pg_temp.hit('reciept', 1) ->> 'words_held')::integer = 0, '4 a near spelling says it is one');
SELECT pg_temp.check(NOT (pg_temp.hit('reciept duplicate', 1) ->> 'near')::boolean, '4 ... and is not looked for when another word is held');
SELECT pg_temp.check(pg_temp.found('ERR_MODULE_NOT_FOUNT') = '{}' AND pg_temp.found('xylophone') = '{}', '4 never for a code, and nothing is nothing');

-- 5. Three of a build
SELECT pg_temp.check((SELECT (v ->> 'total_count')::integer = 3 AND (v -> 'items' -> 0 ->> 'more_in_build')::integer = 2 FROM public.published_search('narwhal', ARRAY['piece'], '{}', 10, 0) v),
  '5 three steps of a build that has five, and two more counted');
SELECT pg_temp.check(pg_temp.found('narwhal', ARRAY['piece'], 2, 0) = ARRAY[21, 22] AND pg_temp.found('narwhal', ARRAY['piece'], 2, 2) = ARRAY[23], '5 pages follow one order');
SELECT pg_temp.check(pg_temp.found('receipt sheets', ARRAY['piece', 'build'], 10) = ARRAY[1, 8, 10, -1, -3] , '5 steps first when they are asked for first');

-- 6. The gate
SELECT pg_temp.check(pg_temp.found('zebrafish', ARRAY['build', 'piece']) = '{}' AND pg_temp.found('zebrafsh', ARRAY['build', 'piece']) = '{}',
  '6 no draft, hidden or reported build, no tray step or anything under it, no hidden event''s step, no private sample row');
SELECT pg_temp.check((public.published_matches('zebrafish', ARRAY['build', 'piece'], '{}', 10, 0) ->> 'total')::integer = 0
                     AND NOT EXISTS (SELECT 1 FROM unnest(pg_temp.found('Google Sheets duplicate rows retry receipt import', ARRAY['build', 'piece'])) x WHERE x IN (-4, -5, -6, 11)),
  '6 ... nor are they counted by the function underneath');
DO $$ BEGIN
  PERFORM * FROM public.published_near(ARRAY['zebrafish']);
  RAISE EXCEPTION 'RE-11 FAILED: published_near can be called';
EXCEPTION WHEN insufficient_privilege THEN RAISE NOTICE 'ok  6 and the ungated read of near spellings cannot be called';
END $$;
RESET ROLE;
INSERT INTO public.blocked_grants (user_id, client_id) VALUES ('11000000-0000-4000-8000-00000000000a', 'gone-client');
SELECT set_config('request.jwt.claims', '{"sub":"11000000-0000-4000-8000-00000000000a","role":"authenticated","client_id":"gone-client"}', true);
SET ROLE authenticated;
SELECT pg_temp.check((public.published_matches('receipt', ARRAY['piece'], '{}', 10, 0) ->> 'total')::integer = 0, '6 a tool that was disconnected is told nothing');
RESET ROLE;
SELECT set_config('request.jwt.claims', '', true);
SET ROLE anon;

-- 7. What a match says
SELECT pg_temp.check((SELECT (i ->> 'words_held')::integer = 6 AND (i ->> 'words_asked')::integer = 7 AND i ->> 'place' = 'prompt' AND i -> 'match_fields' = '["title", "prompt"]'::jsonb
                        FROM pg_temp.hit('Google Sheets duplicate rows retry receipt import', 1) i),
  '7 how many of the words, and the field that holds the most');
SELECT pg_temp.check((SELECT i -> 'made_with' = '{"harnesses":["claude-code"],"models":["Opus 5.5"],"tools":["Google Sheets"]}'::jsonb FROM pg_temp.hit('duplicate', 1) i),
  '7 the harness and model of its session, and the services it uses');
SELECT pg_temp.check((SELECT i -> 'needs' -> 'pieces' -> 0 ->> 'title' = 'One row for each receipt' AND jsonb_array_length(i -> 'needs' -> 'pieces') = 1 AND (i -> 'needs' ->> 'not_public')::integer = 1
                             AND i -> 'needs' ->> 'session' = 's2' AND (i -> 'needs' ->> 'setup_items')::integer = 1 FROM pg_temp.hit('v4.2.0', 9) i),
  '7 the step it uses, one that is not public counted and never named, and its session''s setup');
SELECT pg_temp.check(NOT EXISTS (SELECT 1 FROM jsonb_object_keys(pg_temp.hit('duplicate', 1)) k WHERE k ~ 'score|rank|likeness|closeness'), '7 and no score');

-- 8. A session or a part
SELECT pg_temp.check((SELECT v ->> 'title' = 'The importer' AND v ->> 'tool' = 'claude-code' AND jsonb_array_length(v -> 'children') = 2 AND v::text LIKE '%Bank lines%' AND NOT v::text LIKE '%kept to the page%' FROM public.published_place(pg_temp.b(1), 'session', 's1') v),
  '8 a session, with the steps of it that are served');
SELECT pg_temp.check((SELECT v ->> 'title' = 'Reading' AND v -> 'children' -> 0 ->> 'title' = 'The importer' AND jsonb_array_length(v -> 'children') = 1 FROM public.published_place(pg_temp.b(1), 'part', 'w1') v)
                     AND (SELECT v -> 'children' -> 0 ->> 'title' = 'The sheet' FROM public.published_place(pg_temp.b(1), 'part', 'w2') v),
  '8 a part, with its sessions; one that names no part is in the first');
SELECT pg_temp.check(public.published_place(pg_temp.b(1), 'session', 'gone') IS NULL AND public.published_place(pg_temp.b(1), 'part', 'gone') IS NULL AND public.published_place(pg_temp.b(1), 'node', 's1') IS NULL
                     AND public.published_place(pg_temp.b(4), 'session', 's1') IS NULL AND public.published_place(pg_temp.b(5), 'session', 's1') IS NULL AND public.published_place(pg_temp.b(6), 'part', 'w1') IS NULL,
  '8 nothing for one that is gone, or of a build that is not served');
RESET ROLE;

SELECT 'RE-11 closest match: ok' AS result;
ROLLBACK;
