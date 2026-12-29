-- =============================================================================
-- RE-16 — a suggested edit, prepared by a connected tool and sent by a person
-- =============================================================================
-- Proves, in Postgres, what 20270121120000_re16_suggestions.sql claims:
--
--   1. Prepared: the switch, a posted build's own step, what differs worked out here, and never on their own build
--   2. Private: its person alone reads it, and nothing is said to the builder
--   3. Prepared again: the same key, then a new revision
--   4. Sent: the comment the site's own box makes, once, bound to the revision; then used by the builder
--   5. A connected tool can't send one, by any route, and post_from_proposal makes no post of one
--   6. The same edit isn't there twice, prepared, sent or typed into the site's own box
--   7. From a making: held against the step as they started from it, when the builder has changed it since
--   8. Paused, and only from people the builder follows; the builder themselves aside
--   9. Five open and ten a day, counted with help posts and replies; seven days, then gone
--
-- USAGE, on a local database only:
--   supabase/tests/local/replay.sh re16 && psql -X -v ON_ERROR_STOP=1 -d re16 -f supabase/tests/re16-suggestions.sql
-- Everything runs in one transaction and is rolled back, so a comment made earlier here has the same created_at as a new one.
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
  IF _ok IS NOT TRUE THEN RAISE EXCEPTION 'RE-16 FAILED: %', _label; END IF;
  RAISE NOTICE 'ok  %', _label;
END;
$$;
CREATE FUNCTION pg_temp.raises(_sql text, _code text, _label text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  BEGIN
    EXECUTE _sql;
  EXCEPTION WHEN OTHERS THEN
    IF SQLSTATE = _code THEN RAISE NOTICE 'ok  %', _label; RETURN; END IF;
    RAISE EXCEPTION 'RE-16 FAILED: % (raised % %)', _label, SQLSTATE, SQLERRM;
  END;
  RAISE EXCEPTION 'RE-16 FAILED: % (nothing was raised)', _label;
END;
$$;
GRANT EXECUTE ON FUNCTION pg_temp.become(uuid, text), pg_temp.check(boolean, text), pg_temp.raises(text, text, text) TO anon, authenticated;


CREATE TEMP TABLE ids AS SELECT
  '16000000-0000-4000-8000-00000000000a'::uuid AS a,      -- suggests
  '16000000-0000-4000-8000-00000000000b'::uuid AS b,      -- built it
  '16000000-0000-4000-8000-00000000000c'::uuid AS c,      -- someone else
  '16000000-0000-4000-8000-0000000000b1'::uuid AS build,
  '16000000-0000-4000-8000-0000000000b2'::uuid AS draft;
GRANT SELECT ON ids TO anon, authenticated;
CREATE FUNCTION pg_temp.n(_n int) RETURNS uuid LANGUAGE sql IMMUTABLE AS $$ SELECT ('16000000-0000-4000-8000-' || lpad(_n::text, 12, '0'))::uuid $$;
CREATE FUNCTION pg_temp.prepare(_n int, _edit jsonb, _key text, _reason text DEFAULT 'It caught an estate just over the line.', _making uuid DEFAULT NULL, _build uuid DEFAULT '16000000-0000-4000-8000-0000000000b1')
RETURNS jsonb LANGUAGE sql AS $$ SELECT public.prepare_suggestion(_build, pg_temp.n(_n), _edit, _reason, '{"what": "Adds a check"}', 'model_drafted', 're16-' || _key, _making) $$;
GRANT EXECUTE ON FUNCTION pg_temp.n(int), pg_temp.prepare(int, jsonb, text, text, uuid, uuid) TO anon, authenticated;

INSERT INTO auth.users (id, email, invited_at) SELECT unnest(ARRAY[a, b, c]), unnest(ARRAY['re16a@example.com', 're16b@example.com', 're16c@example.com']), now() FROM ids;
INSERT INTO public.profiles (id, username) SELECT unnest(ARRAY[a, b, c]), unnest(ARRAY['re16_a', 're16_b', 're16_c']) FROM ids ON CONFLICT (id) DO UPDATE SET username = excluded.username;
INSERT INTO public.builds (id, creator_id, title, slug, status, published_at) SELECT build, b, 'Edinburgh calculator', 're16-calc', 'published', now() FROM ids;
INSERT INTO public.builds (id, creator_id, title, slug, status) SELECT draft, b, 'Not posted', 're16-draft', 'draft' FROM ids;
INSERT INTO public.build_nodes (id, build_id, position, type, title, payload)
SELECT pg_temp.n(v.n), CASE WHEN v.n = 9 THEN draft ELSE build END, v.n, 'prompt', v.title, v.payload::jsonb FROM ids, (VALUES
  (1, 'The taper', '{"text": "Write the taper. Show five estates.", "model": "opus-5-5", "tool": "Claude Code"}'),
  (2, 'The page', '{"text": "Draw the page"}'), (3, 'Three', '{"text": "three"}'), (4, 'Four', '{"text": "four"}'),
  (5, 'Five', '{"text": "five"}'), (6, 'Six', '{"text": "six"}'), (9, 'Hidden', '{"text": "nothing"}')) v(n, title, payload);

-- ---------------------------------------------------------------------------
-- 1. Prepared
-- ---------------------------------------------------------------------------
SET ROLE authenticated;
SELECT pg_temp.become((SELECT a FROM ids), 'claude');
SELECT pg_temp.raises($$SELECT pg_temp.prepare(1, '{"text": "x"}', 'switch-off')$$, 'BGSWT', '1 with Prepare posts and replies off, nothing is prepared');
RESET ROLE;
INSERT INTO public.connector_permissions (user_id, client_id, proposals_write, drafts_write) SELECT a, 'claude', true, true FROM ids UNION ALL SELECT b, 'claude', true, true FROM ids;
SET ROLE authenticated;
SELECT pg_temp.prepare(1, '{"text": "Write the taper. Show five estates. Check it never goes below zero."}', 'first') AS one \gset
SELECT (:'one'::jsonb) ->> 'id' AS p \gset
SELECT pg_temp.check((:'one'::jsonb) @> '{"kind": "suggestion", "status": "needs_review", "revision": 1, "reused": false, "revised": false,
  "was": {"type": "prompt", "title": "The taper", "payload": {"text": "Write the taper. Show five estates.", "model": "opus-5-5", "tool": "Claude Code"}},
  "suggested": {"payload": {"text": "Write the taper. Show five estates. Check it never goes below zero.", "model": "opus-5-5"}}}', '1 what it was is read from the build, and the edit goes over it');
SELECT pg_temp.check((SELECT expires_at - created_at = interval '7 days' AND body = 'It caught an estate just over the line.' FROM public.post_proposals WHERE id = :'p'), '1 seven days, with the reason');
SELECT pg_temp.raises($$SELECT pg_temp.prepare(9, '{"text": "x"}', 'draft-step', _build => '16000000-0000-4000-8000-0000000000b2')$$, 'BGNOF', '1 a draft''s step can''t be suggested on');
SELECT pg_temp.raises($$SELECT pg_temp.prepare(9, '{"text": "x"}', 'other-step')$$, 'BGNOF', '1 nor a step of another build');
SELECT pg_temp.raises($$SELECT pg_temp.prepare(2, '{"text": " Draw  the page "}', 'nothing')$$, 'BGSAM', '1 words that differ by a space are no edit');
SELECT pg_temp.raises($$SELECT pg_temp.prepare(2, '{"title": "x"}', 'a-title')$$, 'BGARG', '1 only the words, the model and the tool can be edited');
SELECT pg_temp.raises(format($$SELECT pg_temp.prepare(2, '{"text": "x"}', 'long-reason', %L)$$, repeat('a', 401)), 'BGARG', '1 a reason is 400 characters at most');
SELECT pg_temp.become((SELECT b FROM ids), 'claude');
SELECT pg_temp.raises($$SELECT pg_temp.prepare(2, '{"text": "x"}', 'own-build')$$, 'BGOWN', '1 their own build isn''t suggested on');

-- ---------------------------------------------------------------------------
-- 2. Private
-- ---------------------------------------------------------------------------
SELECT pg_temp.become((SELECT b FROM ids));
SELECT pg_temp.check(NOT EXISTS (SELECT 1 FROM public.post_proposals WHERE id = :'p') AND NOT EXISTS (SELECT 1 FROM public.notifications WHERE recipient_id = (SELECT b FROM ids))
  AND public.suggestions_on((SELECT build FROM ids), pg_temp.n(1)) = '[]', '2 its builder sees and hears nothing');

-- ---------------------------------------------------------------------------
-- 3. Again
-- ---------------------------------------------------------------------------
SELECT pg_temp.become((SELECT a FROM ids), 'claude');
SELECT pg_temp.check(pg_temp.prepare(1, '{"text": "other"}', 'first') @> jsonb_build_object('id', :'p', 'reused', true, 'revision', 1), '3 the same key is the same one, as it stands');
SELECT pg_temp.check(pg_temp.prepare(1, '{"text": "Write the taper. Show five estates. Check it is never below zero."}', 'second') @> jsonb_build_object('id', :'p', 'revised', true, 'revision', 2), '3 another for the same step is a new revision of it');

-- ---------------------------------------------------------------------------
-- 5. A connected tool can't send it
-- ---------------------------------------------------------------------------
SELECT pg_temp.raises(format($$SELECT public.send_suggestion(%L, 2)$$, :'p'), '42501', '5 a tool can''t send it');
SELECT pg_temp.raises(format($$SELECT public.finish_suggestion(%L, 2, gen_random_uuid())$$, :'p'), '42501', '5 nor finish it');
SELECT pg_temp.raises($$INSERT INTO public.build_comments (build_id, author_id, body, node_id, work_kind, snapshot) SELECT build, a, 'x', pg_temp.n(2), 'suggestion', '{"payload": {"text": "x"}}' FROM ids$$, '42501', '5 nor write the comment itself');
SELECT pg_temp.become((SELECT a FROM ids));
SELECT pg_temp.raises(format($$SELECT public.post_from_proposal(%L, 2, NULL, jsonb_build_object('body', 'It caught an estate just over the line.'))$$, :'p'), '23514', '5 and a post is never made of one');

-- ---------------------------------------------------------------------------
-- 4. Sent, and used
-- ---------------------------------------------------------------------------
SELECT pg_temp.raises(format($$SELECT public.send_suggestion(%L, 1)$$, :'p'), 'BGREV', '4 not a revision they didn''t read');
SELECT pg_temp.check((public.revise_post_proposal(:'p', 2, NULL, 'Estates just over £2m hit it.') ->> 'revision')::int = 3, '4 they change the reason');
SELECT public.send_suggestion(:'p', 3) AS comment \gset
SELECT pg_temp.check((SELECT author_id = (SELECT a FROM ids) AND body = 'Estates just over £2m hit it.' AND node_id = pg_temp.n(1) AND work_kind = 'suggestion' AND used_at IS NULL AND parent_id IS NULL
  AND snapshot = '{"type": "prompt", "title": "The taper", "payload": {"text": "Write the taper. Show five estates. Check it is never below zero.", "model": "opus-5-5", "tool": "Claude Code"},
                   "was": {"title": "The taper", "payload": {"text": "Write the taper. Show five estates.", "model": "opus-5-5", "tool": "Claude Code"}}}'
  FROM public.build_comments WHERE id = :'comment'), '4 the comment the site makes, in their name');
SELECT pg_temp.check(public.send_suggestion(:'p', 3) = :'comment' AND (SELECT count(*) = 1 FROM public.build_comments WHERE build_id = (SELECT build FROM ids)), '4 sent once, however often it is pressed');
SELECT pg_temp.check((SELECT status = 'posted' AND posted_comment_id = :'comment' FROM public.post_proposals WHERE id = :'p'), '4 and it says it was sent');
SELECT pg_temp.become((SELECT b FROM ids));
SELECT pg_temp.check(EXISTS (SELECT 1 FROM public.notifications WHERE recipient_id = (SELECT b FROM ids) AND notification_type LIKE '%suggestion%'), '4 now the builder hears');
SELECT public.use_build_suggestion(:'comment');
SELECT pg_temp.check((SELECT used_at IS NOT NULL FROM public.build_comments WHERE id = :'comment'), '4 and uses it, as any other');

-- ---------------------------------------------------------------------------
-- 6. The same again
-- ---------------------------------------------------------------------------
SELECT pg_temp.become((SELECT a FROM ids), 'claude');
SELECT pg_temp.raises($$SELECT pg_temp.prepare(1, '{"text": "Write the taper. Show five estates.  Check it is never below zero."}', 'dup')$$, 'BGDUP', '6 the same edit isn''t prepared twice');
SELECT pg_temp.check((SELECT jsonb_array_length(o) = 1 AND o #>> '{0,who}' = 're16_a' AND o #>> '{0,used_at}' IS NOT NULL FROM public.suggestions_on((SELECT build FROM ids), pg_temp.n(1)) o), '6 what is there already can be shown first');
SELECT pg_temp.become((SELECT c FROM ids));
SELECT pg_temp.raises($$INSERT INTO public.build_comments (build_id, author_id, body, node_id, work_kind, snapshot) SELECT build, c, 'Me too', pg_temp.n(1), 'suggestion',
  '{"type": "prompt", "title": "The taper", "payload": {"text": "Write the taper. Show five estates. Check it is never below zero.", "model": "opus-5-5", "tool": "Claude Code"}, "was": {"title": "The taper", "payload": {}}}' FROM ids$$, 'BGDUP', '6 nor typed into the site''s own box by someone else');
INSERT INTO public.build_comments (build_id, author_id, body, node_id, work_kind, snapshot) SELECT build, c, 'A tile too', pg_temp.n(1), 'suggestion',
  '{"type": "prompt", "title": "The taper", "payload": {"text": "Write the taper. Show five estates. Check it is never below zero.", "model": "opus-5-5", "tool": "Claude Code"}, "was": {"title": "The taper", "payload": {}, "children": []}}' FROM ids;
SELECT pg_temp.check(true, '6 one that changes a tile of the step too is another edit');

-- ---------------------------------------------------------------------------
-- 7. From a making
-- ---------------------------------------------------------------------------
SELECT pg_temp.become((SELECT a FROM ids), 'claude');
SELECT public.start_making((SELECT build FROM ids), 'harness') ->> 'id' AS m \gset
SELECT pg_temp.raises(format($$SELECT pg_temp.prepare(2, '{"text": "Draw it twice"}', 'not-reached', _making => %L)$$, :'m'), 'BGNOF', '7 a step they haven''t reached isn''t theirs to compare');
SELECT 1 FROM public.making_step_copies(:'m', '{2}');
RESET ROLE;
UPDATE public.build_nodes SET payload = '{"text": "Draw the page in green"}' WHERE id = pg_temp.n(2);
SET ROLE authenticated;
SELECT pg_temp.prepare(2, '{"text": "Draw the page, then the print"}', 'from-making', _making => :'m') AS two \gset
SELECT pg_temp.check((:'two'::jsonb) #>> '{was,payload,text}' = 'Draw the page' AND (:'two'::jsonb) #>> '{now,payload,text}' = 'Draw the page in green', '7 the step as they started from it, and as it is now');
SELECT pg_temp.become((SELECT c FROM ids));
SELECT pg_temp.raises(format($$SELECT pg_temp.prepare(2, '{"text": "Draw it twice"}', 'not-theirs', _making => %L)$$, :'m'), 'BGNOF', '7 and never someone else''s making');

-- ---------------------------------------------------------------------------
-- 8. The builder's setting
-- ---------------------------------------------------------------------------
SELECT pg_temp.become((SELECT b FROM ids));
UPDATE public.builds SET suggestions_from = 'paused' WHERE id = (SELECT build FROM ids);
SELECT pg_temp.become((SELECT a FROM ids), 'claude');
SELECT pg_temp.raises($$SELECT pg_temp.prepare(3, '{"text": "x"}', 'paused')$$, 'BGPAU', '8 paused: nothing is prepared');
SELECT pg_temp.become((SELECT a FROM ids));
SELECT pg_temp.raises(format($$SELECT public.send_suggestion(%L, 1)$$, (:'two'::jsonb) ->> 'id'), 'BGPAU', '8 nor is one prepared before it was paused sent');
SELECT pg_temp.check((SELECT status = 'needs_review' FROM public.post_proposals WHERE id = ((:'two'::jsonb) ->> 'id')::uuid), '8 and it is still there');
INSERT INTO public.build_comments (build_id, author_id, body, node_id) SELECT build, a, 'A comment is not a suggestion', pg_temp.n(3) FROM ids;
SELECT pg_temp.become((SELECT b FROM ids));
INSERT INTO public.build_comments (build_id, author_id, body, node_id, work_kind, snapshot) SELECT build, b, '', pg_temp.n(3), 'suggestion', '{"type": "prompt", "payload": {"text": "mine"}, "was": {}}' FROM ids;
SELECT pg_temp.check(true, '8 a comment, and the builder themselves, are never stopped');
UPDATE public.builds SET suggestions_from = 'following' WHERE id = (SELECT build FROM ids);
SELECT pg_temp.become((SELECT a FROM ids));
SELECT pg_temp.raises(format($$SELECT public.send_suggestion(%L, 1)$$, (:'two'::jsonb) ->> 'id'), 'BGPAU', '8 only from people they follow: not from someone they don''t');
RESET ROLE;
INSERT INTO public.follows (follower_id, following_id) SELECT b, a FROM ids;
SET ROLE authenticated;
SELECT pg_temp.check(public.send_suggestion(((:'two'::jsonb) ->> 'id')::uuid, 1) IS NOT NULL, '8 and sent once they do');
RESET ROLE;
SELECT pg_temp.raises($$UPDATE public.builds SET suggestions_from = 'friends' WHERE slug = 're16-calc'$$, '23514', '8 three choices and no others');

-- ---------------------------------------------------------------------------
-- 9. How many, and how long
-- ---------------------------------------------------------------------------
SET ROLE authenticated;
SELECT pg_temp.become((SELECT a FROM ids), 'claude');
SELECT pg_temp.prepare(n, jsonb_build_object('text', 'more ' || n), 'open-' || n) IS NOT NULL FROM generate_series(3, 6) n;
SELECT pg_temp.prepare(1, '{"text": "a fifth"}', 'open-1') IS NOT NULL;
RESET ROLE;
INSERT INTO public.build_nodes (id, build_id, position, type, title, payload) SELECT pg_temp.n(n), build, n, 'prompt', 'More', '{"text": "more"}' FROM ids, generate_series(20, 26) n;
SET ROLE authenticated;
SELECT pg_temp.raises($$SELECT pg_temp.prepare(20, '{"text": "x"}', 'sixth-open')$$, 'BGOPN', '9 five waiting at most');
SELECT pg_temp.become((SELECT a FROM ids));
SELECT count(public.discard_post_proposal(id)) FROM public.post_proposals WHERE status = 'needs_review' \gset
SELECT pg_temp.become((SELECT a FROM ids), 'claude');
SELECT pg_temp.prepare(n, jsonb_build_object('text', 'x' || n), 'today-' || n) IS NOT NULL FROM generate_series(20, 22) n;
SELECT pg_temp.check((SELECT count(*) = 10 FROM public.post_proposals), '9 ten today');
SELECT pg_temp.raises($$SELECT pg_temp.prepare(23, '{"text": "x"}', 'eleventh')$$, 'BGDAY', '9 and not an eleventh');
SELECT pg_temp.check(pg_temp.prepare(22, '{"text": "x again"}', 'eleventh-revision') @> '{"revised": true}', '9 a new revision isn''t an eleventh');
RESET ROLE;
UPDATE public.post_proposals SET expires_at = now() - interval '1 second' WHERE node_id = pg_temp.n(22);
SET ROLE authenticated;
SELECT pg_temp.become((SELECT a FROM ids));
SELECT pg_temp.raises(format($$SELECT public.send_suggestion(%L, 2)$$, (SELECT id FROM public.post_proposals WHERE node_id = pg_temp.n(22))), 'BGGON', '9 after seven days it can''t be sent');
RESET ROLE;
DELETE FROM public.build_nodes WHERE id = pg_temp.n(20);
SELECT pg_temp.check(NOT EXISTS (SELECT 1 FROM public.post_proposals WHERE node_id = pg_temp.n(20)), '9 and it goes with the step');

ROLLBACK;
