-- CM-09: following a post, and who hears what. WRITTEN, NOT APPLIED.
--
-- Until it is applied the app reads none of it: the landing page's right column, Home's Your threads and the post page's
-- Notifications control are not drawn, and notifications are written as UX-04 and CS-11 write them.
--
--   1. post_follows: one row per person per root post.
--        level         'all' (every reply), 'direct' (replies to me and mentions), 'muted' (nothing)
--        suggestions   Suggestions for my work: on with any level, so it is its own column (the radios read as exclusive)
--        reason        'started', 'replied', 'followed' or 'mentioned': why the row is there, said on Your threads and in Activity
--        last_read_at  where the person stopped reading; Continue reading opens the post there
--      The person reads and changes only their own rows. Nobody else's row is ever read.
--   2. Rows written by the database, with the defaults:
--        starting a post   level 'all',    reason 'started'
--        replying          level 'direct', reason 'replied'   (a row already there is kept as it is)
--        being mentioned   level 'direct', reason 'mentioned' (a row already there is kept as it is)
--      Joining a space, following a person, saving and copying write no row. Existing starters and repliers are backfilled.
--   3. Who hears an event (CM-09 Part 3). Each through rc_notify, so a block, a turned-off kind and the ten-minute repeat still hold;
--      metadata.why says why ("started", "replied", "followed", "mentioned") and Activity says it in words.
--        a reply              the parent's author, the starter and everyone on All replies              post_reply / post_thread
--        a mention            the person mentioned, unless muted, and unless the reply already told them post_mention
--        a suggestion         the builder of the target step, unless they turned suggestions off here   post_suggestion
--        a suggestion used    its author, only when the build it was used in is posted (they may see it) post_suggestion_used
--        answered or undone   the people following the post, unless muted                               post_answered
--        likes, saves, copies nobody: the post like trigger is dropped
--      A muted person hears nothing about the post. The same event never reaches anyone twice: each trigger tells a person once,
--      and a mention of someone the reply already told says nothing more.
--   4. notification_pref_key: the three new kinds follow the post_reply switch (CM-05's text, three lines added).
--   5. openbuild_posts joins the realtime publication, so an open post can say "New replies" without moving.
--
-- Apply after CS-10 (answered_at, used_at), CS-11 (rc_notify with meta) and CM-05 (notification_pref_key's last text).
-- Correct whether or not any of it already exists. Never applied by Claude Code.
--
-- EXPLAIN (ANALYZE, BUFFERS) to run once applied, in the SQL editor:
--   1. Your threads:
--      EXPLAIN (ANALYZE, BUFFERS) SELECT post_id, level, suggestions, reason, last_read_at, created_at FROM public.post_follows
--       WHERE user_id = '<a user>' AND level <> 'muted' ORDER BY created_at DESC LIMIT 50;
--      SHOULD SHOW: an Index Scan on post_follows_user_idx.
--   2. Who follows a post, for a reply:
--      EXPLAIN (ANALYZE, BUFFERS) SELECT user_id FROM public.post_follows WHERE post_id = '<a post>' AND level = 'all';
--      SHOULD SHOW: an Index Scan on post_follows_post_idx.

-- 1. the table -----------------------------------------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.post_follows (
  user_id      uuid        NOT NULL REFERENCES public.profiles(id)        ON DELETE CASCADE,
  post_id      uuid        NOT NULL REFERENCES public.openbuild_posts(id) ON DELETE CASCADE,
  level        text        NOT NULL DEFAULT 'direct',
  suggestions  boolean     NOT NULL DEFAULT true,
  reason       text        NOT NULL DEFAULT 'followed',
  last_read_at timestamptz NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, post_id)
);

ALTER TABLE public.post_follows DROP CONSTRAINT IF EXISTS post_follows_level_check;
ALTER TABLE public.post_follows ADD CONSTRAINT post_follows_level_check CHECK (level IN ('all', 'direct', 'muted'));
ALTER TABLE public.post_follows DROP CONSTRAINT IF EXISTS post_follows_reason_check;
ALTER TABLE public.post_follows ADD CONSTRAINT post_follows_reason_check CHECK (reason IN ('started', 'replied', 'followed', 'mentioned'));

CREATE INDEX IF NOT EXISTS post_follows_user_idx ON public.post_follows (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS post_follows_post_idx ON public.post_follows (post_id, level);

-- Only a root post is followed.
CREATE OR REPLACE FUNCTION public.post_follows_root_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.openbuild_posts p WHERE p.id = NEW.post_id AND p.parent_id IS NOT NULL) THEN
    RAISE EXCEPTION 'post_follows: only a post is followed, never a reply' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_post_follows_root_only ON public.post_follows;
CREATE TRIGGER trg_post_follows_root_only
BEFORE INSERT OR UPDATE OF post_id ON public.post_follows
FOR EACH ROW EXECUTE FUNCTION public.post_follows_root_only();

ALTER TABLE public.post_follows ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.post_follows FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.post_follows TO authenticated;
GRANT ALL ON public.post_follows TO service_role;

DROP POLICY IF EXISTS "Own follows: read" ON public.post_follows;
CREATE POLICY "Own follows: read" ON public.post_follows FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
DROP POLICY IF EXISTS "Own follows: add" ON public.post_follows;
CREATE POLICY "Own follows: add" ON public.post_follows FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
DROP POLICY IF EXISTS "Own follows: change" ON public.post_follows;
CREATE POLICY "Own follows: change" ON public.post_follows FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
DROP POLICY IF EXISTS "Own follows: remove" ON public.post_follows;
CREATE POLICY "Own follows: remove" ON public.post_follows FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

-- 2. rows written on posting, replying and mentioning ------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.post_follow_on_post()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.parent_id IS NULL THEN
    INSERT INTO public.post_follows (user_id, post_id, level, reason) VALUES (NEW.author_id, NEW.id, 'all', 'started')
    ON CONFLICT (user_id, post_id) DO NOTHING;
  ELSE
    INSERT INTO public.post_follows (user_id, post_id, level, reason) VALUES (NEW.author_id, NEW.root_id, 'direct', 'replied')
    ON CONFLICT (user_id, post_id) DO NOTHING;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_post_follow_on_post ON public.openbuild_posts;
CREATE TRIGGER trg_post_follow_on_post
AFTER INSERT ON public.openbuild_posts
FOR EACH ROW EXECUTE FUNCTION public.post_follow_on_post();

CREATE OR REPLACE FUNCTION public.post_follow_on_mention()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _root uuid;
BEGIN
  SELECT p.root_id INTO _root FROM public.openbuild_posts p WHERE p.id = NEW.post_id;
  IF _root IS NOT NULL THEN
    INSERT INTO public.post_follows (user_id, post_id, level, reason) VALUES (NEW.user_id, _root, 'direct', 'mentioned')
    ON CONFLICT (user_id, post_id) DO NOTHING;
  END IF;
  RETURN NULL;
END;
$$;

-- After the mention's notification (triggers on one table fire by name: trg_rc_ before trg_zz_), so the row it writes never changes
-- who heard the mention.
DROP TRIGGER IF EXISTS trg_zz_post_follow_on_mention ON public.post_mentions;
CREATE TRIGGER trg_zz_post_follow_on_mention
AFTER INSERT ON public.post_mentions
FOR EACH ROW EXECUTE FUNCTION public.post_follow_on_mention();

REVOKE ALL ON FUNCTION public.post_follow_on_post() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.post_follow_on_mention() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.post_follows_root_only() FROM PUBLIC, anon, authenticated;

-- Backfill: every starter, then every replier.
INSERT INTO public.post_follows (user_id, post_id, level, reason, created_at)
SELECT p.author_id, p.id, 'all', 'started', p.created_at
  FROM public.openbuild_posts p
 WHERE p.parent_id IS NULL
ON CONFLICT (user_id, post_id) DO NOTHING;

INSERT INTO public.post_follows (user_id, post_id, level, reason, created_at)
SELECT r.author_id, r.root_id, 'direct', 'replied', min(r.created_at)
  FROM public.openbuild_posts r
 WHERE r.parent_id IS NOT NULL
 GROUP BY r.author_id, r.root_id
ON CONFLICT (user_id, post_id) DO NOTHING;

-- 3. who hears what ----------------------------------------------------------------------------------------------------------

/** A person's level on a root post, or NULL when they follow it not. */
CREATE OR REPLACE FUNCTION public.post_follow_level(_user uuid, _root uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT f.level FROM public.post_follows f WHERE f.user_id = _user AND f.post_id = _root
$$;

REVOKE ALL ON FUNCTION public.post_follow_level(uuid, uuid) FROM PUBLIC, anon, authenticated;

-- A reply: its parent's author, the starter and everyone on All replies; once each; a muted person hears nothing.
CREATE OR REPLACE FUNCTION public.rc_notify_post_reply()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _parent_author uuid;
  _root_author   uuid;
  _told          uuid[] := ARRAY[NEW.author_id];
  _follower      record;
BEGIN
  IF NEW.parent_id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT p.author_id INTO _parent_author FROM public.openbuild_posts p WHERE p.id = NEW.parent_id;
  SELECT p.author_id INTO _root_author FROM public.openbuild_posts p WHERE p.id = NEW.root_id;

  IF _parent_author IS NOT NULL AND NOT (_parent_author = ANY (_told)) AND public.post_follow_level(_parent_author, NEW.root_id) IS DISTINCT FROM 'muted' THEN
    PERFORM public.rc_notify(
      _parent_author, NEW.author_id, 'post_reply', NULL, 'post', NEW.id,
      CASE WHEN NEW.parent_id = NEW.root_id THEN 'replied to your topic' ELSE 'replied to your reply' END,
      jsonb_build_object('why', CASE WHEN _parent_author = _root_author THEN 'started' ELSE 'replied' END, 'root_id', NEW.root_id)
    );
    _told := _told || _parent_author;
  END IF;

  IF _root_author IS NOT NULL AND NOT (_root_author = ANY (_told)) AND public.post_follow_level(_root_author, NEW.root_id) IS DISTINCT FROM 'muted' THEN
    PERFORM public.rc_notify(_root_author, NEW.author_id, 'post_thread', NULL, 'post', NEW.id, 'replied in your topic', jsonb_build_object('why', 'started', 'root_id', NEW.root_id));
    _told := _told || _root_author;
  END IF;

  FOR _follower IN
    SELECT f.user_id, f.reason FROM public.post_follows f WHERE f.post_id = NEW.root_id AND f.level = 'all' AND NOT (f.user_id = ANY (_told))
  LOOP
    PERFORM public.rc_notify(_follower.user_id, NEW.author_id, 'post_thread', NULL, 'post', NEW.id, 'replied in a post you follow', jsonb_build_object('why', _follower.reason, 'root_id', NEW.root_id));
    _told := _told || _follower.user_id;
  END LOOP;

  RETURN NULL;
END;
$$;

-- A mention: the person mentioned, unless muted, and unless the reply above already told them.
CREATE OR REPLACE FUNCTION public.rc_notify_post_mention()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _author        uuid;
  _parent        uuid;
  _root          uuid;
  _parent_author uuid;
  _root_author   uuid;
  _level         text;
BEGIN
  SELECT p.author_id, p.parent_id, p.root_id INTO _author, _parent, _root FROM public.openbuild_posts p WHERE p.id = NEW.post_id;
  _level := public.post_follow_level(NEW.user_id, _root);
  IF _level = 'muted' THEN
    RETURN NULL;
  END IF;

  IF _parent IS NOT NULL THEN
    SELECT p.author_id INTO _parent_author FROM public.openbuild_posts p WHERE p.id = _parent;
    SELECT p.author_id INTO _root_author FROM public.openbuild_posts p WHERE p.id = _root;
    -- The reply told its parent's author, its starter and everyone on All replies.
    IF NEW.user_id IN (_parent_author, _root_author) OR _level = 'all' THEN
      RETURN NULL;
    END IF;
  END IF;

  PERFORM public.rc_notify(NEW.user_id, _author, 'post_mention', NULL, 'post', NEW.post_id, 'mentioned you', jsonb_build_object('why', 'mentioned', 'root_id', _root));
  RETURN NULL;
END;
$$;

-- Likes tell nobody (saves and copies never did).
DROP TRIGGER IF EXISTS trg_rc_notify_post_like ON public.post_likes;

-- A suggestion in a reply: the builder of the target step, unless they turned suggestions off on this post.
CREATE OR REPLACE FUNCTION public.rc_notify_post_suggestion()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _author  uuid;
  _root    uuid;
  _builder uuid;
BEGIN
  IF NEW.kind IS DISTINCT FROM 'step' OR NEW.build_id IS NULL OR coalesce(NEW.snapshot ->> 'suggestion', 'false') <> 'true' THEN
    RETURN NULL;
  END IF;
  SELECT p.author_id, p.root_id INTO _author, _root FROM public.openbuild_posts p WHERE p.id = NEW.post_id;
  SELECT b.creator_id INTO _builder FROM public.builds b WHERE b.id = NEW.build_id;
  IF _builder IS NULL OR public.post_follow_level(_builder, _root) = 'muted'
     OR EXISTS (SELECT 1 FROM public.post_follows f WHERE f.user_id = _builder AND f.post_id = _root AND NOT f.suggestions) THEN
    RETURN NULL;
  END IF;
  PERFORM public.rc_notify(_builder, _author, 'post_suggestion', NEW.build_id, 'post', NEW.post_id, 'suggested an edit to your step',
                           jsonb_build_object('why', 'built', 'root_id', _root, 'node_id', NEW.node_id));
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_rc_notify_post_suggestion ON public.post_attachments;
CREATE TRIGGER trg_rc_notify_post_suggestion
AFTER INSERT ON public.post_attachments
FOR EACH ROW EXECUTE FUNCTION public.rc_notify_post_suggestion();

-- A suggestion used: its author, only when the build it was used in is posted, so they may see where.
CREATE OR REPLACE FUNCTION public.rc_notify_post_suggestion_used()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _author uuid;
  _root   uuid;
BEGIN
  IF NEW.used_at IS NULL OR OLD.used_at IS NOT NULL OR NEW.build_id IS NULL THEN
    RETURN NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.builds b WHERE b.id = NEW.build_id AND b.status = 'published') THEN
    RETURN NULL;
  END IF;
  SELECT p.author_id, p.root_id INTO _author, _root FROM public.openbuild_posts p WHERE p.id = NEW.post_id;
  IF public.post_follow_level(_author, _root) = 'muted' THEN
    RETURN NULL;
  END IF;
  PERFORM public.rc_notify(_author, NEW.used_by, 'post_suggestion_used', NEW.build_id, 'post', NEW.post_id, 'used your suggestion',
                           jsonb_build_object('why', 'replied', 'root_id', _root, 'node_id', NEW.node_id));
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_rc_notify_post_suggestion_used ON public.post_attachments;
CREATE TRIGGER trg_rc_notify_post_suggestion_used
AFTER UPDATE OF used_at ON public.post_attachments
FOR EACH ROW EXECUTE FUNCTION public.rc_notify_post_suggestion_used();

-- Answered or undone: the people following the post, unless muted. The starter did it, so is never told.
CREATE OR REPLACE FUNCTION public.rc_notify_post_answered()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _follower record;
BEGIN
  IF NEW.parent_id IS NOT NULL OR (OLD.answered_at IS NULL) = (NEW.answered_at IS NULL) THEN
    RETURN NULL;
  END IF;
  FOR _follower IN
    SELECT f.user_id, f.reason FROM public.post_follows f WHERE f.post_id = NEW.id AND f.level <> 'muted' AND f.user_id <> NEW.author_id
  LOOP
    PERFORM public.rc_notify(_follower.user_id, NEW.author_id, 'post_answered', NULL, 'post', NEW.id,
                             CASE WHEN NEW.answered_at IS NULL THEN 'undid answered on' ELSE 'marked answered' END,
                             jsonb_build_object('why', _follower.reason, 'root_id', NEW.id));
  END LOOP;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_rc_notify_post_answered ON public.openbuild_posts;
CREATE TRIGGER trg_rc_notify_post_answered
AFTER UPDATE OF answered_at ON public.openbuild_posts
FOR EACH ROW EXECUTE FUNCTION public.rc_notify_post_answered();

REVOKE ALL ON FUNCTION public.rc_notify_post_reply() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rc_notify_post_mention() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rc_notify_post_suggestion() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rc_notify_post_suggestion_used() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rc_notify_post_answered() FROM PUBLIC, anon, authenticated;

-- 4. notification_pref_key: CM-05's text, three lines added ---------------------------------------------------------------------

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

-- 5. live replies ------------------------------------------------------------------------------------------------------------

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'openbuild_posts') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.openbuild_posts;
  END IF;
END;
$$;
