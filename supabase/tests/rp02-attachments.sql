-- RP-02 Part 3: what a post carries. See rp02-helpers.sql for how to run it and who is who.
\set ON_ERROR_STOP 1
BEGIN;
\ir rp02-helpers.sql

-- A step's copy is the database's
SELECT pg_temp.as_user(pg_temp.who(5));
SELECT pg_temp.refused_with('a step with no copy yet', $$SELECT pg_temp.words(1, pg_temp.step_target(1, 1), 'x')$$, 'no copy yet');
SELECT pg_temp.refused('a browser reads what a step holds', $$SELECT public.step_copy_source(pg_temp.step(1))$$);
SELECT pg_temp.refused('a browser writes a copy', $$SELECT public.keep_step_copy(pg_temp.step(1), 'x', '{"payload": {"prompt": "changed"}}')$$);
SELECT pg_temp.refused('or the table', $$INSERT INTO public.step_copies (node_id, stamp, snapshot) VALUES (pg_temp.step(1), 'x', '{}')$$);
SELECT pg_temp.as_admin();
SELECT pg_temp.expect('a draft''s step has nothing to copy', public.step_copy_source(pg_temp.step(9)) IS NULL);
SELECT pg_temp.copy_step(1);
SELECT pg_temp.as_user(pg_temp.who(5));
CREATE TEMP TABLE r AS SELECT public.create_repost(jsonb_build_object('client_id', gen_random_uuid(), 'target', pg_temp.step_target(1, 1) || '{"snapshot": {"payload": {"prompt": "changed by the browser"}}}', 'snapshot', '{"payload": {"prompt": "changed by the browser"}}'::jsonb,
  'posts', '[{"body": "Ana over the step"}]'::jsonb)) AS id;
SELECT pg_temp.expect('a changed copy from the browser is ignored', (SELECT snapshot ->> 'made_by' = 'copy-step' AND snapshot -> 'payload' ->> 'prompt' = 'List every figure with its tax year.' FROM public.post_attachments a JOIN r ON a.post_id = r.id WHERE role = 'original'));
SELECT pg_temp.refused('an original from a browser', $$INSERT INTO public.post_attachments (post_id, position, kind, build_id, role) SELECT id, 5, 'build', pg_temp.build(4), 'original' FROM r$$);
SELECT pg_temp.refused('an earlier post from a browser', $$INSERT INTO public.post_attachments (post_id, position, kind, ref_post_id, role) SELECT id, 5, 'post', pg_temp.post(1), 'earlier' FROM r$$);
SELECT pg_temp.as_admin();
UPDATE public.build_nodes SET payload = '{"session": "s1", "prompt": "Edited since."}' WHERE id = pg_temp.step(1);
SELECT pg_temp.as_user(pg_temp.who(4));
SELECT pg_temp.refused_with('an old copy is not used for an edited step', $$SELECT pg_temp.words(2, pg_temp.step_target(1, 1), 'x')$$, 'no copy yet');
SELECT pg_temp.expect('and the first repost keeps what was passed on', (SELECT snapshot -> 'payload' ->> 'prompt' = 'List every figure with its tax year.' FROM public.post_attachments a JOIN r ON a.post_id = r.id WHERE role = 'original'));

-- "Others can start posts from this build" is about posts in spaces
SELECT pg_temp.as_admin();
UPDATE public.builds SET allow_as_post_source = false WHERE id = pg_temp.build(1);
SELECT pg_temp.as_user(pg_temp.who(4));
SELECT pg_temp.expect('a repost doesn''t ask it', pg_temp.words(3, pg_temp.build_target(1), 'Priya over the build') IS NOT NULL);
INSERT INTO public.openbuild_posts (id, author_id, root_id, body) VALUES (pg_temp.post(4), pg_temp.who(4), pg_temp.post(4), 'An ordinary post');
SELECT pg_temp.refused_with('an ordinary post does', $$INSERT INTO public.post_attachments (post_id, position, kind, build_id) VALUES (pg_temp.post(4), 0, 'build', pg_temp.build(1))$$, 'doesn''t allow it');
SELECT pg_temp.as_admin();
UPDATE public.builds SET allow_as_post_source = true WHERE id = pg_temp.build(1);

-- Your own work
SELECT pg_temp.as_user(pg_temp.who(4));
SELECT pg_temp.refused_with('someone else''s work as your own', $$SELECT public.create_repost(jsonb_build_object('client_id', gen_random_uuid(), 'target', pg_temp.build_target(4),
  'posts', jsonb_build_array(jsonb_build_object('body', 'x', 'attachments', jsonb_build_array(jsonb_build_object('kind', 'build', 'build_id', pg_temp.build(1)))))))$$, 'only your own work');
SELECT pg_temp.refused_with('and on an ordinary post, once it says it is', $$INSERT INTO public.post_attachments (post_id, position, kind, build_id, role) VALUES (pg_temp.post(4), 0, 'build', pg_temp.build(1), 'own')$$, 'only your own work');
SELECT pg_temp.as_user(pg_temp.who(5));
SELECT pg_temp.refused_with('a draft''s step with no copy', $$SELECT public.create_repost(jsonb_build_object('client_id', gen_random_uuid(), 'target', pg_temp.build_target(1),
  'posts', jsonb_build_array(jsonb_build_object('body', 'x', 'attachments', jsonb_build_array(jsonb_build_object('kind', 'step', 'build_id', pg_temp.build(3), 'node_id', pg_temp.step(7)))))))$$, 'needs a copy');
CREATE TEMP TABLE own AS SELECT public.create_repost(jsonb_build_object('client_id', gen_random_uuid(), 'target', pg_temp.build_target(1), 'posts', jsonb_build_array(
  jsonb_build_object('body', 'Mine too', 'attachments', jsonb_build_array(
    jsonb_build_object('kind', 'step', 'build_id', pg_temp.build(3), 'node_id', pg_temp.step(7), 'snapshot', '{"title": "Draft check"}'::jsonb),
    jsonb_build_object('kind', 'step', 'build_id', pg_temp.build(4), 'node_id', pg_temp.step(8), 'snapshot', '{"title": "sent, and not needed"}'::jsonb))),
  jsonb_build_object('attachments', jsonb_build_array(jsonb_build_object('kind', 'build', 'build_id', pg_temp.build(4))))))) AS id;
SELECT pg_temp.expect('a draft''s piece travels as its copy, posted work is live', (SELECT array_agg(coalesce(snapshot ->> 'title', 'live') ORDER BY position) FROM public.post_attachments a JOIN own ON a.post_id = own.id WHERE role = 'own') = ARRAY['Draft check', 'live']);

GRANT SELECT ON r, own TO anon;

-- Links between pieces
INSERT INTO public.openbuild_posts (id, author_id, parent_id, root_id, body) VALUES (pg_temp.post(3), pg_temp.who(5), pg_temp.post(1), pg_temp.post(1), 'Ana answers with a build');
INSERT INTO public.post_attachments (post_id, position, kind, build_id) VALUES (pg_temp.post(3), 0, 'build', pg_temp.build(4));
SELECT pg_temp.expect('a build in a reply is an answer, and in a later post it isn''t', (SELECT array_agg(kind ORDER BY kind) FROM public.piece_relations WHERE from_build_id = pg_temp.build(4)) = ARRAY['answers', 'discussed_in', 'discussed_in']);

-- Used in: passing a step on isn't using it
INSERT INTO public.saved_items (user_id, kind, ref, build_id) VALUES (pg_temp.who(5), 'step', pg_temp.step(1)::text, pg_temp.build(1)), (pg_temp.who(5), 'step', pg_temp.step(8)::text, pg_temp.build(4));
CREATE FUNCTION pg_temp.topics(n integer) RETURNS integer LANGUAGE sql AS $$
  SELECT coalesce(sum(u.topics), 0)::integer FROM public.saved_items_used_in() u JOIN public.saved_items s ON s.id = u.saved_item_id WHERE s.ref = pg_temp.step(n)::text
$$;
SELECT pg_temp.expect('a repost with words leaves the count alone', EXISTS (SELECT 1 FROM public.post_attachments a JOIN r ON a.post_id = r.id WHERE a.role = 'original' AND a.node_id = pg_temp.step(1)) AND pg_temp.topics(1) = 0);
SELECT pg_temp.expect('a step attached as your own work, in a repost, is one', pg_temp.topics(8) = 1);
INSERT INTO public.post_attachments (post_id, position, kind, build_id, node_id) VALUES (pg_temp.post(3), 1, 'step', pg_temp.build(4), pg_temp.step(8));
SELECT pg_temp.expect('and a step attached to a reply adds one', pg_temp.topics(8) = 2);

-- A draft isn't readable through it
SELECT pg_temp.as_anon();
SELECT pg_temp.expect('signed out, the copy is read', EXISTS (SELECT 1 FROM public.post_attachments a JOIN own ON a.post_id = own.id WHERE snapshot ->> 'title' = 'Draft check'));
SELECT pg_temp.expect('and the draft is not', NOT EXISTS (SELECT 1 FROM public.builds WHERE id = pg_temp.build(3)) AND NOT EXISTS (SELECT 1 FROM public.build_nodes WHERE id = pg_temp.step(7)));
SELECT pg_temp.as_user(pg_temp.who(3));
SELECT pg_temp.expect('nor by another person', NOT EXISTS (SELECT 1 FROM public.builds WHERE id = pg_temp.build(3)) AND NOT EXISTS (SELECT 1 FROM public.build_nodes WHERE id = pg_temp.step(7)));
SELECT pg_temp.as_user(pg_temp.who(8));
SELECT pg_temp.expect('someone Maya blocked doesn''t read her step in Ana''s repost', NOT EXISTS (SELECT 1 FROM public.post_attachments a JOIN r ON a.post_id = r.id WHERE role = 'original'));

-- The work goes
SELECT pg_temp.as_admin();
INSERT INTO public.openbuild_posts (id, author_id, root_id, body) VALUES (pg_temp.post(5), pg_temp.who(6), pg_temp.post(5), 'An ordinary post with a step');
INSERT INTO public.post_attachments (post_id, position, kind, build_id, node_id) VALUES (pg_temp.post(5), 0, 'step', pg_temp.build(1), pg_temp.step(1));
SELECT pg_temp.as_user(pg_temp.who(1));
SELECT pg_temp.affects('Maya deletes the step', $$DELETE FROM public.build_nodes WHERE id = pg_temp.step(1)$$, 1);
SELECT pg_temp.as_admin();
SELECT pg_temp.expect('the repost says so, without the copy', (SELECT removed = 'step' AND snapshot IS NULL AND node_id IS NULL AND build_id = pg_temp.build(1) FROM public.post_attachments a JOIN r ON a.post_id = r.id WHERE role = 'original'));
SELECT pg_temp.expect('and so does an ordinary post', (SELECT removed = 'step' AND node_id IS NULL FROM public.post_attachments WHERE post_id = pg_temp.post(5)));
DELETE FROM public.builds WHERE id = pg_temp.build(3);
SELECT pg_temp.expect('a deleted draft leaves its copy, naming nothing', (SELECT build_id IS NULL AND node_id IS NULL AND removed IS NULL AND snapshot ->> 'title' = 'Draft check' FROM public.post_attachments a JOIN own ON a.post_id = own.id WHERE position = 1));
DELETE FROM public.builds WHERE id = pg_temp.build(4);
SELECT pg_temp.expect('a deleted build says so, wherever it was', (SELECT count(*) = 2 AND bool_and(a.build_id IS NULL AND a.snapshot IS NULL) FROM public.post_attachments a JOIN public.openbuild_posts p ON p.id = a.post_id JOIN own ON p.root_id = own.id WHERE a.removed = 'build'));

-- Its builder takes it out of one post
SELECT pg_temp.as_user(pg_temp.who(3));
SELECT pg_temp.refused_with('someone else can''t', $$SELECT public.remove_my_work((SELECT id FROM own), 0::smallint)$$, 'Only its builder');
SELECT pg_temp.as_user(pg_temp.who(5));
SELECT pg_temp.refused_with('nor the post''s own writer', $$SELECT public.remove_my_work((SELECT id FROM own), 0::smallint)$$, 'Only its builder');
SELECT pg_temp.as_user(pg_temp.who(1));
SELECT public.remove_my_work((SELECT id FROM own), 0::smallint) \g /dev/null
SELECT pg_temp.expect('Maya can, and the words stay', (SELECT a.removed = 'builder' AND a.build_id IS NULL AND p.body = 'Mine too' FROM public.post_attachments a JOIN public.openbuild_posts p ON p.id = a.post_id JOIN own ON p.id = own.id WHERE a.role = 'original'));
ROLLBACK;
