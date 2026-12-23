-- =============================================================================
-- CN-09: who hears what, and one read point for all of it
-- =============================================================================
-- NOT APPLIED. Written for Miles to apply, after 20270102120000_cn00 (watches,
-- thread_reads), 20261206120000_cs11 and 20261218120000_cm09. Safe to run twice.
--
--   1. H13. follow_notices: the people whose new builds a follower asked to hear
--      about. Nobody is in it to begin with, so `published` notices stop until a
--      follower presses the bell on a profile. Unfollowing takes the row with it.
--   2. H29. cn_hears: the levels of `watches`, in SQL, the same rule as
--      shouldNotify in src/lib/watch/watches.ts. Muted at the thread or the
--      build says nothing; else the thread's level decides, else the build's;
--      with no watch, only what is said to the reader is told.
--      rc_notify_comment asks it for the builder, for the person answered and for
--      people mentioned, then tells everyone watching the thread or the build,
--      each person once. metadata.why says which ("commented", "watching",
--      "mentioned"), for the row's menu in Activity (H14).
--      rc_notify_suggestion_used asks it too.
--   3. H15. Opening a thread marks its notifications read: a thread_reads row or
--      post_follows.last_read_at that moves takes the thread's unread rows with
--      it, so the bell, Activity and the pages agree.
--   4. H30. build_comments is published for realtime. Its row level security still
--      decides who receives a row.
--
-- Until it is applied: the bell is not drawn, `published` notices go to every
-- follower as now, comments reach the builder and the person answered only, a
-- thread opened leaves its Activity row unread in the bell's count, and new
-- comments show on the next read of the page.
--
-- EXPLAIN (ANALYZE, BUFFERS) to run once applied, in the SQL editor:
--   1. The people watching a comment's thread or build:
--      EXPLAIN (ANALYZE, BUFFERS) SELECT user_id FROM public.watches
--       WHERE address IN ('/b2/<slug>', '/b2/<slug>#node-<id>') AND level <> 'muted';
--      SHOULD SHOW: an Index Scan on idx_watches_address.
-- =============================================================================

-- 1. follow_notices -------------------------------------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.follow_notices (
  follower_id  uuid        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  following_id uuid        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (follower_id, following_id)
);

CREATE INDEX IF NOT EXISTS idx_follow_notices_following ON public.follow_notices (following_id, created_at);

COMMENT ON TABLE public.follow_notices IS
  'CN-09. The people whose new builds a follower asked to be told about (the bell on a profile). Private to the follower. Off for everyone until they press it.';

ALTER TABLE public.follow_notices ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.follow_notices FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.follow_notices TO authenticated;
GRANT ALL ON public.follow_notices TO service_role;

DROP POLICY IF EXISTS "Own new-build notices: read" ON public.follow_notices;
CREATE POLICY "Own new-build notices: read" ON public.follow_notices FOR SELECT TO authenticated USING (follower_id = (select auth.uid()));
DROP POLICY IF EXISTS "Own new-build notices: add" ON public.follow_notices;
CREATE POLICY "Own new-build notices: add" ON public.follow_notices FOR INSERT TO authenticated WITH CHECK (
  follower_id = (select auth.uid())
  AND EXISTS (SELECT 1 FROM public.follows f WHERE f.follower_id = follow_notices.follower_id AND f.following_id = follow_notices.following_id)
);
DROP POLICY IF EXISTS "Own new-build notices: remove" ON public.follow_notices;
CREATE POLICY "Own new-build notices: remove" ON public.follow_notices FOR DELETE TO authenticated USING (follower_id = (select auth.uid()));

CREATE OR REPLACE FUNCTION public.cn_forget_follow_notice()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM public.follow_notices n WHERE n.follower_id = OLD.follower_id AND n.following_id = OLD.following_id;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.cn_forget_follow_notice() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_cn_forget_follow_notice ON public.follows;
CREATE TRIGGER trg_cn_forget_follow_notice
AFTER DELETE ON public.follows
FOR EACH ROW EXECUTE FUNCTION public.cn_forget_follow_notice();

-- rc_notify_build_visible: its body from 20261206120000, with the followers who asked in place of every follower.
CREATE OR REPLACE FUNCTION public.rc_notify_build_visible()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _parent_creator uuid;
  _follower       uuid;
  _source         record;
BEGIN
  IF NEW.status NOT IN ('published', 'gallery') THEN
    RETURN NULL;
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.status IN ('published', 'gallery') THEN
    RETURN NULL;
  END IF;

  IF NEW.parent_build_id IS NOT NULL THEN
    SELECT b.creator_id INTO _parent_creator
      FROM public.builds b
     WHERE b.id = NEW.parent_build_id;
    PERFORM public.rc_notify(_parent_creator, NEW.creator_id, 'rebuilt', NEW.id, 'build', NEW.id, 'rebuilt your build');
  END IF;

  FOR _source IN
    SELECT DISTINCT src.id AS node_id, src.build_id AS source_build, sb.creator_id AS source_creator
      FROM public.build_nodes n
      JOIN public.build_nodes src ON src.id::text = n.source_ref ->> 'node_id'
      JOIN public.builds sb ON sb.id = src.build_id
     WHERE n.build_id = NEW.id
       AND n.source_ref ->> 'node_id' IS NOT NULL
       AND src.build_id <> NEW.id
       AND src.build_id IS DISTINCT FROM NEW.parent_build_id
       AND sb.creator_id IS DISTINCT FROM NEW.creator_id
     LIMIT 20
  LOOP
    PERFORM public.rc_notify(
      _source.source_creator, NEW.creator_id, 'piece_used', NEW.id, 'build', NEW.id, 'used a step of your build',
      jsonb_build_object('node_id', _source.node_id, 'source_build_id', _source.source_build)
    );
  END LOOP;

  FOR _follower IN
    SELECT n.follower_id
      FROM public.follow_notices n
      JOIN public.follows f ON f.follower_id = n.follower_id AND f.following_id = n.following_id
     WHERE n.following_id = NEW.creator_id
       -- The builder it was rebuilt from hears "rebuilt your build" already.
       AND n.follower_id IS DISTINCT FROM _parent_creator
     ORDER BY n.created_at
     LIMIT 500
  LOOP
    PERFORM public.rc_notify(_follower, NEW.creator_id, 'published', NEW.id, 'build', NEW.id, 'posted a new build', '{"why": "asked"}'::jsonb);
  END LOOP;

  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.rc_notify_build_visible() FROM PUBLIC, anon, authenticated;

-- 2. levels ---------------------------------------------------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_watches_address ON public.watches (address, user_id);

/** The thread a comment is in, as cn_watch_on_comment writes it. A reply is in its comment's thread. NULL when the build has no address. */
CREATE OR REPLACE FUNCTION public.cn_comment_thread(_comment public.build_comments)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT '/b2/' || b.slug || CASE
      WHEN c.node_id IS NOT NULL THEN '#node-' || c.node_id::text
      WHEN c.session_key IS NOT NULL THEN '#session-' || c.session_key
      WHEN c.part_key IS NOT NULL THEN '#part-' || c.part_key
      ELSE '#comments' END
    FROM (
      SELECT coalesce(p.node_id, _comment.node_id) AS node_id,
             CASE WHEN p.id IS NULL THEN _comment.session_key ELSE p.session_key END AS session_key,
             CASE WHEN p.id IS NULL THEN _comment.part_key ELSE p.part_key END AS part_key
        FROM (SELECT 1) one
        LEFT JOIN public.build_comments p ON p.id = _comment.parent_id
    ) c
    JOIN public.builds b ON b.id = _comment.build_id
   WHERE b.slug IS NOT NULL
$$;

REVOKE ALL ON FUNCTION public.cn_comment_thread(public.build_comments) FROM PUBLIC, anon, authenticated;

/** Whether an event in `_thread` tells `_user`: shouldNotify, in SQL. `_class` is mention, suggestion or other. */
CREATE OR REPLACE FUNCTION public.cn_hears(_user uuid, _thread text, _class text, _direct boolean)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
      WHEN bool_or(w.level = 'muted') THEN false
      WHEN count(*) = 0 THEN _direct
      ELSE CASE (array_agg(w.level ORDER BY (w.address = _thread) DESC))[1]
        WHEN 'everything' THEN true
        WHEN 'suggestions' THEN _class IN ('mention', 'suggestion')
        WHEN 'mentions' THEN _class = 'mention'
        ELSE false END
    END
    FROM public.watches w
   WHERE w.user_id = _user
     AND w.address IN (_thread, split_part(_thread, '#', 1))
$$;

REVOKE ALL ON FUNCTION public.cn_hears(uuid, text, text, boolean) FROM PUBLIC, anon, authenticated;

-- A comment: the person answered, the builder, the people it mentions, then everyone watching. Each person once, by the first of
-- those that fits. A reply also joins its author to its comment's thread (cn_watch_on_comment reads only the reply's own columns).
CREATE OR REPLACE FUNCTION public.rc_notify_comment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _creator       uuid;
  _parent_author uuid;
  _thread        text;
  _build_path    text;
  _suggestion    boolean := NEW.work_kind = 'suggestion';
  _class         text := CASE WHEN NEW.work_kind = 'suggestion' THEN 'suggestion' ELSE 'other' END;
  _meta          jsonb;
  _told          uuid[] := ARRAY[NEW.author_id];
  _person        record;
BEGIN
  IF NEW.is_hidden THEN
    RETURN NULL;
  END IF;

  SELECT b.creator_id INTO _creator FROM public.builds b WHERE b.id = NEW.build_id;
  _thread := public.cn_comment_thread(NEW);
  _build_path := split_part(_thread, '#', 1);
  _meta := CASE WHEN _suggestion AND NEW.node_id IS NOT NULL THEN jsonb_build_object('node_id', NEW.node_id) ELSE '{}'::jsonb END;
  _suggestion := coalesce(_suggestion, false);

  IF NEW.parent_id IS NOT NULL THEN
    SELECT c.author_id INTO _parent_author FROM public.build_comments c WHERE c.id = NEW.parent_id;
    IF _parent_author IS NOT NULL AND NOT (_parent_author = ANY (_told)) THEN
      IF _thread IS NULL OR public.cn_hears(_parent_author, _thread, _class, true) THEN
        PERFORM public.rc_notify(_parent_author, NEW.author_id, 'reply', NEW.build_id, 'build_comment', NEW.id, 'replied to your comment', _meta || '{"why": "commented"}'::jsonb);
      END IF;
      _told := _told || _parent_author;
    END IF;
  END IF;

  IF _creator IS NOT NULL AND NOT (_creator = ANY (_told)) THEN
    IF _thread IS NULL OR public.cn_hears(_creator, _thread, _class, true) THEN
      PERFORM public.rc_notify(
        _creator, NEW.author_id, CASE WHEN _suggestion THEN 'suggestion' ELSE 'comment' END, NEW.build_id, 'build_comment', NEW.id,
        CASE WHEN _suggestion THEN 'suggested an edit' ELSE 'commented on your build' END, _meta
      );
    END IF;
    _told := _told || _creator;
  END IF;

  IF _thread IS NULL THEN
    RETURN NULL;
  END IF;

  -- @handle in the words. At most 20 people.
  FOR _person IN
    SELECT DISTINCT p.id
      FROM regexp_matches(coalesce(NEW.body, ''), '(?:^|[^A-Za-z0-9_@/])@([A-Za-z0-9_]{2,30})', 'g') AS m(handle)
      JOIN public.profiles p ON lower(p.username) = lower(m.handle[1])
     LIMIT 20
  LOOP
    IF NOT (_person.id = ANY (_told)) THEN
      IF public.cn_hears(_person.id, _thread, 'mention', true) THEN
        PERFORM public.rc_notify(_person.id, NEW.author_id, 'mentioned', NEW.build_id, 'build_comment', NEW.id, 'mentioned you', '{"why": "mentioned"}'::jsonb);
      END IF;
      _told := _told || _person.id;
    END IF;
  END LOOP;

  -- Everyone watching the thread, then the build. "commented" when they wrote in the thread, "watching" when they chose the build.
  FOR _person IN
    SELECT w.user_id, bool_or(w.address = _thread) AS thread
      FROM public.watches w
     WHERE w.address IN (_thread, _build_path) AND w.level <> 'muted' AND NOT (w.user_id = ANY (_told))
     GROUP BY w.user_id
     LIMIT 500
  LOOP
    IF public.cn_hears(_person.user_id, _thread, _class, false) THEN
      PERFORM public.rc_notify(
        _person.user_id, NEW.author_id, CASE WHEN _suggestion THEN 'suggestion' ELSE 'comment' END, NEW.build_id, 'build_comment', NEW.id,
        CASE WHEN _suggestion THEN 'suggested an edit' ELSE 'commented' END,
        _meta || jsonb_build_object('why', CASE WHEN _person.thread THEN 'commented' ELSE 'watching' END)
      );
    END IF;
  END LOOP;

  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.rc_notify_comment() FROM PUBLIC, anon, authenticated;

-- cn_watch_on_comment: a reply watches its comment's thread, not the build's comments.
CREATE OR REPLACE FUNCTION public.cn_watch_on_comment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _thread text;
BEGIN
  IF NEW.is_hidden THEN
    RETURN NULL;
  END IF;
  _thread := public.cn_comment_thread(NEW);
  IF _thread IS NOT NULL THEN
    INSERT INTO public.watches (user_id, address, level) VALUES (NEW.author_id, _thread, 'everything')
    ON CONFLICT (user_id, address) DO NOTHING;
  END IF;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.cn_watch_on_comment() FROM PUBLIC, anon, authenticated;

-- rc_notify_suggestion_used: its body from 20261206120000, and the suggester's level.
CREATE OR REPLACE FUNCTION public.rc_notify_suggestion_used()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _thread text;
BEGIN
  IF NEW.work_kind IS DISTINCT FROM 'suggestion' OR NEW.is_hidden OR NEW.deleted_at IS NOT NULL THEN
    RETURN NULL;
  END IF;
  IF OLD.used_at IS NULL AND NEW.used_at IS NOT NULL THEN
    _thread := public.cn_comment_thread(NEW);
    IF _thread IS NULL OR public.cn_hears(NEW.author_id, _thread, 'suggestion', true) THEN
      PERFORM public.rc_notify(
        NEW.author_id, NEW.used_by, 'suggestion_used', NEW.build_id, 'build_comment', NEW.id, 'used your suggestion',
        CASE WHEN NEW.node_id IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('node_id', NEW.node_id) END || '{"why": "commented"}'::jsonb
      );
    END IF;
  END IF;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.rc_notify_suggestion_used() FROM PUBLIC, anon, authenticated;

-- notification_pref_key: CM-09's text, one line added: a mention in a comment follows the comments switch.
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

-- 3. one read point -------------------------------------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.cn_read_thread_notifications()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.notifications n
     SET is_read = true
    FROM public.build_comments c
   WHERE n.recipient_id = NEW.user_id
     AND n.is_read = false
     AND n.target_type = 'build_comment'
     AND n.target_id = c.id
     AND n.created_at <= NEW.read_at
     AND public.cn_comment_thread(c) = NEW.thread_key;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.cn_read_thread_notifications() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_cn_read_thread_notifications ON public.thread_reads;
CREATE TRIGGER trg_cn_read_thread_notifications
AFTER INSERT OR UPDATE OF read_at ON public.thread_reads
FOR EACH ROW EXECUTE FUNCTION public.cn_read_thread_notifications();

CREATE OR REPLACE FUNCTION public.cn_read_post_notifications()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.last_read_at IS NULL THEN
    RETURN NULL;
  END IF;
  UPDATE public.notifications n
     SET is_read = true
    FROM public.openbuild_posts p
   WHERE n.recipient_id = NEW.user_id
     AND n.is_read = false
     AND n.target_type = 'post'
     AND n.target_id = p.id
     AND n.created_at <= NEW.last_read_at
     AND p.root_id = NEW.post_id;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.cn_read_post_notifications() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_cn_read_post_notifications ON public.post_follows;
CREATE TRIGGER trg_cn_read_post_notifications
AFTER UPDATE OF last_read_at ON public.post_follows
FOR EACH ROW EXECUTE FUNCTION public.cn_read_post_notifications();

-- 4. live comments --------------------------------------------------------------------------------------------------------------

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'build_comments') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.build_comments;
  END IF;
END;
$$;

NOTIFY pgrst, 'reload schema';
