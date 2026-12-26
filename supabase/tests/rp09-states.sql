-- RP-09: every state of a repost, read as the browser reads it: get_repost_cards, the post and its attachments, and Following. What each one
-- withholds is looked for in the whole answer. rp02-*.sql test the rules one at a time; this is each state, and the ones that meet.
-- See rp02-helpers.sql for how to run it and who is who. Nothing here writes to the live database.
\set ON_ERROR_STOP 1
BEGIN;
\ir rp02-helpers.sql

UPDATE public.profiles SET is_admin = true WHERE id = pg_temp.who(6);
-- The stack of the pictures: Priya over the work, Ana over Priya, Kit over Ana, on step 1, session s1 and the build. The work is Maya's.
CREATE TEMP TABLE stack (of text, who text, id uuid);
GRANT SELECT, INSERT ON stack TO PUBLIC;
CREATE FUNCTION pg_temp.of(_of text, _who text) RETURNS uuid LANGUAGE sql AS $$ SELECT id FROM stack WHERE stack.of = _of AND stack.who = _who $$;
CREATE FUNCTION pg_temp.stack_on(_of text, _target jsonb, _n integer) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_temp.as_user(pg_temp.who(4));
  INSERT INTO stack SELECT _of, 'priya', pg_temp.words(_n + 1, _target, 'Priyas own words');
  PERFORM pg_temp.as_user(pg_temp.who(5));
  INSERT INTO stack SELECT _of, 'ana', pg_temp.words(_n + 2, pg_temp.post_target(pg_temp.of(_of, 'priya')), 'Anas own words');
  PERFORM pg_temp.as_user(pg_temp.who(2));
  INSERT INTO stack SELECT _of, 'kit', pg_temp.words(_n + 3, pg_temp.post_target(pg_temp.of(_of, 'ana')), 'Kits own words');
END $$;
SELECT pg_temp.copy_step(1);
SELECT pg_temp.stack_on('step', pg_temp.step_target(1, 1), 10);
SELECT pg_temp.stack_on('session', jsonb_build_object('kind', 'session', 'build_id', pg_temp.build(1), 'session_key', 's1'), 20);
SELECT pg_temp.stack_on('build', pg_temp.build_target(1), 30);
-- Tom's thread of three, whose second post carries Ana's posted step. And plain reposts: Tom and Ana of the step, Tom of the build and session.
SELECT pg_temp.as_user(pg_temp.who(5));
CREATE TEMP TABLE thread AS SELECT public.create_repost(jsonb_build_object('client_id', gen_random_uuid(), 'target', pg_temp.build_target(1), 'posts', jsonb_build_array(
  jsonb_build_object('body', 'First of three'),
  jsonb_build_object('body', 'Second of three', 'attachments', jsonb_build_array(jsonb_build_object('kind', 'step', 'build_id', pg_temp.build(4), 'node_id', pg_temp.step(8)))),
  jsonb_build_object('body', 'Third of three')))) AS id;
GRANT SELECT ON thread TO PUBLIC;
SELECT public.toggle_repost('step', pg_temp.build(1), _node => pg_temp.step(1), _on => true) \g /dev/null
SELECT pg_temp.as_user(pg_temp.who(3));
SELECT public.toggle_repost('step', pg_temp.build(1), _node => pg_temp.step(1), _on => true) \g /dev/null
SELECT public.toggle_repost('session', pg_temp.build(1), _session => 's1', _on => true) \g /dev/null
SELECT public.toggle_repost('build', pg_temp.build(1), _on => true) \g /dev/null

SELECT pg_temp.as_admin();
-- What the browser is given for Kit's three cards: the states in order, and everything there is to read in the answers.
CREATE FUNCTION pg_temp.says(_who text DEFAULT 'kit') RETURNS text LANGUAGE sql AS $$
  SELECT string_agg(s.of || ': ' || (SELECT coalesce(string_agg(e ->> 'state', ' ' ORDER BY o), '-') FROM jsonb_array_elements(c.earlier) WITH ORDINALITY x(e, o)) || ' | ' || (c.original ->> 'state'), ', ' ORDER BY s.of)
    FROM stack s JOIN public.get_repost_cards(ARRAY(SELECT id FROM stack)) c ON c.post_id = s.id WHERE s.who = _who
$$;
CREATE FUNCTION pg_temp.reads(_who text DEFAULT 'kit') RETURNS text LANGUAGE sql AS $$
  SELECT string_agg(to_jsonb(c)::text, ' ') || ' ' || (SELECT coalesce(string_agg(to_jsonb(a)::text, ' '), '') FROM public.post_attachments a WHERE a.post_id IN (SELECT id FROM stack WHERE stack.who = _who))
    FROM stack s JOIN public.get_repost_cards(ARRAY(SELECT id FROM stack)) c ON c.post_id = s.id WHERE s.who = _who
$$;
CREATE FUNCTION pg_temp.none_of(_all text, VARIADIC _words text[]) RETURNS boolean LANGUAGE sql AS $$ SELECT NOT EXISTS (SELECT 1 FROM unnest(_words) w WHERE _all ILIKE '%' || w || '%') $$;
-- The plain reposts Following gives, with whom it names and how many it counts.
CREATE FUNCTION pg_temp.plain() RETURNS text LANGUAGE sql AS $$
  SELECT coalesce(string_agg(repost_target_kind || '=' || (SELECT string_agg(p ->> 'display_name', '+' ORDER BY p ->> 'display_name') FROM jsonb_array_elements(reposters) p) || '/' || reposter_count, ' ' ORDER BY repost_target_kind), 'none')
    FROM public.get_build_feed(now() + interval '1 minute', 50, true) WHERE item_kind = 'repost' AND repost_target_kind <> 'post'
$$;
SELECT pg_temp.as_user(pg_temp.who(2));

\echo 'as it was sent'
SELECT pg_temp.expect('two earlier posts and the work, three times', pg_temp.says() = 'build: ok ok | ok, session: ok ok | ok, step: ok ok | ok');
SELECT pg_temp.expect('the answer holds their words, so looking for them means something', pg_temp.reads() LIKE '%Anas own words%' AND pg_temp.reads() LIKE '%Priya%' AND pg_temp.reads() LIKE '%Put the rules in a table%');
SELECT pg_temp.expect('Following: who reposted each, and how many', pg_temp.plain() = 'build=Tom/1 session=Tom/1 step=Ana+Tom/2');

\echo 'people'
SAVEPOINT people;
SELECT pg_temp.as_user(pg_temp.who(5));
SELECT public.delete_own_post(id) FROM stack WHERE who = 'ana' \g /dev/null
SELECT pg_temp.as_user(pg_temp.who(2));
-- Deleting a post takes its work and what it stood on with it (delete_own_post), so what was further back can't be reached past it.
SELECT pg_temp.expect('a post deleted in the middle keeps its place, and the work stands', pg_temp.says() = 'build: removed | ok, session: removed | ok, step: removed | ok');
SELECT pg_temp.expect('nothing of it is in the answer', pg_temp.none_of(pg_temp.reads(), 'Anas own words', '"Ana"', 'rp02_ana', pg_temp.who(5)::text));
ROLLBACK TO people;
-- The same when Tom has answered each of them, and a deleted one stays as an empty post.
SELECT pg_temp.as_admin();
INSERT INTO public.openbuild_posts (author_id, parent_id, root_id, body) SELECT pg_temp.who(3), id, id, 'Tom answers' FROM stack WHERE who <> 'kit';
SELECT pg_temp.as_user(pg_temp.who(4));
SELECT public.delete_own_post(id) FROM stack WHERE who = 'priya' \g /dev/null
SELECT pg_temp.as_user(pg_temp.who(2));
SELECT pg_temp.expect('the one furthest back gone: the one nearer is as it was', pg_temp.says() = 'build: ok removed | ok, session: ok removed | ok, step: ok removed | ok' AND pg_temp.none_of(pg_temp.reads(), 'Priyas own words', '"Priya"'));
SELECT pg_temp.as_user(pg_temp.who(5));
SELECT public.delete_own_post(id) FROM stack WHERE who = 'ana' \g /dev/null
SELECT pg_temp.as_user(pg_temp.who(2));
SELECT pg_temp.expect('every earlier post gone: the work still stands', pg_temp.says() = 'build: removed | ok, session: removed | ok, step: removed | ok');
SELECT pg_temp.expect('and nothing of either is in the answer', pg_temp.none_of(pg_temp.reads(), 'Anas own words', 'Priyas own words', '"Ana"', '"Priya"'));
SELECT pg_temp.as_admin();
DELETE FROM public.build_nodes WHERE id = pg_temp.step(1);
SELECT pg_temp.as_user(pg_temp.who(2));
SELECT pg_temp.expect('the step removed as well: only Kit''s own words are left', pg_temp.says() LIKE '%step: removed | step' AND pg_temp.none_of(pg_temp.reads(), 'Put the rules in a table'));
ROLLBACK TO people;

SELECT pg_temp.as_admin();
INSERT INTO public.user_blocks (blocker_id, blocked_id) VALUES (pg_temp.who(2), pg_temp.who(5));
SELECT pg_temp.as_user(pg_temp.who(2));
SELECT pg_temp.expect('someone Kit blocked', pg_temp.says() = 'build: blocked ok | ok, session: blocked ok | ok, step: blocked ok | ok');
SELECT pg_temp.expect('no name, no words, no id to open', pg_temp.none_of(pg_temp.reads(), 'Anas own words', '"Ana"', 'rp02_ana', pg_temp.who(5)::text));
SELECT pg_temp.expect('nor in a "reposted" line, by name or in the count', pg_temp.plain() = 'build=Tom/1 session=Tom/1 step=Tom/1');
ROLLBACK TO people;

SELECT pg_temp.as_admin();
INSERT INTO public.user_blocks (blocker_id, blocked_id) VALUES (pg_temp.who(5), pg_temp.who(2)), (pg_temp.who(3), pg_temp.who(2));
SELECT pg_temp.as_user(pg_temp.who(2));
SELECT pg_temp.expect('someone who blocked Kit, which doesn''t say so', pg_temp.says() = 'build: unavailable ok | ok, session: unavailable ok | ok, step: unavailable ok | ok');
SELECT pg_temp.expect('with nothing to go by', pg_temp.none_of(pg_temp.reads(), 'Anas own words', '"Ana"', 'rp02_ana', pg_temp.who(5)::text, 'block'));
SELECT pg_temp.expect('and nobody is left to have reposted the step', pg_temp.plain() = 'none');
ROLLBACK TO people;

SELECT pg_temp.as_admin();
UPDATE public.openbuild_posts SET hidden_by = pg_temp.who(6), hidden_reason = 'Rude' WHERE id = pg_temp.of('step', 'ana');
SELECT pg_temp.as_user(pg_temp.who(2));
SELECT pg_temp.expect('a post a moderator hid', pg_temp.says() LIKE '%step: hidden ok | ok');
SELECT pg_temp.expect('not a word of it, or why', (SELECT pg_temp.none_of(c.earlier::text, 'Anas own words', '"Ana"', 'Rude') FROM public.get_repost_cards(ARRAY[pg_temp.of('step', 'kit')]) c));
SELECT pg_temp.refused_with('and it can''t be reposted', $$SELECT pg_temp.words(90, pg_temp.post_target(pg_temp.of('step', 'ana')), 'x')$$, 'hidden');
SELECT pg_temp.as_user(pg_temp.who(5));
SELECT pg_temp.refused_with('nor by the person who wrote it', $$SELECT public.toggle_repost('post', _post => pg_temp.of('step', 'ana'), _on => true)$$, 'hidden');
ROLLBACK TO people;

\echo 'a block is also between a person and someone''s work'
SELECT pg_temp.as_admin();
INSERT INTO public.user_blocks (blocker_id, blocked_id) VALUES (pg_temp.who(1), pg_temp.who(4));
SELECT pg_temp.as_user(pg_temp.who(4));
SELECT pg_temp.expect('Maya blocked Priya: Priya''s reposts of the work have it no more, for Priya', pg_temp.says('priya') = 'build: - | unavailable, session: - | unavailable, step: - | unavailable');
SELECT pg_temp.expect('neither in the card nor in the post''s own rows', pg_temp.none_of(pg_temp.reads('priya'), 'Put the rules in a table', 'Tax calculator', 'rp02_maya'));
SELECT pg_temp.as_user(pg_temp.who(1));
SELECT pg_temp.expect('nor for Maya, who isn''t shown Priya at all', pg_temp.says('priya') IS NULL AND pg_temp.says('ana') = 'build: blocked | ok, session: blocked | ok, step: blocked | ok');
SELECT pg_temp.as_user(pg_temp.who(2));
SELECT pg_temp.expect('Kit sees both, as before', pg_temp.says() = 'build: ok ok | ok, session: ok ok | ok, step: ok ok | ok');
ROLLBACK TO people;

\echo 'the work went'
SELECT pg_temp.as_admin();
UPDATE public.builds SET status = 'draft' WHERE id = pg_temp.build(1);
SELECT pg_temp.as_user(pg_temp.who(2));
SELECT pg_temp.expect('a build taken back to a draft is gone, and so is everything of it', pg_temp.says() = 'build: ok ok | build, session: ok ok | build, step: ok ok | build' AND pg_temp.plain() = 'none');
SELECT pg_temp.expect('no title, step or copy in the card', (SELECT bool_and(pg_temp.none_of(c.original::text, 'Tax calculator', 'Put the rules in a table', 'Maya')) FROM public.get_repost_cards(ARRAY(SELECT id FROM stack WHERE who = 'kit')) c));
SELECT pg_temp.as_admin();
UPDATE public.builds SET status = 'published' WHERE id = pg_temp.build(1);
SELECT pg_temp.as_user(pg_temp.who(2));
SELECT pg_temp.expect('posted again, it is back, and so are the plain reposts', pg_temp.says() = 'build: ok ok | ok, session: ok ok | ok, step: ok ok | ok' AND pg_temp.plain() = 'build=Tom/1 session=Tom/1 step=Ana+Tom/2');
SELECT pg_temp.as_admin();
UPDATE public.build_nodes SET payload = payload - 'session' WHERE id IN (pg_temp.step(1), pg_temp.step(2));
UPDATE public.builds SET making = '{}' WHERE id = pg_temp.build(1);
SELECT pg_temp.as_user(pg_temp.who(2));
SELECT pg_temp.expect('a session the build has no more', pg_temp.says() = 'build: ok ok | ok, session: ok ok | session, step: ok ok | ok' AND pg_temp.plain() = 'build=Tom/1 step=Ana+Tom/2');
SELECT pg_temp.as_admin();
DELETE FROM public.build_nodes WHERE id = pg_temp.step(1);
SELECT pg_temp.as_user(pg_temp.who(2));
SELECT pg_temp.expect('a step deleted takes its copy with it, and its plain reposts', pg_temp.says() LIKE '%step: ok ok | step' AND pg_temp.plain() = 'build=Tom/1' AND pg_temp.none_of(pg_temp.reads(), 'Put the rules in a table'));
SELECT pg_temp.expect('the words, and who wrote them, stay', pg_temp.reads() LIKE '%Priyas own words%' AND (SELECT body = 'Kits own words' FROM public.openbuild_posts WHERE id = pg_temp.of('step', 'kit')));
SELECT pg_temp.as_admin();
DELETE FROM public.builds WHERE id = pg_temp.build(1);
SELECT pg_temp.as_user(pg_temp.who(2));
SELECT pg_temp.expect('the build deleted: the step says what went first', pg_temp.says() = 'build: ok ok | build, session: ok ok | build, step: ok ok | build' AND pg_temp.plain() = 'none');
ROLLBACK TO people;

\echo 'a step a site admin hid'
SELECT pg_temp.as_user(pg_temp.who(6));
SELECT pg_temp.expect('hidden from one repost, it is hidden in all three', public.hide_work(pg_temp.of('step', 'priya'), 0::smallint, 'A real key') = 3);
SELECT pg_temp.as_user(pg_temp.who(4));
SELECT pg_temp.expect('the card says only that', (SELECT c.original = '{"of": "step", "state": "hidden"}' FROM public.get_repost_cards(ARRAY[pg_temp.of('step', 'priya')]) c));
SELECT pg_temp.as_user(pg_temp.who(2));
SELECT pg_temp.expect('its plain reposts are out of Following', pg_temp.plain() = 'build=Tom/1 session=Tom/1');
SELECT pg_temp.as_anon();
SELECT pg_temp.expect('a reader is given none of the step', pg_temp.none_of(pg_temp.reads('priya') || pg_temp.reads('ana'), 'Put the rules in a table', 'List every figure', 'A real key', pg_temp.step(1)::text));
SELECT pg_temp.as_user(pg_temp.who(6));
SELECT public.unhide_work(pg_temp.of('step', 'priya'), 0::smallint) \g /dev/null
SELECT pg_temp.as_user(pg_temp.who(2));
SELECT pg_temp.expect('shown again, the step and its plain reposts are back', pg_temp.says() LIKE '%step: ok ok | ok' AND pg_temp.reads() LIKE '%Put the rules in a table%' AND pg_temp.plain() = 'build=Tom/1 session=Tom/1 step=Ana+Tom/2');
ROLLBACK TO people;

\echo 'the builder takes it out'
SELECT pg_temp.as_user(pg_temp.who(3));
SELECT pg_temp.refused('not by someone else', $$SELECT public.remove_my_work(pg_temp.of('step', 'priya'), 0::smallint)$$);
SELECT pg_temp.as_user(pg_temp.who(1));
SELECT public.remove_my_work(id, 0::smallint) FROM stack WHERE who = 'priya' \g /dev/null
SELECT pg_temp.as_user(pg_temp.who(2));
SELECT pg_temp.expect('it is out of that post', pg_temp.says('priya') = 'build: - | builder, session: - | builder, step: - | builder' AND pg_temp.none_of(pg_temp.reads('priya'), 'Put the rules in a table', 'Tax calculator', 'rp02_maya'));
SELECT pg_temp.expect('and of no other', pg_temp.says() = 'build: ok ok | ok, session: ok ok | ok, step: ok ok | ok');
SELECT pg_temp.as_admin();
SELECT pg_temp.refused('it can''t be put back in that post', $$INSERT INTO public.post_attachments (post_id, position, kind, role, build_id) VALUES (pg_temp.of('build', 'priya'), 3, 'build', 'original', pg_temp.build(1))$$);
ROLLBACK TO people;

\echo 'a thread whose second post carried work that has gone'
SELECT pg_temp.as_admin();
DELETE FROM public.build_nodes WHERE id = pg_temp.step(8);
SELECT pg_temp.as_user(pg_temp.who(2));
SELECT pg_temp.expect('its three posts stand, and only the second says what went', (SELECT string_agg(p.body || ':' || coalesce(a.removed, a.kind, '-'), ', ' ORDER BY coalesce(p.thread_position, 1))
  FROM public.openbuild_posts p LEFT JOIN public.post_attachments a ON a.post_id = p.id JOIN thread t ON t.id = p.root_id) = 'First of three:build, Second of three:step, Third of three:-');

ROLLBACK;
\echo 'RP-09 states: done'
