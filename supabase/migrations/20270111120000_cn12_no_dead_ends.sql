-- =============================================================================
-- CN-12: no dead ends
-- =============================================================================
-- NOT APPLIED. Written for Miles to apply, after 20270109120000_cn09 (cn_hears,
-- notification_pref_key) and 20261227120000_mc06 (composed_drafts). Safe to run
-- twice.
--
--   1. removed_steps: when a step leaves a posted build, its id and the id of the
--      step nearest to where it was. Two ids: no title, no words. A builder who
--      takes a step out has taken out what it said, so nothing it said is kept.
--      A link to the step can then offer the nearest one.
--   2. step_edited: the person whose suggestion a step holds hears later edits to
--      that step, with the reason "You commented here", at the level they watch
--      the thread. One unread row per step: the next edit moves it up, so an
--      afternoon of edits is one row.
--   3. credit_composed_rebuild: a connected tool that sends a build made from a
--      posted build names it, and the draft is a rebuild of it, credited, while it
--      is still the caller's own draft.
--   4. weekly_watched, off by default: a key set_notification_preference accepts,
--      and claim_weekly_watched(), which the weekly-email function calls. Nothing
--      is sent until that function has a sender (see its header) and
--      WEEKLY_EMAIL_ENABLED is on in the app, which is what draws the switch.
--
-- Until it is applied: a removed step's link offers the builds that still have it
-- but not the nearest step; a suggester hears that their edit was used and nothing
-- after; a connected tool's draft is stored without the credit, and the tool is
-- told so; the weekly email's switch is not drawn.
--
-- EXPLAIN (ANALYZE, BUFFERS) to run once applied, in the SQL editor:
--   EXPLAIN (ANALYZE, BUFFERS) SELECT node_id, nearest_id FROM public.removed_steps WHERE build_id = '<a build>' LIMIT 500;
--   SHOULD SHOW: an Index Scan on removed_steps_pkey.
-- =============================================================================

-- 1. removed_steps ------------------------------------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.removed_steps (
  build_id   uuid        NOT NULL REFERENCES public.builds(id) ON DELETE CASCADE,
  node_id    uuid        NOT NULL,
  -- Not a foreign key: the nearest step may go too, and then its own row says what was nearest to it.
  nearest_id uuid        NULL,
  removed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (build_id, node_id)
);

COMMENT ON TABLE public.removed_steps IS
  'CN-12. A step that left a posted build, and the step nearest to where it was. Ids only: nothing the step said is kept.';

ALTER TABLE public.removed_steps ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.removed_steps FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.removed_steps TO anon, authenticated;
GRANT ALL ON public.removed_steps TO service_role;

-- Whoever can read the build: the subquery is held to the builds policies.
DROP POLICY IF EXISTS "Removed steps are read with their build" ON public.removed_steps;
CREATE POLICY "Removed steps are read with their build" ON public.removed_steps
  FOR SELECT TO anon, authenticated USING (EXISTS (SELECT 1 FROM public.builds b WHERE b.id = removed_steps.build_id));

CREATE OR REPLACE FUNCTION public.cn_keep_removed_step()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _nearest uuid;
BEGIN
  IF OLD.position IS NULL THEN
    RETURN OLD;
  END IF;
  -- A build being deleted takes its steps with it: its row is gone already, so there is nothing to keep.
  PERFORM 1 FROM public.builds b WHERE b.id = OLD.build_id AND b.status IN ('published', 'gallery');
  IF NOT FOUND THEN
    RETURN OLD;
  END IF;
  -- The step before it, else the one after it, at the same level; else the step it was sent with.
  SELECT n.id INTO _nearest
    FROM public.build_nodes n
   WHERE n.build_id = OLD.build_id AND n.id <> OLD.id AND n.position IS NOT NULL
     AND n.parent_id IS NOT DISTINCT FROM OLD.parent_id
   ORDER BY (n.position <= OLD.position) DESC, abs(n.position - OLD.position)
   LIMIT 1;
  INSERT INTO public.removed_steps (build_id, node_id, nearest_id)
  VALUES (OLD.build_id, OLD.id, coalesce(_nearest, OLD.parent_id))
  ON CONFLICT (build_id, node_id) DO UPDATE SET nearest_id = EXCLUDED.nearest_id, removed_at = now();
  RETURN OLD;
END;
$$;

REVOKE ALL ON FUNCTION public.cn_keep_removed_step() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_cn_keep_removed_step ON public.build_nodes;
CREATE TRIGGER trg_cn_keep_removed_step
BEFORE DELETE ON public.build_nodes
FOR EACH ROW EXECUTE FUNCTION public.cn_keep_removed_step();

-- 2. step_edited --------------------------------------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.cn_notify_step_edited()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _comment   public.build_comments%ROWTYPE;
  _creator   uuid;
  _status    text;
  _thread    text;
BEGIN
  -- The step is found again as the comment, not trusted from the payload: a credit names a comment, and the comment its author.
  IF (NEW.payload -> 'credit' ->> 'comment_id') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    RETURN NULL;
  END IF;
  SELECT * INTO _comment FROM public.build_comments c
   WHERE c.id = (NEW.payload -> 'credit' ->> 'comment_id')::uuid AND c.build_id = NEW.build_id
     AND c.used_at IS NOT NULL AND c.deleted_at IS NULL AND NOT c.is_hidden;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;
  SELECT b.creator_id, b.status INTO _creator, _status FROM public.builds b WHERE b.id = NEW.build_id;
  IF _status NOT IN ('published', 'gallery') OR _creator IS NOT DISTINCT FROM _comment.author_id THEN
    RETURN NULL;
  END IF;
  _thread := public.cn_comment_thread(_comment);
  IF _thread IS NOT NULL AND NOT public.cn_hears(_comment.author_id, _thread, 'suggestion', true) THEN
    RETURN NULL;
  END IF;

  -- One unread row per step: the next edit moves it up.
  UPDATE public.notifications n
     SET created_at = now()
   WHERE n.recipient_id = _comment.author_id AND n.notification_type = 'step_edited' AND n.is_read = false
     AND n.build_id = NEW.build_id AND n.metadata ->> 'node_id' = NEW.id::text;
  IF FOUND THEN
    RETURN NULL;
  END IF;
  PERFORM public.rc_notify(
    _comment.author_id, _creator, 'step_edited', NEW.build_id, 'build_comment', _comment.id, 'edited a step after using your suggestion',
    jsonb_build_object('node_id', NEW.id, 'why', 'commented')
  );
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.cn_notify_step_edited() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_cn_notify_step_edited ON public.build_nodes;
CREATE TRIGGER trg_cn_notify_step_edited
AFTER UPDATE OF title, note, payload ON public.build_nodes
FOR EACH ROW
-- The write that takes the suggestion brings its credit with it; only a change after that, to what the step says, is an edit.
WHEN (
  NEW.payload -> 'credit' ->> 'comment_id' IS NOT NULL
  AND OLD.payload -> 'credit' ->> 'comment_id' IS NOT DISTINCT FROM NEW.payload -> 'credit' ->> 'comment_id'
  AND (OLD.title IS DISTINCT FROM NEW.title
    OR OLD.note IS DISTINCT FROM NEW.note
    OR OLD.payload ->> 'text' IS DISTINCT FROM NEW.payload ->> 'text'
    OR OLD.payload ->> 'model' IS DISTINCT FROM NEW.payload ->> 'model'
    OR OLD.payload ->> 'tool' IS DISTINCT FROM NEW.payload ->> 'tool')
)
EXECUTE FUNCTION public.cn_notify_step_edited();

-- notification_pref_key: CN-09's text, one line added: an edit after your suggestion follows the comments switch.
CREATE OR REPLACE FUNCTION public.notification_pref_key(kind text, target_type text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT CASE
    WHEN target_type IN ('node', 'collection') THEN 'saved_changed'
    ELSE CASE kind
      WHEN 'rebuilt'              THEN 'build_rebuilt'
      WHEN 'reproduced'           THEN 'build_reproduced'
      WHEN 'comment'              THEN 'build_comment'
      WHEN 'reply'                THEN 'build_comment'
      WHEN 'suggestion'           THEN 'build_comment'
      WHEN 'suggestion_used'      THEN 'build_comment'
      WHEN 'piece_used'           THEN 'build_comment'
      WHEN 'mentioned'            THEN 'build_comment'
      WHEN 'step_edited'          THEN 'build_comment'
      WHEN 'like'                 THEN 'build_like'
      WHEN 'follow'               THEN 'new_follower'
      WHEN 'published'            THEN 'followed_publishes'
      WHEN 'post_reply'           THEN 'post_reply'
      WHEN 'post_thread'          THEN 'post_reply'
      WHEN 'post_mention'         THEN 'post_mention'
      WHEN 'post_like'            THEN 'post_like'
      WHEN 'post_pinned'          THEN 'post_pinned'
      WHEN 'post_started'         THEN 'post_started'
      WHEN 'reply_helped'         THEN 'post_reply'
      WHEN 'post_suggestion'      THEN 'post_reply'
      WHEN 'post_suggestion_used' THEN 'post_reply'
      WHEN 'post_answered'        THEN 'post_reply'
      ELSE NULL
    END
  END
$$;

REVOKE ALL ON FUNCTION public.notification_pref_key(text, text) FROM PUBLIC, anon, authenticated;

-- 3. credit_composed_rebuild --------------------------------------------------------------------------------------------------

-- BGBLK revoked · BGAUT not signed in · BGNOF no such composed draft of the caller's · BGPUB not a draft · BGARG no such posted build,
-- or the draft is already a rebuild of another one
CREATE OR REPLACE FUNCTION public.credit_composed_rebuild(_draft_id uuid, _slug text)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _uid    uuid := (SELECT auth.uid());
  _draft  public.builds%ROWTYPE;
  _source public.builds%ROWTYPE;
BEGIN
  -- Not refuse_connector(): a connected tool names what its own draft was made from (MC-06's rule for composed drafts).
  IF public.connector_blocked() THEN RAISE EXCEPTION 'This connection was revoked.' USING ERRCODE = 'BGBLK'; END IF;
  IF _uid IS NULL THEN RAISE EXCEPTION 'not signed in' USING ERRCODE = 'BGAUT'; END IF;
  SELECT b.* INTO _draft FROM public.builds b JOIN public.composed_drafts d ON d.build_id = b.id
   WHERE b.id = _draft_id AND b.creator_id = _uid AND d.user_id = _uid FOR UPDATE OF b;
  IF NOT FOUND THEN RAISE EXCEPTION 'no such draft' USING ERRCODE = 'BGNOF'; END IF;
  IF _draft.status <> 'draft' THEN RAISE EXCEPTION 'not a draft' USING ERRCODE = 'BGPUB'; END IF;
  SELECT b.* INTO _source FROM public.builds b WHERE b.slug = _slug AND b.status IN ('published', 'gallery') AND b.id <> _draft_id;
  IF NOT FOUND OR public.is_blocked_between(_uid, _source.creator_id) THEN
    RAISE EXCEPTION 'no such posted build' USING ERRCODE = 'BGARG';
  END IF;
  IF _draft.parent_build_id IS NOT NULL AND _draft.parent_build_id <> _source.id THEN
    RAISE EXCEPTION 'already a rebuild' USING ERRCODE = 'BGARG';
  END IF;
  UPDATE public.builds
     SET parent_build_id = _source.id,
         root_build_id = coalesce(_source.root_build_id, _source.id),
         source_title_at_fork = _source.title
   WHERE id = _draft_id;
  RETURN jsonb_build_object('slug', _source.slug);
END;
$$;

COMMENT ON FUNCTION public.credit_composed_rebuild(uuid, text) IS
  'CN-12. The caller''s own composed draft becomes a rebuild of a posted build, credited. Never publishes, and never changes a posted build.';

REVOKE ALL ON FUNCTION public.credit_composed_rebuild(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.credit_composed_rebuild(uuid, text) TO authenticated, service_role;

-- 4. weekly_watched -----------------------------------------------------------------------------------------------------------

-- set_notification_preference: UX-15's text, one key added. This key is OFF unless it is stored as true (weekly_watched below reads
-- it so); every other key is on unless stored as false.
CREATE OR REPLACE FUNCTION public.set_notification_preference(_key text, _on boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF (select auth.uid()) IS NULL THEN
    RAISE EXCEPTION 'Sign in to change your settings.';
  END IF;
  IF _on IS NULL OR _key IS NULL OR _key NOT IN (
    'new_follower', 'build_rebuilt', 'build_reproduced', 'build_comment', 'build_like', 'followed_publishes',
    'post_reply', 'post_mention', 'post_like', 'post_pinned', 'post_started', 'saved_changed', 'weekly_watched'
  ) THEN
    RAISE EXCEPTION 'That is not a notification setting.';
  END IF;
  UPDATE public.profiles
     SET notification_preferences = coalesce(notification_preferences, '{}'::jsonb) || jsonb_build_object(_key, _on)
   WHERE id = (select auth.uid());
END;
$$;

REVOKE ALL ON FUNCTION public.set_notification_preference(text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_notification_preference(text, boolean) TO authenticated;

CREATE TABLE IF NOT EXISTS public.weekly_emails (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  week    date NOT NULL,
  PRIMARY KEY (user_id, week)
);

COMMENT ON TABLE public.weekly_emails IS 'CN-12. Whose weekly email was claimed, by the week''s Monday, so nobody gets two. Server only.';
ALTER TABLE public.weekly_emails ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.weekly_emails FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.weekly_emails TO service_role;

/** Up to _limit people who asked for the email, whose watched builds changed in the last week, and what changed. Each is claimed once a week. */
CREATE OR REPLACE FUNCTION public.claim_weekly_watched(_limit integer DEFAULT 100)
RETURNS TABLE (email text, builds jsonb)
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _since timestamptz := now() - interval '7 days';
  _week  date := date_trunc('week', now() AT TIME ZONE 'UTC')::date;
BEGIN
  RETURN QUERY
  WITH asked AS (
    SELECT p.id FROM public.profiles p
     WHERE p.notification_preferences -> 'weekly_watched' = 'true'::jsonb
       AND NOT EXISTS (SELECT 1 FROM public.weekly_emails e WHERE e.user_id = p.id AND e.week = _week)
  ),
  watched AS (
    SELECT DISTINCT w.user_id, b.id, b.slug, b.title
      FROM asked a
      JOIN public.watches w ON w.user_id = a.id AND w.level <> 'muted'
      JOIN public.builds b ON '/b2/' || b.slug = split_part(w.address, '#', 1) AND b.status IN ('published', 'gallery')
     WHERE NOT EXISTS (SELECT 1 FROM public.watches m WHERE m.user_id = w.user_id AND m.address = split_part(w.address, '#', 1) AND m.level = 'muted')
       AND NOT public.is_blocked_between(w.user_id, b.creator_id)
  ),
  changed AS (
    SELECT w.user_id, w.slug, w.title,
           (SELECT count(*) FROM public.build_comments c WHERE c.build_id = w.id AND c.created_at >= _since AND NOT c.is_hidden AND c.deleted_at IS NULL AND c.author_id <> w.user_id) AS comments,
           (SELECT count(*) FROM public.builds r WHERE r.parent_build_id = w.id AND r.published_at >= _since AND r.status IN ('published', 'gallery') AND r.creator_id <> w.user_id) AS rebuilds
      FROM watched w
  ),
  each_person AS (
    SELECT c.user_id, jsonb_agg(jsonb_build_object('slug', c.slug, 'title', c.title, 'comments', c.comments, 'rebuilds', c.rebuilds) ORDER BY c.title) AS builds
      FROM changed c WHERE c.comments + c.rebuilds > 0
     GROUP BY c.user_id LIMIT least(greatest(_limit, 1), 500)
  ),
  claimed AS (
    INSERT INTO public.weekly_emails (user_id, week) SELECT e.user_id, _week FROM each_person e
    ON CONFLICT DO NOTHING RETURNING user_id
  )
  SELECT u.email::text, e.builds
    FROM claimed c JOIN each_person e ON e.user_id = c.user_id JOIN auth.users u ON u.id = c.user_id
   WHERE u.email IS NOT NULL AND u.email_confirmed_at IS NOT NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_weekly_watched(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_weekly_watched(integer) TO service_role;

NOTIFY pgrst, 'reload schema';
