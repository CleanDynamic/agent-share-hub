-- RP-02 Part 2: reposts with words, threads, and deleting them. See rp02-helpers.sql for how to run it and who is who.
\set ON_ERROR_STOP 1
BEGIN;
\ir rp02-helpers.sql
SELECT pg_temp.copy_step(1);

-- A browser can't make one by hand
SELECT pg_temp.as_user(pg_temp.who(5));
SELECT pg_temp.refused_with('is_repost from a browser', $$INSERT INTO public.openbuild_posts (author_id, body, is_repost) VALUES (pg_temp.who(5), 'x', true)$$, 'create_repost');
SELECT pg_temp.refused_with('client_id from a browser', $$INSERT INTO public.openbuild_posts (author_id, body, client_id) VALUES (pg_temp.who(5), 'x', gen_random_uuid())$$, 'create_repost');
SELECT pg_temp.refused_with('a later post from a browser', $$INSERT INTO public.openbuild_posts (author_id, parent_id, body, thread_position) VALUES (pg_temp.who(5), pg_temp.post(1), 'x', 2)$$, 'create_repost');
SELECT pg_temp.affects('an ordinary reply is as it was', $$INSERT INTO public.openbuild_posts (author_id, parent_id, root_id, body) VALUES (pg_temp.who(5), pg_temp.post(1), pg_temp.post(1), 'Ana replies')$$, 1);

-- A thread of three, in one call
CREATE TEMP TABLE t AS SELECT pg_temp.words(1, pg_temp.step_target(1, 1), 'First', 'Second', 'Third') AS id;
SELECT pg_temp.expect('a root, with no title, kind or space', (SELECT is_repost AND parent_id IS NULL AND title IS NULL AND kind IS NULL AND NOT EXISTS (SELECT 1 FROM public.post_spaces s WHERE s.post_id = p.id) FROM public.openbuild_posts p JOIN t USING (id)));
SELECT pg_temp.expect('and two later posts', (SELECT array_agg(thread_position || ' ' || body ORDER BY thread_position) FROM public.openbuild_posts p, t WHERE p.parent_id = t.id) = ARRAY['2 Second','3 Third']);
SELECT pg_temp.expect('later posts are not replies', (SELECT reply_count = 0 FROM public.openbuild_posts p JOIN t USING (id)));
SELECT pg_temp.expect('the original is the step', (SELECT kind = 'step' AND node_id = pg_temp.step(1) FROM public.post_attachments a, t WHERE a.post_id = t.id AND a.role = 'original'));
SELECT pg_temp.expect('the same client_id answers the same post', pg_temp.words(1, pg_temp.step_target(1, 1), 'First', 'Second', 'Third') = (SELECT id FROM t));
SELECT pg_temp.expect('and writes nothing', (SELECT count(*) = 3 FROM public.openbuild_posts WHERE author_id = pg_temp.who(5) AND (is_repost OR thread_position IS NOT NULL)));
SELECT pg_temp.refused_with('no words and no work', $$SELECT pg_temp.words(2, pg_temp.build_target(1), '  ')$$, 'words or work');
SELECT pg_temp.refused_with('an empty later post', $$SELECT pg_temp.words(2, pg_temp.build_target(1), 'First', '')$$, 'words or work');
SELECT pg_temp.expect('a first post may be empty when others follow', pg_temp.words(3, pg_temp.build_target(1), '', 'Second') IS NOT NULL);
SELECT pg_temp.refused_with('eleven posts', $$SELECT pg_temp.words(4, pg_temp.build_target(1), '1','2','3','4','5','6','7','8','9','10','11')$$, '10 posts');
SELECT pg_temp.refused_with('no client_id', $$SELECT public.create_repost(jsonb_build_object('target', pg_temp.build_target(1), 'posts', '[{"body": "x"}]'::jsonb))$$, 'client_id');
SELECT pg_temp.refused_with('a draft', $$SELECT pg_temp.words(5, pg_temp.build_target(2), 'x')$$, 'not posted');
SELECT pg_temp.expect('a refusal leaves nothing behind', NOT EXISTS (SELECT 1 FROM public.openbuild_posts WHERE client_id = '55555555-0000-4000-8000-000000000005'));
SELECT pg_temp.refused_with('what a repost is can''t be changed', $$UPDATE public.openbuild_posts SET is_repost = false WHERE id = (SELECT id FROM t)$$, 'cannot be changed');
SELECT pg_temp.as_user(pg_temp.who(8));
SELECT pg_temp.refused_with('the work of someone who blocked you', $$SELECT pg_temp.words(6, pg_temp.build_target(1), 'x')$$, 'can''t be reposted');
SELECT pg_temp.as_anon();
SELECT pg_temp.refused('signed out', $$SELECT pg_temp.words(7, pg_temp.build_target(1), 'x')$$);
SELECT pg_temp.as_admin();
INSERT INTO public.spaces (slug, name, creator_id) VALUES ('rp02-space', 'RP-02 space', pg_temp.who(1));
SELECT pg_temp.refused_with('a repost can''t be put in a space', $$INSERT INTO public.post_spaces (post_id, space_id) SELECT t.id, s.id FROM t, public.spaces s WHERE s.slug = 'rp02-space'$$, 'not in a space');

-- Words over words
SELECT pg_temp.as_user(pg_temp.who(4));
CREATE TEMP TABLE over AS SELECT pg_temp.words(10, pg_temp.post_target((SELECT id FROM t)), 'Priya over Ana') AS id;
SELECT pg_temp.expect('the earlier post is Ana''s', (SELECT ref_post_id = t.id FROM public.post_attachments a, t, over WHERE a.post_id = over.id AND a.role = 'earlier' AND a.position = 0));
SELECT pg_temp.expect('and the original is still the step', (SELECT node_id = pg_temp.step(1) FROM public.post_attachments a, over WHERE a.post_id = over.id AND a.role = 'original' AND a.position = 1));
CREATE TEMP TABLE plain AS SELECT pg_temp.words(11, pg_temp.post_target(pg_temp.post(1)), 'Priya over Lee') AS id;
SELECT pg_temp.expect('an ordinary post is itself the original', (SELECT count(*) = 1 AND bool_and(role = 'original' AND ref_post_id = pg_temp.post(1)) FROM public.post_attachments a, plain WHERE a.post_id = plain.id));

-- One more post, by its writer only
SELECT pg_temp.refused_with('adding to someone else''s thread', $$SELECT public.add_to_thread((SELECT id FROM t), '{"body": "x"}')$$, 'your own');
SELECT pg_temp.as_user(pg_temp.who(5));
SELECT pg_temp.expect('one more', public.add_to_thread((SELECT id FROM t), '{"body": "Fourth", "client_id": "66666666-0000-4000-8000-000000000001"}') = public.add_to_thread((SELECT id FROM t), '{"body": "Fourth", "client_id": "66666666-0000-4000-8000-000000000001"}'));
SELECT pg_temp.expect('is the fourth, once', (SELECT array_agg(thread_position ORDER BY thread_position) FROM public.openbuild_posts p, t WHERE p.parent_id = t.id) = ARRAY[2,3,4]::smallint[]);
SELECT pg_temp.refused_with('adding to an ordinary post', $$SELECT public.add_to_thread(pg_temp.post(1), '{"body": "x"}')$$, 'your own');
SELECT public.add_to_thread((SELECT id FROM t), jsonb_build_object('body', 'n' || n)) FROM generate_series(5, 10) n \g /dev/null
SELECT pg_temp.refused_with('an eleventh', $$SELECT public.add_to_thread((SELECT id FROM t), '{"body": "x"}')$$, '10 posts');

-- Replies, and who is told
SELECT pg_temp.as_user(pg_temp.who(3));
INSERT INTO public.openbuild_posts (author_id, parent_id, root_id, body) SELECT pg_temp.who(3), p.id, p.root_id, 'Tom replies to the third' FROM public.openbuild_posts p, t WHERE p.parent_id = t.id AND p.thread_position = 3;
SELECT pg_temp.expect('a reply to a later post counts on the first', (SELECT reply_count = 1 FROM public.openbuild_posts p JOIN t USING (id)));
SELECT pg_temp.as_admin();
SELECT pg_temp.expect('Ana is told once, and not about her own thread', (SELECT count(*) FROM public.notifications WHERE recipient_id = pg_temp.who(5) AND actor_id = pg_temp.who(3)) = 1 AND NOT EXISTS (SELECT 1 FROM public.notifications WHERE recipient_id = pg_temp.who(5) AND actor_id = pg_temp.who(5)));
SELECT pg_temp.expect('Maya is told her step was reposted', EXISTS (SELECT 1 FROM public.notifications WHERE recipient_id = pg_temp.who(1) AND actor_id = pg_temp.who(5) AND body LIKE 'reposted your step%'));

-- Deleting a later post
SELECT pg_temp.as_user(pg_temp.who(4));
SELECT pg_temp.refused_with('someone else''s', $$SELECT public.delete_own_post((SELECT p.id FROM public.openbuild_posts p, t WHERE p.parent_id = t.id AND p.thread_position = 2))$$, 'only your own');
SELECT pg_temp.as_user(pg_temp.who(6));
SELECT pg_temp.refused_with('an ordinary post of your own', $$SELECT public.delete_own_post(pg_temp.post(1))$$, 'Only a repost');
SELECT pg_temp.as_user(pg_temp.who(5));
SELECT pg_temp.expect('with no replies the row goes', public.delete_own_post((SELECT p.id FROM public.openbuild_posts p, t WHERE p.parent_id = t.id AND p.thread_position = 2)) = 'deleted');
SELECT pg_temp.expect('and the numbers close up', (SELECT array_agg(thread_position || ' ' || body ORDER BY thread_position) FROM public.openbuild_posts p, t WHERE p.parent_id = t.id AND p.thread_position < 5) = ARRAY['2 Third','3 Fourth','4 n5']);
SELECT pg_temp.expect('with someone''s reply its place stays', public.delete_own_post((SELECT p.id FROM public.openbuild_posts p, t WHERE p.parent_id = t.id AND p.body = 'Third')) = 'kept');
SELECT pg_temp.expect('without its words', (SELECT body = '' AND deleted_at IS NOT NULL FROM public.openbuild_posts p, t WHERE p.parent_id = t.id AND p.thread_position = 2));
SELECT pg_temp.expect('and the reply stays', EXISTS (SELECT 1 FROM public.openbuild_posts WHERE body = 'Tom replies to the third'));
SELECT pg_temp.expect('deleting it again changes nothing', public.delete_own_post((SELECT p.id FROM public.openbuild_posts p, t WHERE p.parent_id = t.id AND p.thread_position = 2)) = 'kept');
SELECT pg_temp.refused_with('a deleted post can''t be written on', $$UPDATE public.openbuild_posts SET body = 'back' WHERE id = (SELECT p.id FROM public.openbuild_posts p, t WHERE p.parent_id = t.id AND p.thread_position = 2)$$, 'deleted');

-- Deleting the first
SELECT pg_temp.expect('the first, with someone''s reply under a later post, keeps its place', public.delete_own_post((SELECT id FROM t)) = 'kept');
SELECT pg_temp.expect('every post of hers has gone or is empty', NOT EXISTS (SELECT 1 FROM public.openbuild_posts p, t WHERE p.root_id = t.id AND p.author_id = pg_temp.who(5) AND p.body <> ''));
SELECT pg_temp.expect('with nothing attached', NOT EXISTS (SELECT 1 FROM public.post_attachments a, t WHERE a.post_id = t.id));
SELECT pg_temp.expect('Tom''s reply is still there', EXISTS (SELECT 1 FROM public.openbuild_posts WHERE body = 'Tom replies to the third'));
SELECT pg_temp.expect('Priya''s words over it still name its place', (SELECT ref_post_id = t.id FROM public.post_attachments a, t, over WHERE a.post_id = over.id AND a.role = 'earlier'));
SELECT pg_temp.refused_with('nothing is added to a deleted thread', $$SELECT public.add_to_thread((SELECT id FROM t), '{"body": "x"}')$$, 'your own');
SELECT pg_temp.as_user(pg_temp.who(4));
SELECT pg_temp.expect('a first post with no replies goes whole', public.delete_own_post((SELECT id FROM plain)) = 'deleted');
SELECT pg_temp.expect('and what it was about is untouched', EXISTS (SELECT 1 FROM public.openbuild_posts WHERE id = pg_temp.post(1)));

-- A later post isn't pinned on its own
SELECT pg_temp.as_user(pg_temp.who(5));
CREATE TEMP TABLE pinned AS SELECT pg_temp.words(12, pg_temp.build_target(1), 'One', 'Two') AS id;
SELECT pg_temp.refused('pinning a later post as a reply', $$INSERT INTO public.profile_pins (user_id, item_kind, item_id, position) SELECT pg_temp.who(5), 'reply', p.id, 1 FROM public.openbuild_posts p, pinned WHERE p.parent_id = pinned.id$$);
ROLLBACK;
