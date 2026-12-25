-- RP-02 Part 4: the writer's own work on a build's comment. See rp02-helpers.sql for how to run it and who is who.
\set ON_ERROR_STOP 1
BEGIN;
\ir rp02-helpers.sql
CREATE FUNCTION pg_temp.say(words text, pieces jsonb DEFAULT '[]') RETURNS uuid LANGUAGE sql AS $$
  SELECT public.add_build_comment(jsonb_build_object('build_id', pg_temp.build(1), 'body', words, 'pieces', pieces)) $$;
CREATE FUNCTION pg_temp.piece(kind text, b integer, n integer DEFAULT NULL, copy jsonb DEFAULT NULL) RETURNS jsonb LANGUAGE sql AS $$
  SELECT jsonb_build_object('kind', kind, 'build_id', pg_temp.build(b), 'node_id', CASE WHEN n IS NOT NULL THEN pg_temp.step(n) END, 'snapshot', copy) $$;

SELECT pg_temp.as_user(pg_temp.who(5));
CREATE TEMP TABLE c AS SELECT pg_temp.say('Two of mine', jsonb_build_array(pg_temp.piece('step', 3, 7, '{"title": "Draft check"}'), pg_temp.piece('build', 4, NULL, '{"title": "sent, and not needed"}'))) AS id;
GRANT SELECT ON c TO anon;
SELECT pg_temp.expect('two pieces, the draft''s as a copy', (SELECT array_agg(kind || ' ' || coalesce(snapshot ->> 'title', 'live') ORDER BY position) FROM public.build_comment_work w JOIN c ON w.comment_id = c.id) = ARRAY['step Draft check', 'build live']);
SELECT pg_temp.expect('a piece with no words', pg_temp.say('', jsonb_build_array(pg_temp.piece('build', 4))) IS NOT NULL);
SET CONSTRAINTS ALL IMMEDIATE;
SELECT pg_temp.refused_with('neither words nor a piece', $$INSERT INTO public.build_comments (build_id, author_id, body) VALUES (pg_temp.build(1), pg_temp.who(5), '  ')$$, 'words or work');
SELECT pg_temp.say('Only words') \g /dev/null
SELECT pg_temp.refused_with('words taken away with nothing left', $$UPDATE public.build_comments SET body = '' WHERE body = 'Only words'$$, 'words or work');
SELECT pg_temp.affects('words taken away with a piece left', $$UPDATE public.build_comments SET body = '' WHERE body = 'Two of mine'$$, 1);
SET CONSTRAINTS ALL DEFERRED;
SELECT pg_temp.refused_with('4,001 characters', $$SELECT pg_temp.say(repeat('x', 4001))$$, 'body_rule');
SELECT pg_temp.refused_with('someone else''s work', $$SELECT pg_temp.say('x', jsonb_build_array(pg_temp.piece('build', 1)))$$, 'only your own work');
SELECT pg_temp.refused_with('a draft''s piece with no copy', $$SELECT pg_temp.say('x', jsonb_build_array(pg_temp.piece('step', 3, 7)))$$, 'needs a copy');
SELECT pg_temp.refused_with('a step under the wrong build', $$SELECT pg_temp.say('x', jsonb_build_array(pg_temp.piece('step', 4, 7)))$$, 'not in that build');
SELECT pg_temp.expect('and a refusal leaves no comment', NOT EXISTS (SELECT 1 FROM public.build_comments WHERE body = 'x'));
SELECT pg_temp.as_user(pg_temp.who(3));
SELECT pg_temp.refused('a piece on someone else''s comment', $$INSERT INTO public.build_comment_work (comment_id, position, kind, build_id) SELECT id, 5, 'build', pg_temp.build(4) FROM c$$);
SELECT pg_temp.refused('changing one', $$UPDATE public.build_comment_work SET snapshot = '{}'$$);
SELECT pg_temp.as_user(pg_temp.who(8));
SELECT pg_temp.refused('someone Maya blocked', $$SELECT pg_temp.say('x')$$);

-- Who reads it
SELECT pg_temp.as_anon();
SELECT pg_temp.expect('signed out, the pieces are read and the draft is not', (SELECT count(*) = 2 FROM public.build_comment_work w JOIN c ON w.comment_id = c.id) AND NOT EXISTS (SELECT 1 FROM public.builds WHERE id = pg_temp.build(3)));
SELECT pg_temp.as_admin();
UPDATE public.build_comments SET is_hidden = true WHERE id = (SELECT id FROM c);
SELECT pg_temp.as_anon();
SELECT pg_temp.expect('hidden with the comment', NOT EXISTS (SELECT 1 FROM public.build_comment_work w JOIN c ON w.comment_id = c.id));
SELECT pg_temp.as_admin();
UPDATE public.build_comments SET is_hidden = false WHERE id = (SELECT id FROM c);

-- The work goes
DELETE FROM public.builds WHERE id = pg_temp.build(3);
DELETE FROM public.build_nodes WHERE id = pg_temp.step(8);
DELETE FROM public.builds WHERE id = pg_temp.build(4);
SELECT pg_temp.expect('a draft leaves its copy, posted work says it is gone', (SELECT array_agg(coalesce(snapshot ->> 'title', removed) ORDER BY position) FROM public.build_comment_work w JOIN c ON w.comment_id = c.id WHERE build_id IS NULL AND node_id IS NULL) = ARRAY['Draft check', 'build']);

-- Deleting the comment deletes the copy
SELECT pg_temp.as_user(pg_temp.who(3));
INSERT INTO public.build_comments (build_id, author_id, parent_id, body) SELECT pg_temp.build(1), pg_temp.who(3), id, 'Tom replies' FROM c;
SELECT pg_temp.as_user(pg_temp.who(5));
SELECT pg_temp.expect('kept for its reply', public.delete_build_comment((SELECT id FROM c)) = 'kept');
SELECT pg_temp.as_admin();
SELECT pg_temp.expect('with nothing attached', NOT EXISTS (SELECT 1 FROM public.build_comment_work w JOIN c ON w.comment_id = c.id));

-- An account
SELECT pg_temp.as_user(pg_temp.who(5));
SELECT public.toggle_repost('build', pg_temp.build(1)) \g /dev/null
SELECT pg_temp.as_admin();
SELECT public.delete_account_rows(pg_temp.who(5)) \g /dev/null
SELECT pg_temp.expect('deleting an account takes its reposts and pieces', NOT EXISTS (SELECT 1 FROM public.reposts WHERE user_id = pg_temp.who(5)) AND NOT EXISTS (SELECT 1 FROM public.build_comment_work w JOIN public.build_comments b ON b.id = w.comment_id WHERE b.author_id = pg_temp.who(5)));
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK;
