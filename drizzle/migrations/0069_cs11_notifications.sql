-- CS-11: notifications. WRITTEN, NOT APPLIED.
--
-- Until it is applied the code reads none of what is added here: Activity shows the kinds it has, Mute is not offered, and a
-- repeated event is a row of its own, as before.
--
--   1. Four kinds beside comment, reply and rebuilt. A kind is a notification_type value (free text, no check); where a row leads
--      is its target_type, and the existing values are enough, so no check is touched.
--        suggestion       a suggestion on your build              build_comment, the comment      (CS-07's work_kind = 'suggestion')
--        suggestion_used  your suggestion was used                build_comment, the comment      (CS-08's used_at / used_by)
--        piece_used       a piece of your build, in someone's     build, the NEW build            (source_ref ->> 'node_id' on a posted node)
--                         draft that was posted
--        post_reply       a reply to your OpenBuilds post         post, the reply                 ALREADY WRITTEN by UX-04 (rc_notify_post_reply);
--                                                                  only its words change, in the app
--      A suggestion no longer also says "commented on your build": it says suggestion. The step it is about is never stored as
--      text; metadata carries the node's id and the page works the number out from the build as it is now.
--   2. build_mutes (user_id, build_id): the reader's own rows, nobody else's. rc_notify says nothing to someone who muted the build.
--   3. Moderation first. A hidden comment never notifies (rc_notify_comment already returns first; the new triggers do the same), and
--      a comment that is hidden later takes its unread notifications with it.
--   4. Grouping. notifications.group_key and group_count: repeated events on one build, of one kind, for one recipient, inside a day
--      become one row. The older row goes and a new one is written with the count, so the realtime INSERT still fires and the row
--      comes back unread at the top. A suggestion or a piece is grouped per step, so "Step 4" is never merged with "Step 7".
--   5. notification_pref_key: suggestion, suggestion_used and piece_used follow the build_comment switch, as comment and reply do.
--
-- rc_notify gains one optional last argument (meta jsonb). Its seven-argument callers are untouched.
--
-- Correct whether or not any of it already exists. Never applied by Claude Code.
--
-- EXPLAIN (ANALYZE, BUFFERS) to run once applied, in the SQL editor:
--   1. The mute check:
--      EXPLAIN (ANALYZE, BUFFERS) SELECT 1 FROM public.build_mutes WHERE user_id = '<a user>' AND build_id = '<a build>';
--      SHOULD SHOW: an Index Only Scan on build_mutes_pkey, one row or none.
--   2. The group look-up:
--      EXPLAIN (ANALYZE, BUFFERS) SELECT id, group_count FROM public.notifications
--       WHERE recipient_id = '<a user>' AND group_key = 'comment:<a build>:' AND created_at > now() - interval '1 day' LIMIT 1;
--      SHOULD SHOW: an Index Scan on idx_notifications_group.

-- 1. columns ------------------------------------------------------------------------------------------------------------------

ALTER TABLE public.notifications
  ADD COLUMN IF NOT EXISTS group_key   text NULL,
  ADD COLUMN IF NOT EXISTS group_count integer NOT NULL DEFAULT 1;

ALTER TABLE public.notifications DROP CONSTRAINT IF EXISTS notifications_group_count_check;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_group_count_check CHECK (group_count >= 1);

CREATE INDEX IF NOT EXISTS idx_notifications_group
  ON public.notifications (recipient_id, group_key, created_at DESC)
  WHERE group_key IS NOT NULL;

-- 2. mutes --------------------------------------------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.build_mutes (
  user_id    uuid        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  build_id   uuid        NOT NULL REFERENCES public.builds(id)   ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, build_id)
);

CREATE INDEX IF NOT EXISTS idx_build_mutes_build ON public.build_mutes (build_id);

ALTER TABLE public.build_mutes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Readers read their own mutes" ON public.build_mutes;
CREATE POLICY "Readers read their own mutes"
  ON public.build_mutes FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()));

DROP POLICY IF EXISTS "Readers add their own mutes" ON public.build_mutes;
CREATE POLICY "Readers add their own mutes"
  ON public.build_mutes FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()));

DROP POLICY IF EXISTS "Readers remove their own mutes" ON public.build_mutes;
CREATE POLICY "Readers remove their own mutes"
  ON public.build_mutes FOR DELETE TO authenticated
  USING (user_id = (select auth.uid()));

REVOKE ALL ON public.build_mutes FROM PUBLIC, anon;
GRANT SELECT, INSERT, DELETE ON public.build_mutes TO authenticated;

-- 3. notification_pref_key: the new kinds follow the build_comment switch -----------------------------------------------------

CREATE OR REPLACE FUNCTION public.notification_pref_key(kind text, target_type text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT CASE
    WHEN target_type IN ('node', 'collection') THEN 'saved_changed'
    ELSE CASE kind
      WHEN 'rebuilt'         THEN 'build_rebuilt'
      WHEN 'reproduced'      THEN 'build_reproduced'
      WHEN 'comment'         THEN 'build_comment'
      WHEN 'reply'           THEN 'build_comment'
      WHEN 'suggestion'      THEN 'build_comment'
      WHEN 'suggestion_used' THEN 'build_comment'
      WHEN 'piece_used'      THEN 'build_comment'
      WHEN 'like'            THEN 'build_like'
      WHEN 'follow'          THEN 'new_follower'
      WHEN 'published'       THEN 'followed_publishes'
      WHEN 'post_reply'      THEN 'post_reply'
      WHEN 'post_thread'     THEN 'post_reply'
      WHEN 'post_mention'    THEN 'post_mention'
      WHEN 'post_like'       THEN 'post_like'
      WHEN 'post_pinned'     THEN 'post_pinned'
      WHEN 'post_started'    THEN 'post_started'
      ELSE NULL
    END
  END
$$;

REVOKE ALL ON FUNCTION public.notification_pref_key(text, text) FROM PUBLIC, anon, authenticated;

-- 4. rc_notify: mute and grouping ---------------------------------------------------------------------------------------------
-- Its body from 20261111120000, plus the mute return and the grouping. The seven-argument version goes: the eight-argument one
-- (meta defaults to null) takes every existing call.

DROP FUNCTION IF EXISTS public.rc_notify(uuid, uuid, text, uuid, text, uuid, text);

CREATE OR REPLACE FUNCTION public.rc_notify(
  recipient   uuid,
  actor       uuid,
  kind        text,
  build       uuid,
  target_type text,
  target      uuid,
  message     text,
  meta        jsonb DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _key       text;
  _group     text;
  _old_id    uuid;
  _old_count integer;
  _metadata  jsonb;
BEGIN
  -- Nobody, or the actor themselves: nothing to say.
  IF rc_notify.recipient IS NULL OR rc_notify.recipient = rc_notify.actor THEN
    RETURN;
  END IF;

  -- UX-15: two people who have blocked each other are not told of each other.
  IF public.is_blocked_between(rc_notify.recipient, rc_notify.actor) THEN
    RETURN;
  END IF;

  -- CS-11: a build the recipient muted says nothing.
  IF rc_notify.build IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.build_mutes m WHERE m.user_id = rc_notify.recipient AND m.build_id = rc_notify.build
  ) THEN
    RETURN;
  END IF;

  -- UX-15: a kind the recipient turned off. A missing key, or a value that is not false, counts as on.
  _key := public.notification_pref_key(rc_notify.kind, rc_notify.target_type);
  IF _key IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.profiles p
     WHERE p.id = rc_notify.recipient
       AND p.notification_preferences -> _key = 'false'::jsonb
  ) THEN
    RETURN;
  END IF;

  -- Said already, in the last ten minutes.
  IF EXISTS (
    SELECT 1
      FROM public.notifications n
     WHERE n.recipient_id = rc_notify.recipient
       AND n.actor_id IS NOT DISTINCT FROM rc_notify.actor
       AND n.notification_type = rc_notify.kind
       AND n.target_id IS NOT DISTINCT FROM rc_notify.target
       AND n.created_at > now() - interval '10 minutes'
  ) THEN
    RETURN;
  END IF;

  _metadata := CASE WHEN rc_notify.build IS NULL THEN NULL ELSE jsonb_build_object('build_id', rc_notify.build) END;
  IF rc_notify.meta IS NOT NULL THEN
    _metadata := coalesce(_metadata, '{}'::jsonb) || rc_notify.meta;
  END IF;

  -- CS-11: repeated events on one build, of one kind, inside a day, are one row. Saved-item rows (node, collection) and rows with
  -- no build are never grouped. A step-bound kind keeps its step in the key.
  _group := NULL;
  IF rc_notify.build IS NOT NULL AND rc_notify.target_type IN ('build', 'build_comment') THEN
    _group := rc_notify.kind || ':' || rc_notify.build::text || ':' || coalesce(rc_notify.meta ->> 'node_id', '');
    SELECT n.id, n.group_count INTO _old_id, _old_count
      FROM public.notifications n
     WHERE n.recipient_id = rc_notify.recipient
       AND n.group_key = _group
       AND n.created_at > now() - interval '1 day'
     ORDER BY n.created_at DESC
     LIMIT 1;
    IF FOUND THEN
      DELETE FROM public.notifications WHERE id = _old_id;
    END IF;
  END IF;

  INSERT INTO public.notifications
    (recipient_id, actor_id, notification_type, build_id, target_type, target_id, body, metadata, group_key, group_count)
  VALUES (
    rc_notify.recipient,
    rc_notify.actor,
    rc_notify.kind,
    rc_notify.build,
    rc_notify.target_type,
    rc_notify.target,
    rc_notify.message,
    _metadata,
    _group,
    coalesce(_old_count, 0) + 1
  );
END;
$$;

REVOKE ALL ON FUNCTION public.rc_notify(uuid, uuid, text, uuid, text, uuid, text, jsonb) FROM PUBLIC, anon, authenticated;

-- 5. comments: suggestion, and Used --------------------------------------------------------------------------------------------
-- rc_notify_comment: its body from 20261001200000. A suggestion tells the builder "suggestion" in place of "comment" (a reply still
-- tells the parent's author). A hidden comment tells nobody.

CREATE OR REPLACE FUNCTION public.rc_notify_comment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _creator       uuid;
  _parent_author uuid;
BEGIN
  IF NEW.is_hidden THEN
    RETURN NULL;
  END IF;

  SELECT b.creator_id INTO _creator FROM public.builds b WHERE b.id = NEW.build_id;
  IF NEW.work_kind = 'suggestion' THEN
    PERFORM public.rc_notify(
      _creator, NEW.author_id, 'suggestion', NEW.build_id, 'build_comment', NEW.id, 'suggested an edit',
      CASE WHEN NEW.node_id IS NULL THEN NULL ELSE jsonb_build_object('node_id', NEW.node_id) END
    );
  ELSE
    PERFORM public.rc_notify(_creator, NEW.author_id, 'comment', NEW.build_id, 'build_comment', NEW.id, 'commented on your build');
  END IF;

  IF NEW.parent_id IS NOT NULL THEN
    SELECT c.author_id INTO _parent_author FROM public.build_comments c WHERE c.id = NEW.parent_id;
    PERFORM public.rc_notify(_parent_author, NEW.author_id, 'reply', NEW.build_id, 'build_comment', NEW.id, 'replied to your comment');
  END IF;

  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.rc_notify_comment() FROM PUBLIC, anon, authenticated;

-- A suggestion marked Used tells its author, once.
CREATE OR REPLACE FUNCTION public.rc_notify_suggestion_used()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.work_kind IS DISTINCT FROM 'suggestion' OR NEW.is_hidden OR NEW.deleted_at IS NOT NULL THEN
    RETURN NULL;
  END IF;
  IF OLD.used_at IS NULL AND NEW.used_at IS NOT NULL THEN
    PERFORM public.rc_notify(
      NEW.author_id, NEW.used_by, 'suggestion_used', NEW.build_id, 'build_comment', NEW.id, 'used your suggestion',
      CASE WHEN NEW.node_id IS NULL THEN NULL ELSE jsonb_build_object('node_id', NEW.node_id) END
    );
  END IF;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.rc_notify_suggestion_used() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_rc_notify_suggestion_used ON public.build_comments;
CREATE TRIGGER trg_rc_notify_suggestion_used
AFTER UPDATE OF used_at ON public.build_comments
FOR EACH ROW EXECUTE FUNCTION public.rc_notify_suggestion_used();

-- 6. moderation: a comment hidden later takes its unread notifications with it --------------------------------------------------

CREATE OR REPLACE FUNCTION public.rc_forget_hidden_comment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.is_hidden AND NOT OLD.is_hidden THEN
    DELETE FROM public.notifications n
     WHERE n.target_type = 'build_comment'
       AND n.target_id = NEW.id
       AND n.is_read = false;
  END IF;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.rc_forget_hidden_comment() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_rc_forget_hidden_comment ON public.build_comments;
CREATE TRIGGER trg_rc_forget_hidden_comment
AFTER UPDATE OF is_hidden ON public.build_comments
FOR EACH ROW EXECUTE FUNCTION public.rc_forget_hidden_comment();

-- 7. a piece of your build, posted in someone else's -----------------------------------------------------------------------------
-- rc_notify_build_visible: its body from 20261001200000, plus piece_used. When a build becomes visible, each of its nodes that
-- carries source_ref ->> 'node_id' (a piece added to a draft) tells the builder of the build that node came from, once per source
-- step, unless that build is the one this rebuilt (they hear "rebuilt" already) or is the poster's own. At most 20 steps are told.
-- The row leads to the new build; the step it names is the SOURCE node, found when the row is shown.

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
    SELECT f.follower_id
      FROM public.follows f
     WHERE f.following_id = NEW.creator_id
     ORDER BY f.created_at
     LIMIT 500
  LOOP
    PERFORM public.rc_notify(_follower, NEW.creator_id, 'published', NEW.id, 'build', NEW.id, 'published a new build');
  END LOOP;

  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.rc_notify_build_visible() FROM PUBLIC, anon, authenticated;
