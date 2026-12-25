-- RP-02 Part 5: the feed's rules, a profile's reposts, and what the app reads. See rp02-helpers.sql for how to run it and who is who.
\set ON_ERROR_STOP 1
BEGIN;
\ir rp02-helpers.sql
CREATE FUNCTION pg_temp.passes(n integer, what jsonb, ago interval) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_temp.as_user(pg_temp.who(n));
  PERFORM public.toggle_repost(what ->> 'kind', (what ->> 'build_id')::uuid, what ->> 'session_key', (what ->> 'node_id')::uuid, (what ->> 'post_id')::uuid, true);
  PERFORM pg_temp.as_admin();
  UPDATE public.reposts SET first_at = now() - ago WHERE user_id = pg_temp.who(n) AND first_at = now();
END $$;
-- Kit's Following, a page at a time.
CREATE FUNCTION pg_temp.following(before timestamptz DEFAULT now(), n integer DEFAULT 50) RETURNS TABLE (item text, at timestamptz, names text, many integer) LANGUAGE sql AS $$
  SELECT f.item_kind || ' ' || coalesce(f.repost_target_key, CASE WHEN f.post_id IS NULL THEN 'build:' || f.build_id ELSE 'post:' || f.post_id END), f.item_at,
         (SELECT string_agg(r ->> 'display_name', ', ' ORDER BY o) FROM jsonb_array_elements(f.reposters) WITH ORDINALITY AS x(r, o)), f.reposter_count
    FROM public.get_build_feed(before, n, true) f $$;

-- Five people repost one build, posted twenty days ago
SELECT pg_temp.passes(3, pg_temp.build_target(1), '5 hours');
SELECT pg_temp.passes(4, pg_temp.build_target(1), '4 hours');
SELECT pg_temp.passes(5, pg_temp.build_target(1), '3 hours');
SELECT pg_temp.passes(6, pg_temp.build_target(1), '2 hours');
SELECT pg_temp.passes(7, pg_temp.build_target(1), '1 hour');
SELECT pg_temp.as_user(pg_temp.who(2));
SELECT pg_temp.expect('one card, at the newest, three names and the count', (SELECT count(*) = 1 AND bool_and(at = now() - interval '1 hour' AND names = 'Amara, Lee, Ana' AND many = 5) FROM pg_temp.following() WHERE item = 'repost build:' || pg_temp.build(1)));
SELECT pg_temp.expect('and not at its old place as well', NOT EXISTS (SELECT 1 FROM pg_temp.following() WHERE item = 'build build:' || pg_temp.build(1)));
SELECT pg_temp.expect('nor on the next page, for an older repost', NOT EXISTS (SELECT 1 FROM pg_temp.following(now() - interval '90 minutes') WHERE item LIKE '%' || pg_temp.build(1)));
SELECT pg_temp.expect('the card keeps the original''s own date and facts', (SELECT repost_original_at = now() - interval '20 days' AND title = 'Tax calculator' AND creator_username = 'rp02_maya' FROM public.get_build_feed(now(), 50, true) WHERE item_kind = 'repost'));
SELECT pg_temp.expect('Everyone holds no plain reposts', NOT EXISTS (SELECT 1 FROM public.get_build_feed(now(), 50, false) WHERE item_kind = 'repost' OR reposters IS NOT NULL));
SELECT pg_temp.expect('and still has the build', EXISTS (SELECT 1 FROM public.get_build_feed(now(), 50, false) WHERE item_kind = 'build' AND build_id = pg_temp.build(1)));
SELECT pg_temp.as_user(pg_temp.who(1));
SELECT pg_temp.expect('someone who follows nobody sees nobody''s', NOT EXISTS (SELECT 1 FROM public.get_build_feed(now(), 50, true) WHERE item_kind = 'repost'));

-- A build, a session and a step are three things
SELECT pg_temp.passes(3, pg_temp.step_target(1, 2), '50 minutes');
SELECT pg_temp.passes(3, jsonb_build_object('kind', 'session', 'build_id', pg_temp.build(1), 'session_key', 's1'), '40 minutes');
SELECT pg_temp.as_user(pg_temp.who(2));
SELECT pg_temp.expect('each has its own card and its own title', (SELECT array_agg(coalesce(repost_piece_title, title) ORDER BY item_at DESC) FROM public.get_build_feed(now(), 50, true) WHERE item_kind = 'repost') = ARRAY['Engine and checks', 'Write the engine', 'Tax calculator']);

-- Posted less than a day before: only the line
SELECT pg_temp.as_admin();
UPDATE public.builds SET published_at = now() - interval '6 hours' WHERE id = pg_temp.build(4);
INSERT INTO public.openbuild_posts (id, author_id, root_id, body, created_at) VALUES (pg_temp.post(6), pg_temp.who(4), pg_temp.post(6), 'Priya''s new post', now() - interval '3 hours');
SELECT pg_temp.passes(3, pg_temp.build_target(4), '30 minutes');
SELECT pg_temp.passes(3, pg_temp.post_target(pg_temp.post(6)), '20 minutes');
SELECT pg_temp.as_user(pg_temp.who(2));
SELECT pg_temp.expect('no second card and no move', (SELECT array_agg(item || ' ' || names ORDER BY at) FROM pg_temp.following() WHERE item LIKE '%' || pg_temp.build(4) OR item LIKE '%' || pg_temp.post(6))
  = ARRAY['build build:' || pg_temp.build(4) || ' Tom', 'post post:' || pg_temp.post(6) || ' Tom']);
SELECT pg_temp.passes(2, pg_temp.post_target(pg_temp.post(1)), '10 minutes');
SELECT pg_temp.as_user(pg_temp.who(2));
SELECT pg_temp.expect('your own repost of an older post moves it up for you', (SELECT array_agg(item || ' ' || names) FROM pg_temp.following() WHERE item LIKE '%' || pg_temp.post(1) AND item NOT LIKE 'reply_group%') = ARRAY['repost post:' || pg_temp.post(1) || ' Kit']);

-- Pages meet: every item once, in order, however small the page
CREATE FUNCTION pg_temp.walk(n integer) RETURNS text[] LANGUAGE plpgsql AS $$
DECLARE _all text[] := '{}'; _at timestamptz := now(); _page text[]; _next timestamptz;
BEGIN
  LOOP
    SELECT array_agg(f.item ORDER BY f.at DESC), min(f.at) INTO _page, _next FROM pg_temp.following(_at, n) f;
    EXIT WHEN _page IS NULL;
    _all := _all || _page; _at := _next;
    EXIT WHEN array_length(_page, 1) < n;
  END LOOP;
  RETURN _all;
END $$;
SELECT pg_temp.expect('one, two and three at a time give the whole list', pg_temp.walk(50) = pg_temp.walk(1) AND pg_temp.walk(50) = pg_temp.walk(2) AND pg_temp.walk(50) = pg_temp.walk(3) AND array_length(pg_temp.walk(50), 1) >= 7);

-- Blocks, and a draft
SELECT pg_temp.as_admin();
INSERT INTO public.user_blocks (blocker_id, blocked_id) VALUES (pg_temp.who(7), pg_temp.who(2));
SELECT pg_temp.as_user(pg_temp.who(2));
SELECT pg_temp.expect('someone across a block is in neither the line nor its count', (SELECT at = now() - interval '2 hours' AND names = 'Lee, Ana, Priya' AND many = 4 FROM pg_temp.following() WHERE item = 'repost build:' || pg_temp.build(1)));
SELECT pg_temp.as_admin();
INSERT INTO public.user_blocks (blocker_id, blocked_id) VALUES (pg_temp.who(2), pg_temp.who(1));
SELECT pg_temp.as_user(pg_temp.who(2));
SELECT pg_temp.expect('nor is the work of someone across a block', NOT EXISTS (SELECT 1 FROM pg_temp.following() WHERE item LIKE '%' || pg_temp.build(1) || '%'));
SELECT pg_temp.as_admin();
DELETE FROM public.user_blocks WHERE blocker_id IN (pg_temp.who(2), pg_temp.who(7));
UPDATE public.builds SET status = 'draft' WHERE id = pg_temp.build(1);
SELECT pg_temp.as_user(pg_temp.who(2));
SELECT pg_temp.expect('taken back to a draft, it isn''t passed on', NOT EXISTS (SELECT 1 FROM pg_temp.following() WHERE item LIKE '%' || pg_temp.build(1) || '%'));
SELECT pg_temp.as_admin();
UPDATE public.builds SET status = 'published' WHERE id = pg_temp.build(1);

-- Reposts with words are posts, never merged; their later posts are nobody's replies
SELECT pg_temp.copy_step(1);
SELECT pg_temp.as_user(pg_temp.who(5));
CREATE TEMP TABLE ana AS SELECT pg_temp.words(1, pg_temp.step_target(1, 1), 'Ana over the step', 'Second', 'Third') AS id;
SELECT pg_temp.as_user(pg_temp.who(4));
CREATE TEMP TABLE priya AS SELECT pg_temp.words(2, pg_temp.post_target((SELECT id FROM ana)), 'Priya over Ana') AS id;
SELECT pg_temp.as_user(pg_temp.who(3));
CREATE TEMP TABLE tom AS SELECT pg_temp.words(3, pg_temp.post_target((SELECT id FROM priya)), 'Tom over Priya') AS id;
SELECT pg_temp.as_admin();
GRANT SELECT ON ana, priya, tom TO authenticated, anon;
-- They were posted at now(), so these pages end a second after it.
SELECT pg_temp.as_user(pg_temp.who(2));
SELECT pg_temp.expect('three posts, three cards', (SELECT count(*) = 3 FROM pg_temp.following(now() + interval '1 second') WHERE item IN (SELECT 'post post:' || id FROM (TABLE ana UNION ALL TABLE priya UNION ALL TABLE tom) x)));
SELECT pg_temp.expect('and no reply group of a thread''s own posts', NOT EXISTS (SELECT 1 FROM public.get_build_feed(now() + interval '1 second', 50, true) f, ana WHERE f.item_kind = 'reply_group' AND f.post_id = ana.id)
  AND NOT EXISTS (SELECT 1 FROM public.get_build_feed(now() + interval '1 second', 50, false) f, ana WHERE f.item_kind = 'reply_group' AND f.post_id = ana.id));

-- On, and counts
SELECT pg_temp.as_user(pg_temp.who(3));
SELECT pg_temp.expect('a step''s count is plain reposts and posts that carry it', (SELECT repost_count = 3 AND NOT reposted FROM public.get_repost_state(ARRAY['step:' || pg_temp.step(1)])));
SELECT pg_temp.expect('and on is my own plain one', (SELECT array_agg(reposted || ' ' || repost_count ORDER BY target_key) FROM public.get_repost_state(ARRAY['build:' || pg_temp.build(1), 'session:' || pg_temp.build(1) || ':s1', 'nonsense', 'step:x'])) = ARRAY['true 5', 'true 1']);

-- The earlier words and the original
SELECT pg_temp.expect('nearest first, down to the step', (SELECT jsonb_path_query_array(earlier, '$[*].body') = '["Priya over Ana", "Ana over the step"]' AND original ->> 'kind' = 'step' AND original ->> 'state' = 'ok' AND original -> 'snapshot' ->> 'made_by' = 'copy-step' FROM public.get_repost_cards(ARRAY[(SELECT id FROM tom)])));
SELECT pg_temp.as_admin();
INSERT INTO public.user_blocks (blocker_id, blocked_id) VALUES (pg_temp.who(2), pg_temp.who(4)), (pg_temp.who(5), pg_temp.who(2));
SELECT pg_temp.as_user(pg_temp.who(2));
SELECT pg_temp.expect('blocked either way: only why, never a word or a name', (SELECT earlier = '[{"state": "blocked"}, {"state": "unavailable"}]' AND original ->> 'state' = 'ok' FROM public.get_repost_cards(ARRAY[(SELECT id FROM tom)])));
SELECT pg_temp.expect('and nothing at all for a post you may not read', NOT EXISTS (SELECT 1 FROM public.get_repost_cards(ARRAY[(SELECT id FROM priya)])));
SELECT pg_temp.as_admin();
DELETE FROM public.user_blocks WHERE pg_temp.who(2) IN (blocker_id, blocked_id);
SELECT pg_temp.as_user(pg_temp.who(3));
INSERT INTO public.openbuild_posts (author_id, parent_id, root_id, body) SELECT pg_temp.who(3), id, id, 'Tom replies' FROM priya;
SELECT pg_temp.as_user(pg_temp.who(4));
SELECT pg_temp.expect('Priya deletes hers', public.delete_own_post((SELECT id FROM priya)) = 'kept');
SELECT pg_temp.as_user(pg_temp.who(2));
SELECT pg_temp.expect('its place is kept, and the original is still one read away', (SELECT earlier -> 0 = '{"state": "removed"}' AND original ->> 'state' = 'ok' FROM public.get_repost_cards(ARRAY[(SELECT id FROM tom)])));
SELECT pg_temp.expect('a deleted post is not in the feed, nor its replies', NOT EXISTS (SELECT 1 FROM public.get_build_feed(now() + interval '1 second', 50, true) f, priya WHERE f.post_id = priya.id));
SELECT pg_temp.as_admin();
UPDATE public.builds SET status = 'draft' WHERE id = pg_temp.build(1);
SELECT pg_temp.as_user(pg_temp.who(2));
SELECT pg_temp.expect('a build taken back to a draft reads as gone', (SELECT original = '{"kind": "step", "state": "build"}' FROM public.get_repost_cards(ARRAY[(SELECT id FROM tom)])));
SELECT pg_temp.as_admin();
UPDATE public.builds SET status = 'published' WHERE id = pg_temp.build(1);
SELECT pg_temp.as_anon();
SELECT pg_temp.expect('and is back when it is posted again, signed out too', (SELECT original ->> 'state' = 'ok' FROM public.get_repost_cards(ARRAY[(SELECT id FROM tom)])));
SELECT pg_temp.as_admin();
UPDATE public.builds SET making = '{}' WHERE id = pg_temp.build(1);
UPDATE public.build_nodes SET payload = payload - 'session' WHERE build_id = pg_temp.build(1);
SELECT pg_temp.as_user(pg_temp.who(2));
SELECT pg_temp.expect('a session no longer there isn''t passed on', NOT EXISTS (SELECT 1 FROM pg_temp.following(now() + interval '1 second') WHERE item LIKE 'repost session:%'));

-- A profile
SELECT pg_temp.expect('Reposts are the plain ones, by when', (SELECT array_agg(r.target_kind ORDER BY f.created_at DESC) FROM public.get_profile_feed('rp02_tom', 'reposts') f JOIN public.reposts r ON r.id = f.id) = ARRAY['post', 'build', 'step', 'build']);
SELECT pg_temp.expect('All includes them', (SELECT count(*) = 4 FROM public.get_profile_feed('rp02_tom', 'all') WHERE kind = 'repost'));
SELECT pg_temp.expect('Posts has the one with words, and no plain one', (SELECT array_agg(kind) FROM public.get_profile_feed('rp02_tom', 'topics')) = ARRAY['topic']);
SELECT pg_temp.expect('Replies has no later post', NOT EXISTS (SELECT 1 FROM public.get_profile_feed('rp02_ana', 'replies')));
SELECT pg_temp.passes(9, pg_temp.build_target(1), '1 minute');
SELECT pg_temp.as_anon();
SELECT pg_temp.expect('a private profile''s are not read', NOT EXISTS (SELECT 1 FROM public.get_profile_feed('rp02_sam', 'reposts')));
ROLLBACK;
