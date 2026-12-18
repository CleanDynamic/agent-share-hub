-- CM-01: nothing ranks. Retires dislikes, ratings and the reward columns.
--
-- WRITTEN, NOT APPLIED. Miles chooses when to apply it. The app reads none of what it drops, so it works whether this file is applied
-- or not (CM-01's code no longer selects spaces.reactions, post_reactions, reward_gbp, closes_at or rewards_allowed, and no longer
-- writes them).
--
-- It removes no column and no table, so it applies where the project refuses changes that remove them. It:
--   * stops everything from naming openbuild_posts.reward_gbp and closes_at, and spaces.rewards_allowed (steps 1 to 4);
--   * drops post_spaces_allow_rewards(uuid);
--   * takes away every reader's and writer's access to post_reactions (dislikes and ratings), so none can be added or read.
-- The columns and the table stay, unread. 20261222120000_cm11_drop_retired.sql removes them, with check_post_reaction(), once the
-- project allows changes that remove columns and tables. Until then nothing reads or writes them.
-- It does NOT drop spaces.reactions: its check constraint is harmless and the column is read by nothing. A later clean-up can.
--
-- It recreates, without the columns, everything that names them:
--   1. create_post(jsonb)                              (the text CS-14 also writes; skipped where it no longer names reward_gbp)
--   2. posts_guard_update()                            (the author-only edit check, patched from its live text)
--   3. the update policy on openbuild_posts and the insert policy on post_spaces
--   4. get_build_feed: its topic row names pr.reward_gbp. Patched to answer NULL as post_reward_gbp, as CS-14 does. Where CS-14b
--      (20261208120000_cs14b_readers.sql) is applied first, the column is already gone from the function and this step does nothing.
--
-- NOTE FOR CS-14: 20261207120100_cs14_drop_data.sql drops the same two post columns but (a) names `openbuild_spaces`, which does not
-- exist (the table is `spaces`), and (b) does not first recreate the two policies in step 3, which depend on the columns, so
-- ALTER TABLE ... DROP COLUMN would refuse. Apply this file before CS-14, or fix CS-14. Every drop below is IF EXISTS, so applying
-- CS-14's version of the same drops afterwards is harmless.
--
-- No CASCADE: if something not named here still depends on a column or table, the statement fails and the whole file rolls back.

-- 1. create_post, only where the live one still names reward_gbp. CM-03 (20261210120000_cm03_kind_title.sql) writes create_post
-- without the rewards and with kind and title; where CM-03 is applied first, replacing it here would lose kind and title, so the live
-- function is left as it is.
DO $cm01_create$
BEGIN
  IF to_regprocedure('public.create_post(jsonb)') IS NOT NULL
     AND position('reward_gbp' in pg_get_functiondef('public.create_post(jsonb)'::regprocedure)) = 0 THEN
    RAISE NOTICE 'CM-01: create_post no longer names reward_gbp; left as it is';
    RETURN;
  END IF;
  EXECUTE $cm01_def$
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
$cm01_def$;
END;
$cm01_create$;

REVOKE ALL ON FUNCTION public.create_post(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_post(jsonb) TO authenticated, service_role;

-- 2 and 4. posts_guard_update and get_build_feed: patched from their live definitions. Exact text, counted; if the live text is not
-- what this file expects, nothing is changed and the file stops with a message.
DO $patch$
DECLARE
  _fn   regprocedure;
  _def  text;
  _old  text;
  _new  text;
  _n    int;
BEGIN
  _fn := to_regprocedure('public.posts_guard_update()');
  IF _fn IS NULL THEN
    RAISE EXCEPTION 'CM-01: public.posts_guard_update() was not found; nothing was changed';
  END IF;
  _def := pg_get_functiondef(_fn);
  _old := $o$  IF (NEW.body, NEW.tags, NEW.about_build_id, NEW.about_node_id, NEW.reward_gbp, NEW.still_open, NEW.closes_at)
     IS DISTINCT FROM (OLD.body, OLD.tags, OLD.about_build_id, OLD.about_node_id, OLD.reward_gbp, OLD.still_open, OLD.closes_at) THEN$o$;
  _new := $n$  IF (NEW.body, NEW.tags, NEW.about_build_id, NEW.about_node_id, NEW.still_open)
     IS DISTINCT FROM (OLD.body, OLD.tags, OLD.about_build_id, OLD.about_node_id, OLD.still_open) THEN$n$;
  IF position('NEW.reward_gbp' in _def) > 0 THEN
    _n := (length(_def) - length(replace(_def, _old, ''))) / length(_old);
    IF _n <> 1 THEN
      RAISE EXCEPTION 'CM-01: posts_guard_update no longer has the text patch (found % times, expected 1); nothing was changed', _n;
    END IF;
    EXECUTE replace(_def, _old, _new);
  END IF;

  _fn := to_regprocedure('public.get_build_feed(timestamptz, integer, boolean)');
  IF _fn IS NULL THEN
    RAISE EXCEPTION 'CM-01: public.get_build_feed(timestamptz, integer, boolean) was not found; nothing was changed';
  END IF;
  _def := pg_get_functiondef(_fn);
  _old := $o$pr.reward_gbp  AS post_reward_gbp,$o$;
  _new := $n$NULL::NUMERIC  AS post_reward_gbp,$n$;
  IF position('pr.reward_gbp' in _def) > 0 THEN
    _n := (length(_def) - length(replace(_def, _old, ''))) / length(_old);
    IF _n <> 1 THEN
      RAISE EXCEPTION 'CM-01: get_build_feed no longer has the text patch (found % times, expected 1); nothing was changed', _n;
    END IF;
    EXECUTE replace(_def, _old, _new);
  END IF;
END;
$patch$;

-- 3. The two policies that name the columns, as UX-04 wrote them, without the reward condition.
DROP POLICY IF EXISTS "Authors edit, owners and moderators pin and hide" ON public.openbuild_posts;
CREATE POLICY "Authors edit, owners and moderators pin and hide"
  ON public.openbuild_posts FOR UPDATE
  TO authenticated
  USING (
    author_id = (select auth.uid())
    OR public.viewer_owns_root(root_id)
    OR public.viewer_moderates_post(root_id)
  )
  WITH CHECK (
    author_id = (select auth.uid())
    OR public.viewer_owns_root(root_id)
    OR public.viewer_moderates_post(root_id)
  );

DROP POLICY IF EXISTS "Authors put their root post in a space" ON public.post_spaces;
CREATE POLICY "Authors put their root post in a space"
  ON public.post_spaces FOR INSERT
  TO authenticated
  WITH CHECK (
    public.viewer_can_post_in(space_id)
    AND EXISTS (
      SELECT 1 FROM public.openbuild_posts p
       WHERE p.id = post_spaces.post_id
         AND p.author_id = (select auth.uid())
         AND p.parent_id IS NULL
    )
  );

-- 5. What nothing reads any more.
DROP FUNCTION IF EXISTS public.post_spaces_allow_rewards(uuid);

-- The columns and post_reactions stay until 20261222120000_cm11_drop_retired.sql. No one can read or write post_reactions meanwhile.
DO $cm01_reactions$
BEGIN
  IF to_regclass('public.post_reactions') IS NOT NULL THEN
    REVOKE ALL ON public.post_reactions FROM anon, authenticated;
  END IF;
END;
$cm01_reactions$;
