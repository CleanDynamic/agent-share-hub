-- RP-10 Part 3: deleting an account, as delete-my-account does it: delete_account_rows, then the auth user. What the person passed on
-- goes; what they wrote is treated as posts are treated today (topics go, replies in other people's topics stay as a sentence); and
-- other people's words stand, over "Build removed" where the build went.
-- See rp02-helpers.sql for how to run it and who is who. Nothing here writes to the live database.
\set ON_ERROR_STOP 1
BEGIN;
\ir rp02-helpers.sql

-- Priya over Maya's step, session and build, Kit over Priya, three times. Kit's of the session is a thread of two, whose second carries Ana's step.
CREATE TEMP TABLE stack (of text, who text, id uuid);
GRANT SELECT, INSERT ON stack TO PUBLIC;
CREATE FUNCTION pg_temp.of(_of text, _who text) RETURNS uuid LANGUAGE sql AS $$ SELECT id FROM stack WHERE stack.of = _of AND stack.who = _who $$;
CREATE FUNCTION pg_temp.gone(_who integer) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_temp.as_admin();
  PERFORM public.delete_account_rows(pg_temp.who(_who));
  DELETE FROM auth.users WHERE id = pg_temp.who(_who);
  PERFORM pg_temp.as_user(pg_temp.who(2));
END $$;
SELECT pg_temp.copy_step(1);
SELECT pg_temp.as_user(pg_temp.who(4));
INSERT INTO stack SELECT 'step', 'priya', pg_temp.words(1, pg_temp.step_target(1, 1), 'Priyas own words');
INSERT INTO stack SELECT 'session', 'priya', pg_temp.words(2, jsonb_build_object('kind', 'session', 'build_id', pg_temp.build(1), 'session_key', 's1'), 'Priyas own words');
INSERT INTO stack SELECT 'build', 'priya', pg_temp.words(3, pg_temp.build_target(1), 'Priyas own words', 'and a second post');
SELECT pg_temp.as_user(pg_temp.who(2));
INSERT INTO stack SELECT f, 'kit', pg_temp.words(10 + n::int, pg_temp.post_target(pg_temp.of(f, 'priya')), 'Kits own words') FROM unnest(ARRAY['step', 'session', 'build']) WITH ORDINALITY x(f, n);
-- Plain reposts: Priya of the build, Tom of the step, Kit of Priya's words. A reply of Priya's in Lee's topic, and Tom's under Priya's words.
SELECT public.toggle_repost('post', _post => pg_temp.of('build', 'priya'), _on => true) \g /dev/null
SELECT pg_temp.as_user(pg_temp.who(3));
SELECT public.toggle_repost('step', pg_temp.build(1), _node => pg_temp.step(1), _on => true) \g /dev/null
INSERT INTO public.openbuild_posts (author_id, parent_id, root_id, body) SELECT pg_temp.who(3), id, id, 'Toms reply to Priya' FROM stack WHERE of = 'build' AND who = 'priya';
SELECT pg_temp.as_user(pg_temp.who(4));
SELECT public.toggle_repost('build', pg_temp.build(1), _on => true) \g /dev/null
INSERT INTO public.openbuild_posts (author_id, parent_id, root_id, body) VALUES (pg_temp.who(4), pg_temp.post(1), pg_temp.post(1), 'Priyas reply to Lee');

SELECT pg_temp.as_admin();
CREATE FUNCTION pg_temp.says() RETURNS text LANGUAGE sql AS $$
  SELECT string_agg(s.of || ': ' || (SELECT coalesce(string_agg(e ->> 'state', ' ' ORDER BY o), '-') FROM jsonb_array_elements(c.earlier) WITH ORDINALITY x(e, o)) || ' | ' || (c.original ->> 'state'), ', ' ORDER BY s.of)
    FROM stack s JOIN public.get_repost_cards(ARRAY(SELECT id FROM stack)) c ON c.post_id = s.id WHERE s.who = 'kit'
$$;
CREATE FUNCTION pg_temp.words_of_kit() RETURNS text LANGUAGE sql AS $$ SELECT string_agg(DISTINCT p.body, '/') || ' x' || count(*) FROM public.openbuild_posts p JOIN stack s ON s.id = p.id AND s.who = 'kit' $$;
SELECT pg_temp.as_user(pg_temp.who(2));

\echo 'before'
SELECT pg_temp.expect('the words before, and the work, three times', pg_temp.says() = 'build: ok | ok, session: ok | ok, step: ok | ok');

\echo 'the one who passed it on first deletes their account'
SELECT pg_temp.gone(4);
SELECT pg_temp.expect('their plain reposts go', NOT EXISTS (SELECT 1 FROM public.reposts WHERE user_id = pg_temp.who(4)));
SELECT pg_temp.expect('and so do plain reposts of what they wrote, which is no longer there', NOT EXISTS (SELECT 1 FROM public.reposts WHERE target_kind = 'post' AND post_id IS NULL));
SELECT pg_temp.expect('their posts and threads go, with the replies in them, as topics do today', NOT EXISTS (SELECT 1 FROM public.openbuild_posts WHERE body LIKE '%Priyas own%' OR body = 'and a second post' OR body = 'Toms reply to Priya'));
SELECT pg_temp.expect('their reply in someone else''s topic stays as a sentence', (SELECT body FROM public.openbuild_posts WHERE author_id = pg_temp.who(4) OR (parent_id = pg_temp.post(1) AND id <> pg_temp.post(2))) = 'This reply was removed');
SELECT pg_temp.expect('Kit''s words stand', pg_temp.words_of_kit() = 'Kits own words x3');
SELECT pg_temp.expect('over the work, with Post removed between', pg_temp.says() = 'build: removed | ok, session: removed | ok, step: removed | ok');

\echo 'then the builder does'
SELECT pg_temp.gone(1);
SELECT pg_temp.expect('the builds go', NOT EXISTS (SELECT 1 FROM public.builds WHERE id IN (pg_temp.build(1), pg_temp.build(2))));
SELECT pg_temp.expect('Kit''s words still stand', pg_temp.words_of_kit() = 'Kits own words x3');
SELECT pg_temp.expect('over Build removed, whichever of its work they were about', pg_temp.says() = 'build: removed | build, session: removed | build, step: removed | build');
SELECT pg_temp.expect('and no copy of the step is left in what anyone can read', NOT EXISTS (SELECT 1 FROM public.post_attachments WHERE snapshot::text LIKE '%List every figure%'));
SELECT pg_temp.as_admin();
SELECT pg_temp.expect('nor in what nobody can', NOT EXISTS (SELECT 1 FROM public.step_copies WHERE node_id = pg_temp.step(1)));
SELECT pg_temp.expect('Tom''s plain repost of the step goes with it', NOT EXISTS (SELECT 1 FROM public.reposts WHERE target_key = 'step:' || pg_temp.step(1)));

\echo 'and Kit'
SELECT pg_temp.as_user(pg_temp.who(2));
SELECT pg_temp.gone(2);
SELECT pg_temp.expect('nothing of anyone''s is in the way of the last one', NOT EXISTS (SELECT 1 FROM public.openbuild_posts WHERE body = 'Kits own words'));
\echo 'RP-10 account: done'
ROLLBACK;
