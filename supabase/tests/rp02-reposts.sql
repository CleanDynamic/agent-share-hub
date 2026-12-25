-- RP-02 Part 1: plain reposts. See rp02-helpers.sql for how to run it and who is who.
\set ON_ERROR_STOP 1
BEGIN;
\ir rp02-helpers.sql

-- Reposting and taking back
SELECT pg_temp.as_user(pg_temp.who(3));
SELECT pg_temp.expect('a build is reposted', public.toggle_repost('build', pg_temp.build(1)));
SELECT pg_temp.expect('a step is another thing', public.toggle_repost('step', pg_temp.build(1), NULL, pg_temp.step(1)));
SELECT pg_temp.expect('a session is another', public.toggle_repost('session', pg_temp.build(1), 's1'));
SELECT pg_temp.expect('a post is reposted', public.toggle_repost('post', _post => pg_temp.post(1)));
SELECT pg_temp.expect('a reply is a post too', public.toggle_repost('post', _post => pg_temp.post(2)));
SELECT pg_temp.expect('five rows, each named by its thing', (SELECT array_agg(split_part(target_key, ':', 1) ORDER BY target_key) FROM public.reposts WHERE user_id = pg_temp.who(3)) = ARRAY['build','post','post','session','step']);
SELECT pg_temp.expect('the same request twice does it once', public.toggle_repost('build', pg_temp.build(1), _on => true) AND (SELECT count(*) = 1 FROM public.reposts WHERE target_kind = 'build'));
SELECT pg_temp.expect('pressed again, it is taken back', NOT public.toggle_repost('build', pg_temp.build(1)));
SELECT pg_temp.expect('and its row stays', (SELECT undone_at IS NOT NULL FROM public.reposts WHERE target_kind = 'build'));
SELECT pg_temp.expect('taking back what isn''t there is no error', NOT public.toggle_repost('step', pg_temp.build(1), NULL, pg_temp.step(3), NULL, false));

-- Undone and reposted
SELECT pg_temp.as_admin();
UPDATE public.reposts SET first_at = now() - interval '6 days', undone_at = now() - interval '3 hours' WHERE target_kind = 'build';
SELECT pg_temp.as_user(pg_temp.who(3));
SELECT pg_temp.expect('within a day', public.toggle_repost('build', pg_temp.build(1)));
SELECT pg_temp.expect('it keeps its first time', (SELECT first_at = now() - interval '6 days' AND created_at = now() FROM public.reposts WHERE target_kind = 'build'));
SELECT pg_temp.as_admin();
UPDATE public.reposts SET undone_at = now() - interval '25 hours' WHERE target_kind = 'build';
SELECT pg_temp.as_user(pg_temp.who(3));
SELECT pg_temp.expect('after a day', public.toggle_repost('build', pg_temp.build(1)));
SELECT pg_temp.expect('it starts again', (SELECT first_at = now() FROM public.reposts WHERE target_kind = 'build'));

-- What can't be reposted
SELECT pg_temp.refused_with('a draft', $$SELECT public.toggle_repost('build', pg_temp.build(2))$$, 'not posted');
SELECT pg_temp.refused_with('a draft''s step', $$SELECT public.toggle_repost('step', pg_temp.build(2), NULL, pg_temp.step(9))$$, 'not posted');
SELECT pg_temp.refused_with('a draft''s step under a posted build', $$SELECT public.toggle_repost('step', pg_temp.build(1), NULL, pg_temp.step(9))$$, 'not in that build');
SELECT pg_temp.refused_with('a session it hasn''t got', $$SELECT public.toggle_repost('session', pg_temp.build(1), 's9')$$, 'not in that build');
SELECT pg_temp.refused_with('nothing at all', $$SELECT public.toggle_repost('build')$$, 'can''t be reposted');
SELECT pg_temp.refused_with('a kind there isn''t', $$SELECT public.toggle_repost('comment', pg_temp.build(1))$$, 'can''t be reposted');
SELECT pg_temp.refused('writing the table', $$INSERT INTO public.reposts (user_id, target_kind, build_id) VALUES (pg_temp.who(3), 'build', pg_temp.build(4))$$);
SELECT pg_temp.refused('changing the table', $$UPDATE public.reposts SET first_at = now() - interval '1 year'$$);
SELECT pg_temp.refused('deleting from the table', $$DELETE FROM public.reposts$$);
SELECT pg_temp.as_admin();
UPDATE public.openbuild_posts SET hidden_by = pg_temp.who(1), hidden_reason = 'test' WHERE id = pg_temp.post(1);
SELECT pg_temp.as_user(pg_temp.who(4));
SELECT pg_temp.refused_with('a hidden post', $$SELECT public.toggle_repost('post', _post => pg_temp.post(1))$$, 'hidden');
SELECT pg_temp.refused_with('a reply in a hidden post', $$SELECT public.toggle_repost('post', _post => pg_temp.post(2))$$, 'hidden');
SELECT pg_temp.expect('a hidden post''s reposts aren''t read', NOT EXISTS (SELECT 1 FROM public.reposts WHERE target_kind = 'post'));
SELECT pg_temp.as_user(pg_temp.who(8));
SELECT pg_temp.refused_with('the work of someone who blocked you', $$SELECT public.toggle_repost('build', pg_temp.build(1))$$, 'can''t be reposted');
SELECT pg_temp.expect('nor are its reposts read', NOT EXISTS (SELECT 1 FROM public.reposts));
SELECT pg_temp.as_anon();
SELECT pg_temp.refused('signed out', $$SELECT public.toggle_repost('build', pg_temp.build(1))$$);

-- Your own work
SELECT pg_temp.as_user(pg_temp.who(1));
SELECT pg_temp.expect('the builder reposts their own', public.toggle_repost('build', pg_temp.build(1)));

-- Who reads them
SELECT pg_temp.as_user(pg_temp.who(9));
SELECT pg_temp.expect('a private person reposts', public.toggle_repost('build', pg_temp.build(1)));
SELECT pg_temp.expect('and reads their own', EXISTS (SELECT 1 FROM public.reposts WHERE user_id = pg_temp.who(9)));
SELECT pg_temp.as_anon();
SELECT pg_temp.expect('signed out, reposts are read', EXISTS (SELECT 1 FROM public.reposts WHERE user_id = pg_temp.who(3)));
SELECT pg_temp.expect('but not a private person''s', NOT EXISTS (SELECT 1 FROM public.reposts WHERE user_id = pg_temp.who(9)));
SELECT pg_temp.as_admin();
INSERT INTO public.follows (follower_id, following_id) VALUES (pg_temp.who(7), pg_temp.who(9));
INSERT INTO public.user_blocks (blocker_id, blocked_id) VALUES (pg_temp.who(4), pg_temp.who(3));
SELECT pg_temp.as_user(pg_temp.who(7));
SELECT pg_temp.expect('a follower reads the private person''s', EXISTS (SELECT 1 FROM public.reposts WHERE user_id = pg_temp.who(9)));
SELECT pg_temp.as_user(pg_temp.who(4));
SELECT pg_temp.expect('nobody reads a person they blocked', NOT EXISTS (SELECT 1 FROM public.reposts WHERE user_id = pg_temp.who(3)));

-- The thing changes or goes
SELECT pg_temp.as_admin();
UPDATE public.builds SET status = 'draft' WHERE id = pg_temp.build(1);
SELECT pg_temp.as_anon();
SELECT pg_temp.expect('taken back to a draft, its reposts aren''t read', NOT EXISTS (SELECT 1 FROM public.reposts WHERE build_id = pg_temp.build(1)));
SELECT pg_temp.as_user(pg_temp.who(3));
SELECT pg_temp.expect('and can still be taken back', NOT public.toggle_repost('build', pg_temp.build(1), _on => false));
SELECT pg_temp.as_admin();
UPDATE public.builds SET status = 'published' WHERE id = pg_temp.build(1);
DELETE FROM public.build_nodes WHERE id = pg_temp.step(1);
SELECT pg_temp.expect('a deleted step takes its plain reposts', NOT EXISTS (SELECT 1 FROM public.reposts WHERE target_kind = 'step'));
ROLLBACK;
