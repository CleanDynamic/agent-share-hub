-- What the RP-02 checks share. Included with \ir, after BEGIN; every script ends in ROLLBACK, so nothing here is left behind.
--
-- Run on a local copy with the five RP-02 files applied, never on the live database:
--   psql -d <local copy> -f supabase/tests/rp02-reposts.sql        (and -posts, -attachments, -hiding, -comment-work, -feed)
--
-- The people, by the last digit of their id:  1 Maya, the builder   2 Kit, the reader   3 Tom   4 Priya   5 Ana   6 Lee   7 Amara
--   8 Rob, whom Maya blocked   9 Sam, whose profile is private
-- Kit follows Tom, Priya, Ana, Lee, Amara and Maya. Maya's posted build has steps 1, 2 and 3 (1 and 2 in session s1); her draft has step 9.
\ir ux04-helpers.sql

CREATE FUNCTION pg_temp.who(n integer) RETURNS uuid LANGUAGE sql AS $$ SELECT ('11111111-0000-4000-8000-00000000000' || n)::uuid $$;
CREATE FUNCTION pg_temp.build(n integer) RETURNS uuid LANGUAGE sql AS $$ SELECT ('22222222-0000-4000-8000-00000000000' || n)::uuid $$;
CREATE FUNCTION pg_temp.step(n integer) RETURNS uuid LANGUAGE sql AS $$ SELECT ('33333333-0000-4000-8000-00000000000' || n)::uuid $$;
CREATE FUNCTION pg_temp.post(n integer) RETURNS uuid LANGUAGE sql AS $$ SELECT ('44444444-0000-4000-8000-00000000000' || n)::uuid $$;
CREATE FUNCTION pg_temp.as_anon() RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', '{"role":"anon"}', true);
  EXECUTE 'SET LOCAL ROLE anon';
END $$;

INSERT INTO auth.users (id, email, invited_at) SELECT pg_temp.who(n), 'rp02-' || n || '@example.test', now() FROM generate_series(1, 9) n ON CONFLICT (id) DO NOTHING;
INSERT INTO public.profiles (id, username, display_name)
  SELECT pg_temp.who(n::int), 'rp02_' || name, initcap(name) FROM unnest(ARRAY['maya','kit','tom','priya','ana','lee','amara','rob','sam']) WITH ORDINALITY AS p(name, n)
  ON CONFLICT (id) DO UPDATE SET username = EXCLUDED.username, display_name = EXCLUDED.display_name;
UPDATE public.profiles SET is_private = true WHERE id = pg_temp.who(9);
INSERT INTO public.follows (follower_id, following_id) SELECT pg_temp.who(2), pg_temp.who(n) FROM unnest(ARRAY[1,3,4,5,6,7]) n;
INSERT INTO public.user_blocks (blocker_id, blocked_id) VALUES (pg_temp.who(1), pg_temp.who(8));

INSERT INTO public.builds (id, creator_id, title, slug, status, published_at, making) VALUES
  (pg_temp.build(1), pg_temp.who(1), 'Tax calculator', 'rp02-tax-calculator', 'published', now() - interval '20 days', '{"sessions_meta": {"s1": {"title": "Engine and checks"}}}'),
  (pg_temp.build(2), pg_temp.who(1), 'Unposted', 'rp02-unposted', 'draft', NULL, '{"sessions_meta": {"d1": {"title": "Private"}}}'),
  (pg_temp.build(3), pg_temp.who(5), 'Benefits checks', 'rp02-benefits-checks', 'draft', NULL, '{}'),
  (pg_temp.build(4), pg_temp.who(5), 'Benefits calculator', 'rp02-benefits', 'published', now() - interval '10 days', '{}');
INSERT INTO public.build_nodes (id, build_id, position, type, title, payload) VALUES
  (pg_temp.step(1), pg_temp.build(1), 1, 'prompt', 'Put the rules in a table', '{"session": "s1", "prompt": "List every figure with its tax year."}'),
  (pg_temp.step(2), pg_temp.build(1), 2, 'prompt', 'Write the engine', '{"session": "s1", "prompt": "Write the engine from the table."}'),
  (pg_temp.step(3), pg_temp.build(1), 3, 'prompt', 'Check it', '{"prompt": "Work forty cases."}'),
  (pg_temp.step(9), pg_temp.build(2), 1, 'prompt', 'Secret step', '{"prompt": "Not posted."}'),
  (pg_temp.step(7), pg_temp.build(3), 1, 'prompt', 'Draft check', '{"prompt": "Ana''s own."}'),
  (pg_temp.step(8), pg_temp.build(4), 1, 'prompt', 'Posted check', '{"prompt": "Ana''s posted."}');
INSERT INTO public.openbuild_posts (id, author_id, root_id, body, created_at) VALUES
  (pg_temp.post(1), pg_temp.who(6), pg_temp.post(1), 'Lee''s ordinary post', now() - interval '9 days');
INSERT INTO public.openbuild_posts (id, author_id, parent_id, root_id, body, created_at) VALUES
  (pg_temp.post(2), pg_temp.who(3), pg_temp.post(1), pg_temp.post(1), 'Tom''s ordinary reply', now() - interval '8 days');

-- What the edge function copy-step does: take what the step holds, make the copy, and leave it with its stamp.
CREATE FUNCTION pg_temp.copy_step(n integer) RETURNS void LANGUAGE sql AS $$
  SELECT public.keep_step_copy(pg_temp.step(n), s ->> 'stamp',
           jsonb_build_object('type', s -> 'nodes' -> 0 ->> 'type', 'title', s -> 'nodes' -> 0 ->> 'title', 'payload', s -> 'nodes' -> 0 -> 'payload', 'made_by', 'copy-step'))
    FROM public.step_copy_source(pg_temp.step(n)) s WHERE s IS NOT NULL
$$;
-- A repost with words, by the person acting now. Ids come from the arguments, so a test can ask for the same one twice.
CREATE FUNCTION pg_temp.words(client integer, target jsonb, VARIADIC bodies text[]) RETURNS uuid LANGUAGE sql AS $$
  SELECT public.create_repost(jsonb_build_object('client_id', '55555555-0000-4000-8000-' || lpad(client::text, 12, '0'), 'target', target,
           'posts', (SELECT jsonb_agg(jsonb_build_object('body', b) ORDER BY o) FROM unnest(bodies) WITH ORDINALITY AS x(b, o))))
$$;
CREATE FUNCTION pg_temp.build_target(n integer) RETURNS jsonb LANGUAGE sql AS $$ SELECT jsonb_build_object('kind', 'build', 'build_id', pg_temp.build(n)) $$;
CREATE FUNCTION pg_temp.step_target(b integer, n integer) RETURNS jsonb LANGUAGE sql AS $$ SELECT jsonb_build_object('kind', 'step', 'build_id', pg_temp.build(b), 'node_id', pg_temp.step(n)) $$;
CREATE FUNCTION pg_temp.post_target(p uuid) RETURNS jsonb LANGUAGE sql AS $$ SELECT jsonb_build_object('kind', 'post', 'post_id', p) $$;
