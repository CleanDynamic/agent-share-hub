-- RP-02: hiding a piece of work, and showing it again, by a space moderator and by a site admin. See rp02-helpers.sql for how to run it and who
-- is who. Here Amara moderates a space, and Priya and Lee are site admins who moderate nothing.
\set ON_ERROR_STOP 1
BEGIN;
\ir rp02-helpers.sql

UPDATE public.profiles SET is_admin = true WHERE id IN (pg_temp.who(4), pg_temp.who(6));
INSERT INTO public.spaces (id, slug, name, creator_id) VALUES ('66666666-0000-4000-8000-000000000001', 'rp02-space', 'RP-02 space', pg_temp.who(1));
INSERT INTO public.space_members (space_id, user_id, role) VALUES ('66666666-0000-4000-8000-000000000001', pg_temp.who(7), 'moderator');
INSERT INTO public.post_spaces (post_id, space_id) VALUES (pg_temp.post(1), '66666666-0000-4000-8000-000000000001');
-- Step 1 on Lee's post in the space and on a post in none, a build beside it, and Tom's suggested edit of step 1 in a reply.
INSERT INTO public.openbuild_posts (id, author_id, root_id, body) VALUES (pg_temp.post(5), pg_temp.who(6), pg_temp.post(5), 'In no space');
INSERT INTO public.post_attachments (post_id, position, kind, build_id, node_id, snapshot) VALUES
  (pg_temp.post(1), 0, 'step', pg_temp.build(1), pg_temp.step(1), NULL),
  (pg_temp.post(5), 0, 'step', pg_temp.build(1), pg_temp.step(1), NULL),
  (pg_temp.post(1), 1, 'build', pg_temp.build(1), NULL, NULL),
  (pg_temp.post(2), 0, 'step', pg_temp.build(1), pg_temp.step(1), '{"suggestion": true, "payload": {"prompt": "Tom''s edit"}}');
-- Ana and Tom each repost step 1 with words. It was edited in between, so their copies, and their keys, differ. Lee's is over the build.
SELECT pg_temp.copy_step(1);
SELECT pg_temp.as_user(pg_temp.who(5));
CREATE TEMP TABLE r AS SELECT 'ana'::text AS who, pg_temp.words(1, pg_temp.step_target(1, 1), 'Ana over the step') AS id;
SELECT pg_temp.as_admin();
UPDATE public.build_nodes SET title = 'Put the rules in one table' WHERE id = pg_temp.step(1);
SELECT pg_temp.copy_step(1);
GRANT SELECT, INSERT ON r TO PUBLIC;
SELECT pg_temp.as_user(pg_temp.who(3));
INSERT INTO r SELECT 'tom', pg_temp.words(2, pg_temp.step_target(1, 1), 'Tom over the step');
SELECT pg_temp.as_user(pg_temp.who(6));
INSERT INTO r SELECT 'lee', pg_temp.words(3, pg_temp.build_target(1), 'Lee over the build');
-- Ana's other repost has her own posted build in it, which is on Lee's post in the space as well.
INSERT INTO public.post_attachments (post_id, position, kind, build_id) VALUES (pg_temp.post(1), 2, 'build', pg_temp.build(4));
SELECT pg_temp.as_user(pg_temp.who(5));
CREATE TEMP TABLE own AS SELECT public.create_repost(jsonb_build_object('client_id', gen_random_uuid(), 'target', pg_temp.build_target(1), 'posts',
  jsonb_build_array(jsonb_build_object('body', 'Mine too', 'attachments', jsonb_build_array(jsonb_build_object('kind', 'build', 'build_id', pg_temp.build(4))))))) AS id;
GRANT SELECT ON own TO PUBLIC;
-- And as it is: step 1 by Ana and by Kit, step 2 by Tom.
SELECT pg_temp.as_user(pg_temp.who(5));
SELECT public.toggle_repost('step', pg_temp.build(1), _node => pg_temp.step(1), _on => true) \g /dev/null
SELECT pg_temp.as_user(pg_temp.who(3));
SELECT public.toggle_repost('step', pg_temp.build(1), _node => pg_temp.step(2), _on => true) \g /dev/null
SELECT pg_temp.as_user(pg_temp.who(2));
SELECT public.toggle_repost('step', pg_temp.build(1), _node => pg_temp.step(1), _on => true) \g /dev/null
-- A report of the piece in the space, and one of it in Ana's repost.
INSERT INTO public.work_reports (post_id, position, work_key, kind, reporter_id, reason)
  SELECT a.post_id, a.position, a.work_key, a.kind, pg_temp.who(2), 'key' FROM public.post_attachments a
   WHERE (a.post_id = pg_temp.post(1) AND a.position = 0) OR (a.role = 'original' AND a.post_id = (SELECT id FROM r WHERE who = 'ana'));

SELECT pg_temp.as_admin();
-- The pieces that are hidden, by where they are; what Kit's card under each repost says; and the plain reposts Following gives Kit.
CREATE FUNCTION pg_temp.hidden() RETURNS text LANGUAGE sql SECURITY DEFINER AS $$
  SELECT coalesce(string_agg(x.at, ' ' ORDER BY x.at), 'none') FROM (
    SELECT coalesce(r.who, 'post' || right(a.post_id::text, 1) || ':' || a.position) AS at FROM public.post_attachments a LEFT JOIN r ON r.id = a.post_id WHERE a.hidden_by IS NOT NULL) x
$$;
CREATE FUNCTION pg_temp.cards() RETURNS text LANGUAGE sql AS $$
  SELECT string_agg(r.who || '=' || (c.original ->> 'state'), ' ' ORDER BY r.who) FROM r JOIN public.get_repost_cards(ARRAY(SELECT id FROM r)) c ON c.post_id = r.id
$$;
CREATE FUNCTION pg_temp.plain() RETURNS text LANGUAGE sql AS $$
  SELECT coalesce(string_agg(DISTINCT 'step' || right(repost_node_id::text, 1), ' '), 'none') FROM public.get_build_feed(now() + interval '1 minute', 50, true) WHERE item_kind = 'repost' AND repost_target_kind = 'step'
$$;
SELECT pg_temp.as_user(pg_temp.who(2));
SELECT pg_temp.expect('before: every card is shown, and both steps are in Following', pg_temp.hidden() = 'none' AND pg_temp.cards() = 'ana=ok lee=ok tom=ok' AND pg_temp.plain() = 'step1 step2');
CREATE TEMP TABLE build_before AS SELECT to_jsonb(b) AS build, (SELECT jsonb_agg(to_jsonb(n) ORDER BY n.id) FROM public.build_nodes n WHERE n.build_id = b.id) AS steps FROM public.builds b WHERE b.id = pg_temp.build(1);
GRANT SELECT ON build_before TO PUBLIC;

-- A space moderator hides, and undoes
SELECT pg_temp.as_user(pg_temp.who(7));
SELECT pg_temp.expect('a moderator is shown the places their hide reaches, and no repost', (SELECT count(*) = 2 AND bool_and(post_id IN (pg_temp.post(1), pg_temp.post(5))) FROM public.work_appearances(pg_temp.post(1), 0::smallint)));
SELECT pg_temp.expect('they hide it in those two', public.hide_work(pg_temp.post(1), 0::smallint, 'Not here') = 2 AND pg_temp.hidden() = 'post1:0 post5:0');
SELECT pg_temp.as_user(pg_temp.who(2));
SELECT pg_temp.expect('no repost changes, with words or without', pg_temp.cards() = 'ana=ok lee=ok tom=ok' AND pg_temp.plain() = 'step1 step2');
SELECT pg_temp.expect('the report where it was hidden is closed, the one on the repost is not', (SELECT string_agg(status, ' ' ORDER BY post_id = pg_temp.post(1)) FROM public.work_reports) = 'open hidden');
SELECT pg_temp.as_user(pg_temp.who(6));
SELECT pg_temp.expect('and the step can still be reposted', public.toggle_repost('step', pg_temp.build(1), _node => pg_temp.step(1), _on => true));
SELECT public.toggle_repost('step', pg_temp.build(1), _node => pg_temp.step(1), _on => false) \g /dev/null
SELECT pg_temp.as_user(pg_temp.who(7));
SELECT pg_temp.expect('they hide the whole build, and the repost of it stays', public.hide_work(pg_temp.post(1), 1::smallint, 'Nor this') = 1 AND pg_temp.cards() = 'ana=ok lee=ok tom=ok');
SELECT public.unhide_work(pg_temp.post(1), 1::smallint) \g /dev/null
SELECT pg_temp.expect('they hide Ana''s build, and the one she attached to her repost stays', public.hide_work(pg_temp.post(1), 2::smallint, 'Nor this') = 1
  AND (SELECT count(*) FROM public.post_attachments a JOIN own ON own.id = a.post_id WHERE a.role = 'own' AND a.hidden_by IS NULL) = 1);
SELECT public.unhide_work(pg_temp.post(1), 2::smallint) \g /dev/null
SELECT public.unhide_work(pg_temp.post(1), 0::smallint) \g /dev/null
SELECT pg_temp.expect('and they undo their own', pg_temp.hidden() = 'none');
SELECT pg_temp.refused('a moderator hides a piece that is in no space', $$SELECT public.hide_work(pg_temp.post(5), 0::smallint, 'why')$$);
SELECT pg_temp.refused('or one in a repost', $$SELECT public.hide_work((SELECT id FROM r WHERE who = 'ana'), 0::smallint, 'why')$$);

-- A site admin hides, over a moderator's hide
SELECT public.hide_work(pg_temp.post(1), 0::smallint, 'Not here') \g /dev/null
SELECT pg_temp.as_user(pg_temp.who(4));
SELECT pg_temp.expect('a site admin is shown the reposts too', (SELECT count(*) FROM public.work_appearances(pg_temp.post(1), 0::smallint)) = 4);
SELECT pg_temp.expect('they hide the step in all four', public.hide_work(pg_temp.post(1), 0::smallint, 'A real key') = 4 AND pg_temp.hidden() = 'ana post1:0 post5:0 tom');
SELECT pg_temp.expect('the report on the repost is closed as well', NOT EXISTS (SELECT 1 FROM public.work_reports WHERE status = 'open'));
SELECT pg_temp.as_user(pg_temp.who(2));
SELECT pg_temp.expect('the card says it is hidden, and nothing else', (SELECT c.original = '{"of": "step", "state": "hidden"}' FROM r, public.get_repost_cards(ARRAY[r.id]) c WHERE r.who = 'ana'));
SELECT pg_temp.expect('the build''s repost is as it was', pg_temp.cards() = 'ana=hidden lee=ok tom=hidden');
SELECT pg_temp.expect('the words stay, in the post and in Following', (SELECT count(*) FROM r JOIN public.openbuild_posts p ON p.id = r.id WHERE p.body LIKE '% over the step') = 2
  AND (SELECT count(*) FROM public.get_build_feed(now() + interval '1 minute', 50, true) f JOIN r ON r.id = f.post_id WHERE f.item_kind = 'post' AND r.who IN ('ana', 'tom')) = 2);
SELECT pg_temp.expect('the copy itself can''t be read', NOT EXISTS (SELECT 1 FROM public.post_attachments a JOIN r ON r.id = a.post_id WHERE r.who IN ('ana', 'tom') AND a.role = 'original'));
SELECT pg_temp.as_user(pg_temp.who(5));
SELECT pg_temp.expect('but by the person who reposted it, as any post''s writer can read what was hidden in it', EXISTS (SELECT 1 FROM public.post_attachments a JOIN r ON r.id = a.post_id WHERE r.who = 'ana' AND a.role = 'original' AND a.hidden_reason = 'A real key'));
SELECT pg_temp.as_user(pg_temp.who(2));
SELECT pg_temp.expect('the plain reposts of it are out of Following, and the other step''s is not', pg_temp.plain() = 'step2');
SELECT pg_temp.expect('and off the profile', NOT EXISTS (SELECT 1 FROM public.get_profile_feed('rp02_ana', 'reposts')) AND NOT EXISTS (SELECT 1 FROM public.reposts WHERE user_id = pg_temp.who(5)));
SELECT pg_temp.expect('your own is still marked, and nothing is counted', (SELECT reposted AND repost_count = 0 FROM public.get_repost_state(ARRAY['step:' || pg_temp.step(1)])));
SELECT pg_temp.as_user(pg_temp.who(3));
SELECT pg_temp.refused_with('it can''t be reposted as it is', $$SELECT public.toggle_repost('step', pg_temp.build(1), _node => pg_temp.step(1), _on => true)$$, 'That step is hidden');
SELECT pg_temp.refused_with('or with words', $$SELECT pg_temp.words(4, pg_temp.step_target(1, 1), 'x')$$, 'That step is hidden');
SELECT pg_temp.as_user(pg_temp.who(1));
SELECT pg_temp.refused_with('or by its own builder', $$SELECT public.toggle_repost('step', pg_temp.build(1), _node => pg_temp.step(1), _on => true)$$, 'That step is hidden');
SELECT pg_temp.expect('the build can, and so can its session', public.toggle_repost('build', pg_temp.build(1), _on => true) AND public.toggle_repost('session', pg_temp.build(1), 's1', _on => true));
SELECT pg_temp.as_admin();
SAVEPOINT taken_back;
SELECT pg_temp.as_user(pg_temp.who(2));
SELECT public.toggle_repost('step', pg_temp.build(1), _node => pg_temp.step(1), _on => false) \g /dev/null
SELECT pg_temp.expect('but a repost of it can be taken back', NOT (SELECT reposted FROM public.get_repost_state(ARRAY['step:' || pg_temp.step(1)])));
ROLLBACK TO SAVEPOINT taken_back;
SELECT pg_temp.as_user(pg_temp.who(2));
CREATE TEMP TABLE over AS SELECT pg_temp.words(5, pg_temp.post_target((SELECT id FROM r WHERE who = 'ana')), 'Kit over Ana') AS id;
SELECT pg_temp.expect('words over Ana''s repost carry her post, never the step', (SELECT kind = 'post' AND ref_post_id = (SELECT id FROM r WHERE who = 'ana') FROM public.post_attachments a JOIN over ON over.id = a.post_id WHERE role = 'original'));
SELECT pg_temp.as_anon();
SELECT pg_temp.expect('the build is not touched, and is still read signed out', (SELECT b.build = to_jsonb(x) AND b.steps = (SELECT jsonb_agg(to_jsonb(n) ORDER BY n.id) FROM public.build_nodes n WHERE n.build_id = x.id) FROM build_before b, public.builds x WHERE x.id = pg_temp.build(1)));
SELECT pg_temp.as_admin();
SELECT pg_temp.expect('nor is Tom''s suggested edit', (SELECT hidden_by IS NULL FROM public.post_attachments WHERE post_id = pg_temp.post(2)));

-- Only a site admin undoes it
SELECT pg_temp.as_user(pg_temp.who(7));
SELECT pg_temp.refused_with('the moderator can''t, though they hid it first', $$SELECT public.unhide_work(pg_temp.post(1), 0::smallint)$$, 'only a site admin');
SELECT pg_temp.as_user(pg_temp.who(5));
SELECT pg_temp.refused('nor the person who reposted it', $$SELECT public.unhide_work((SELECT id FROM r WHERE who = 'ana'), 0::smallint)$$);
SELECT pg_temp.as_user(pg_temp.who(1));
SELECT pg_temp.refused('nor its builder', $$SELECT public.unhide_work(pg_temp.post(1), 0::smallint)$$);
SELECT pg_temp.refused('nor anyone, in the table', $$DELETE FROM public.site_hidden_steps$$);
SELECT pg_temp.as_admin();
SAVEPOINT gone;
DELETE FROM public.openbuild_posts WHERE id IN (pg_temp.post(1), pg_temp.post(5)) OR id IN (SELECT id FROM r);
SELECT pg_temp.as_user(pg_temp.who(3));
SELECT pg_temp.refused_with('deleting every post it was hidden in doesn''t undo it', $$SELECT public.toggle_repost('step', pg_temp.build(1), _node => pg_temp.step(1), _on => true)$$, 'That step is hidden');
ROLLBACK TO SAVEPOINT gone;
SELECT pg_temp.as_user(pg_temp.who(6));
SELECT public.unhide_work((SELECT id FROM r WHERE who = 'ana'), 0::smallint) \g /dev/null
SELECT pg_temp.expect('another site admin undoes it from Ana''s repost, everywhere', pg_temp.hidden() = 'none');
SELECT pg_temp.as_user(pg_temp.who(2));
SELECT pg_temp.expect('the reposts are back, with words and without', pg_temp.cards() = 'ana=ok lee=ok tom=ok' AND pg_temp.plain() = 'step1 step2');
SELECT pg_temp.expect('each with the copy it had', (SELECT array_agg(c.original -> 'snapshot' ->> 'title' ORDER BY r.who) FROM r JOIN public.get_repost_cards(ARRAY(SELECT id FROM r)) c ON c.post_id = r.id WHERE r.who <> 'lee') = ARRAY['Put the rules in a table', 'Put the rules in one table']);
SELECT pg_temp.expect('and counted: Ana''s and Kit''s, and the two with words', (SELECT repost_count FROM public.get_repost_state(ARRAY['step:' || pg_temp.step(1)])) = 4);
SELECT pg_temp.as_user(pg_temp.who(3));
SELECT pg_temp.expect('it can be reposted again', public.toggle_repost('step', pg_temp.build(1), _node => pg_temp.step(1), _on => true));

-- From a repost, and what a hide leaves alone
SELECT pg_temp.as_user(pg_temp.who(4));
SELECT pg_temp.expect('a site admin hides it from a repost: every repost of it', public.hide_work((SELECT id FROM r WHERE who = 'tom'), 0::smallint, 'why') = 2 AND pg_temp.hidden() = 'ana tom');
SELECT public.unhide_work((SELECT id FROM r WHERE who = 'tom'), 0::smallint) \g /dev/null
SELECT pg_temp.expect('a suggested edit is hidden alone', public.hide_work(pg_temp.post(2), 0::smallint, 'why') = 1 AND pg_temp.hidden() = 'post2:0' AND pg_temp.cards() = 'ana=ok lee=ok tom=ok');
SELECT public.unhide_work(pg_temp.post(2), 0::smallint) \g /dev/null
SELECT pg_temp.refused_with('there is nothing to hide in a post passed on', $$SELECT public.hide_work((SELECT id FROM over), 0::smallint, 'why')$$, 'no piece there');

-- A builder can't stop it
SELECT pg_temp.as_admin();
UPDATE public.builds SET allow_as_post_source = false WHERE id = pg_temp.build(1);
SELECT pg_temp.as_user(pg_temp.who(7));
SELECT pg_temp.expect('by no longer letting the build start posts', public.hide_work(pg_temp.post(1), 0::smallint, 'why') = 2);
SELECT pg_temp.as_admin();
UPDATE public.builds SET status = 'draft' WHERE id = pg_temp.build(1);
SELECT pg_temp.as_user(pg_temp.who(4));
SELECT pg_temp.expect('or by taking it back to a draft', public.hide_work(pg_temp.post(1), 0::smallint, 'why') = 4);
ROLLBACK;
