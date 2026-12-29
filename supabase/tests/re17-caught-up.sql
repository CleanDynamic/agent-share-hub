-- =============================================================================
-- RE-17 — when someone last caught up, and what the people they follow changed
-- =============================================================================
-- Proves, in Postgres, what 20270122120000_re17_caught_up.sql claims:
--
--   1. One time for each person, theirs alone, that only their own press moves, and never back
--   2. A connected tool reads it with Read your Sources and never writes it, by any route
--   3. followed_changes: only people they follow, not a draft, not someone blocked, not after an unfollow; two at one moment both come
--   4. The log: get_feed with Read your Sources, collection with either switch, one line an hour, outside the sixty
--
-- USAGE, on a local database only:
--   supabase/tests/local/replay.sh re17 && psql -X -v ON_ERROR_STOP=1 -d re17 -f supabase/tests/re17-caught-up.sql
-- Everything runs in one transaction and is rolled back.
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
  IF _ok IS NOT TRUE THEN RAISE EXCEPTION 'RE-17 FAILED: %', _label; END IF;
  RAISE NOTICE 'ok  %', _label;
END;
$$;
CREATE FUNCTION pg_temp.raises(_sql text, _code text, _label text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  BEGIN
    EXECUTE _sql;
  EXCEPTION WHEN OTHERS THEN
    IF SQLSTATE = _code THEN RAISE NOTICE 'ok  %', _label; RETURN; END IF;
    RAISE EXCEPTION 'RE-17 FAILED: % (raised % %)', _label, SQLSTATE, SQLERRM;
  END;
  RAISE EXCEPTION 'RE-17 FAILED: % (nothing was raised)', _label;
END;
$$;
GRANT EXECUTE ON FUNCTION pg_temp.become(uuid, text), pg_temp.check(boolean, text), pg_temp.raises(text, text, text) TO anon, authenticated;

INSERT INTO auth.users (id, email, invited_at) SELECT ('17000000-0000-4000-8000-00000000000' || x)::uuid, x || '@re17.example', now() FROM unnest(ARRAY['a','b','c']) x ON CONFLICT DO NOTHING;
INSERT INTO public.profiles (id, username, display_name) SELECT ('17000000-0000-4000-8000-00000000000' || x)::uuid, 're17' || x, x FROM unnest(ARRAY['a','b','c']) x
  ON CONFLICT (id) DO UPDATE SET username = excluded.username;
INSERT INTO public.builds (id, creator_id, title, slug, status) VALUES
  ('17000000-0000-4000-8000-0000000000b1', '17000000-0000-4000-8000-00000000000b', 'Inheritance tax desk calculator', 're17-iht', 'published'),
  ('17000000-0000-4000-8000-0000000000b2', '17000000-0000-4000-8000-00000000000b', 'Not posted', 're17-draft', 'draft'),
  ('17000000-0000-4000-8000-0000000000c1', '17000000-0000-4000-8000-00000000000c', 'Someone else''s', 're17-other', 'published');
INSERT INTO public.build_updates (build_id, note, created_at) VALUES
  ('17000000-0000-4000-8000-0000000000b1', 'Added the 2027/28 bands', '2026-12-01T10:00:00Z'),
  ('17000000-0000-4000-8000-0000000000b1', 'Fixed the taper', '2026-12-01T10:00:00Z'),
  ('17000000-0000-4000-8000-0000000000b2', 'Said on a draft', '2026-12-01T10:00:00Z'),
  ('17000000-0000-4000-8000-0000000000c1', 'Not followed', '2026-12-01T10:00:00Z');
INSERT INTO public.follows (follower_id, following_id) VALUES ('17000000-0000-4000-8000-00000000000a', '17000000-0000-4000-8000-00000000000b');
INSERT INTO public.connector_permissions (user_id, client_id, sources_write, drafts_write, sources_read, proposals_write) VALUES
  ('17000000-0000-4000-8000-00000000000a', 'reader', true, true, true, false),
  ('17000000-0000-4000-8000-00000000000a', 'composer', true, true, false, false),
  ('17000000-0000-4000-8000-00000000000a', 'sender', true, false, false, false);

SET LOCAL ROLE authenticated;
\set a '''17000000-0000-4000-8000-00000000000a'''
\set b '''17000000-0000-4000-8000-00000000000b'''

-- 1. The mark
SELECT pg_temp.become(:a);
SELECT pg_temp.check((SELECT count(*) = 0 FROM public.feed_marks), 'nobody has caught up until they say so');
SELECT pg_temp.check(public.mark_caught_up() = now(), 'pressing it keeps the time');
SELECT pg_temp.raises('UPDATE public.feed_marks SET caught_up_at = ''2020-01-01''', '42501', 'it can''t be written past the button');
SELECT pg_temp.become(:b);
SELECT pg_temp.check((SELECT count(*) = 0 FROM public.feed_marks), 'nobody else can read it');
RESET ROLE;
UPDATE public.feed_marks SET caught_up_at = now() + interval '1 hour';
SET LOCAL ROLE authenticated;
SELECT pg_temp.become(:a);
SELECT pg_temp.check(public.mark_caught_up() = now() + interval '1 hour', 'a late press never moves it back');

-- 2. A connected tool
SELECT pg_temp.become(:a, 'reader');
SELECT pg_temp.check((SELECT count(*) = 1 FROM public.feed_marks), 'a tool with Read your Sources reads it');
SELECT pg_temp.raises('SELECT public.mark_caught_up()', '42501', 'a tool can''t mark it');
SELECT pg_temp.raises('INSERT INTO public.feed_marks (user_id) VALUES (auth.uid())', '42501', 'nor write the row');
SELECT pg_temp.become(:a, 'composer');
SELECT pg_temp.check((SELECT count(*) = 0 FROM public.feed_marks), 'a tool without it reads nothing');

-- 3. What they changed
SELECT pg_temp.become(:a);
SELECT pg_temp.check((SELECT array_agg(note ORDER BY note) = ARRAY['Added the 2027/28 bands', 'Fixed the taper'] FROM public.followed_changes(now())), 'only what someone they follow changed, and both at one moment');
SELECT pg_temp.check((SELECT count(*) = 0 FROM public.followed_changes('2026-12-01T10:00:00Z')), 'earlier than means earlier');
SELECT pg_temp.check((SELECT bool_and(username = 're17b' AND slug = 're17-iht') FROM public.followed_changes(now())), 'with the builder and the build');
SELECT pg_temp.become(:b);
SELECT pg_temp.check((SELECT count(*) = 0 FROM public.followed_changes(now())), 'someone who follows nobody reads nothing, their own included');
RESET ROLE;
SAVEPOINT blocked;
INSERT INTO public.user_blocks (blocker_id, blocked_id) VALUES (:b, :a);
SET LOCAL ROLE authenticated;
SELECT pg_temp.become(:a);
SELECT pg_temp.check((SELECT count(*) = 0 FROM public.followed_changes(now())), 'nothing from someone who blocked them');
RESET ROLE;
ROLLBACK TO SAVEPOINT blocked;
SET LOCAL ROLE authenticated;
SELECT pg_temp.become(:a);
DELETE FROM public.follows WHERE follower_id = :a;
SELECT pg_temp.check((SELECT count(*) = 0 FROM public.followed_changes(now())), 'nothing after they unfollow');

-- 4. The log
SELECT pg_temp.become(:a, 'reader');
SELECT pg_temp.check((public.log_source_read('get_feed') ->> 'reads_this_hour')::int = 1, 'a read of what''s new is logged, and counted');
SELECT pg_temp.become(:a, 'composer');
SELECT pg_temp.raises('SELECT public.log_source_read(''get_feed'')', 'BGSCP', 'what''s new needs Read your Sources');
SELECT pg_temp.check(public.log_source_read('collection') ->> 'id' IS NOT NULL, 'a collection is read with Compose drafts');
SELECT pg_temp.check(public.log_source_read('collection') ->> 'id' = public.log_source_read('collection') ->> 'id', 'and has one line an hour');
SELECT pg_temp.check((public.log_source_read('list_my_work') ->> 'reads_this_hour')::int = 1, 'which is not one of the sixty');
SELECT pg_temp.become(:a, 'sender');
SELECT pg_temp.raises('SELECT public.log_source_read(''collection'')', 'BGSCP', 'with neither switch, no collection');
RESET ROLE;
SELECT pg_temp.check((SELECT count(*) = 1 FROM public.source_reads WHERE kind = 'collection' AND user_id = :a), 'one row was written for four reads');
ROLLBACK;
