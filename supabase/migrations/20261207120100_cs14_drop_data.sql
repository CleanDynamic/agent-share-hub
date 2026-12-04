-- Optional. Drops data. Apply only after exporting it if wanted.
--
-- CS-14 (2 of 2). WRITTEN, NOT APPLIED. Miles chooses whether to apply it. The app reads none of what it drops, so it works
-- whether this file is applied or not. Apply 20261207120000_cs14_stop_writing.sql first: the functions it drops are the only
-- readers of the tables below.
--
-- It drops:
--   * the XP, badge, streak, challenge and leaderboard tables: xp_events, user_badges, badges, streak_days, daily_challenges,
--     challenge_history, site_challenges, solver_leaderboard_cache;
--   * openbuild_posts.reward_gbp and closes_at, and openbuild_spaces.rewards_allowed.
-- Before it drops the two post columns it recreates, without them, the three functions that name them: create_post,
-- posts_guard_update and (as a one-line text patch of its live definition, the way UX-15 and CS-09b patched it) get_build_feed,
-- which keeps its post_reward_gbp column and answers NULL.
--
-- It does NOT drop, because live SQL still reads them (writing new versions of those functions was beyond this change):
--   * build_reproductions, and builds.reproduction_count, last_confirmed_at, last_confirmed_model: get_build_feed,
--     get_profile_feed, the maker figures, the proof filters and the notifications read them;
--   * bounties and the tables that hang off them, and bounty_reward_gbp: get_build_feed and rc_top_solvers read them;
--   * user_progress, profiles.level and level_visible: get_profile_feed reads them.
-- Each needs its readers rewritten first. The pull request lists them for Miles.
--
-- No CASCADE: if something not named here still depends on a table, the statement fails and the whole file rolls back.

-- 1. The three functions that name the post columns.
CREATE OR REPLACE FUNCTION public.create_post(p jsonb)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  _uid uuid := (select auth.uid());
  _id  uuid;
BEGIN
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'Sign in to start a topic or reply.';
  END IF;

  INSERT INTO public.openbuild_posts (author_id, parent_id, body, about_build_id, about_node_id, still_open, tags)
  VALUES (
    _uid,
    nullif(p ->> 'parent_id', '')::uuid,
    coalesce(p ->> 'body', ''),
    nullif(p ->> 'about_build_id', '')::uuid,
    nullif(p ->> 'about_node_id', '')::uuid,
    coalesce((p ->> 'still_open')::boolean, false),
    ARRAY(SELECT jsonb_array_elements_text(p -> 'tags'))
  )
  RETURNING id INTO _id;

  INSERT INTO public.post_spaces (post_id, space_id)
  SELECT DISTINCT _id, s::uuid FROM jsonb_array_elements_text(coalesce(p -> 'space_ids', '[]'::jsonb)) s;

  INSERT INTO public.post_attachments (post_id, position, kind, build_id, node_id, part_key, session_key, media_path, media_kind, snapshot)
  SELECT _id, (a.ord - 1)::smallint, a.v ->> 'kind',
         nullif(a.v ->> 'build_id', '')::uuid, nullif(a.v ->> 'node_id', '')::uuid,
         nullif(a.v ->> 'part_key', ''), nullif(a.v ->> 'session_key', ''),
         nullif(a.v ->> 'media_path', ''), nullif(a.v ->> 'media_kind', ''),
         nullif(a.v -> 'snapshot', 'null'::jsonb)
    FROM jsonb_array_elements(coalesce(p -> 'attachments', '[]'::jsonb)) WITH ORDINALITY AS a(v, ord);

  INSERT INTO public.post_mentions (post_id, user_id)
  SELECT DISTINCT _id, m::uuid FROM jsonb_array_elements_text(coalesce(p -> 'mention_ids', '[]'::jsonb)) m;

  RETURN _id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_post(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_post(jsonb) TO authenticated, service_role;

-- posts_guard_update and get_build_feed: patched from their live definitions. Exact text, counted; if the live text is not what
-- this file expects, nothing is changed and the file stops with a message.
DO $patch$
DECLARE
  _fn   regprocedure;
  _def  text;
  _old  text;
  _new  text;
  _n    int;
BEGIN
  -- posts_guard_update: the author-only edit check no longer reads reward_gbp or closes_at.
  _fn := to_regprocedure('public.posts_guard_update()');
  IF _fn IS NULL THEN
    RAISE EXCEPTION 'CS-14: public.posts_guard_update() was not found; nothing was changed';
  END IF;
  _def := pg_get_functiondef(_fn);
  _old := $o$  IF (NEW.body, NEW.tags, NEW.about_build_id, NEW.about_node_id, NEW.reward_gbp, NEW.still_open, NEW.closes_at)
     IS DISTINCT FROM (OLD.body, OLD.tags, OLD.about_build_id, OLD.about_node_id, OLD.reward_gbp, OLD.still_open, OLD.closes_at) THEN$o$;
  _new := $n$  IF (NEW.body, NEW.tags, NEW.about_build_id, NEW.about_node_id, NEW.still_open)
     IS DISTINCT FROM (OLD.body, OLD.tags, OLD.about_build_id, OLD.about_node_id, OLD.still_open) THEN$n$;
  IF position('NEW.reward_gbp' in _def) > 0 THEN
    _n := (length(_def) - length(replace(_def, _old, ''))) / length(_old);
    IF _n <> 1 THEN
      RAISE EXCEPTION 'CS-14: posts_guard_update no longer has the text patch (found % times, expected 1); nothing was changed', _n;
    END IF;
    EXECUTE replace(_def, _old, _new);
  END IF;

  -- get_build_feed: the topic row keeps its post_reward_gbp column and answers NULL.
  _fn := to_regprocedure('public.get_build_feed(timestamptz, integer, boolean)');
  IF _fn IS NULL THEN
    RAISE EXCEPTION 'CS-14: public.get_build_feed(timestamptz, integer, boolean) was not found; nothing was changed';
  END IF;
  _def := pg_get_functiondef(_fn);
  _old := $o$pr.reward_gbp  AS post_reward_gbp,$o$;
  _new := $n$NULL::NUMERIC  AS post_reward_gbp,$n$;
  IF position('pr.reward_gbp' in _def) > 0 THEN
    _n := (length(_def) - length(replace(_def, _old, ''))) / length(_old);
    IF _n <> 1 THEN
      RAISE EXCEPTION 'CS-14: get_build_feed no longer has the text patch (found % times, expected 1); nothing was changed', _n;
    END IF;
    EXECUTE replace(_def, _old, _new);
  END IF;
END;
$patch$;

-- 2. The columns.
ALTER TABLE public.openbuild_posts  DROP COLUMN IF EXISTS reward_gbp;
ALTER TABLE public.openbuild_posts  DROP COLUMN IF EXISTS closes_at;
ALTER TABLE public.openbuild_spaces DROP COLUMN IF EXISTS rewards_allowed;

-- 3. The tables, the ones that point at others first.
DROP TABLE IF EXISTS public.user_badges;
DROP TABLE IF EXISTS public.badges;
DROP TABLE IF EXISTS public.xp_events;
DROP TABLE IF EXISTS public.streak_days;
DROP TABLE IF EXISTS public.challenge_history;
DROP TABLE IF EXISTS public.daily_challenges;
DROP TABLE IF EXISTS public.site_challenges;
DROP TABLE IF EXISTS public.solver_leaderboard_cache;
