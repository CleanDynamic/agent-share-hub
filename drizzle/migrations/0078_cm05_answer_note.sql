-- CM-05: Answered says what helped. WRITTEN, NOT APPLIED.
--
-- Until it is applied the app marks a post answered as it does today (the two-argument set_post_answered of CS-10), with no note:
-- the page reads the two new columns by name and, missing, offers no note.
--
--   1. openbuild_posts.answer_note (text) and answer_reply_ids (uuid[]): what the starter said helped, shown above the replies.
--      Both are null on a reply and on a post that is not answered.
--   2. post_answer_history: every mark and every undo, with the note and the replies chosen then. Only the starter reads it; nobody
--      writes it but set_post_answered.
--   3. set_post_answered(_post_id, _answered, _note, _reply_ids): only the starter; never a reply; never a Discuss post; every id must
--      be a reply in the same post. Undoing clears the note on the post and keeps it in the history.
--      The two-argument function of CS-10 stays, with the same rules, and calls this one with no note.
--   4. A reply newly chosen as helpful tells its author once: "said your reply helped" (kind reply_helped, target the reply). Marking
--      and undoing tell nobody else here: the people following a post arrive with CM-09. notification_pref_key maps the kind to the
--      post_reply switch, so turning replies off quiets it too.
--
-- Correct whether or not any of it already exists. Never applied by Claude Code.
--
-- EXPLAIN (ANALYZE, BUFFERS) to run once applied, in the SQL editor:
--   1. The starter's history:
--      EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM public.post_answer_history WHERE post_id = '<a post>' ORDER BY created_at DESC LIMIT 20;
--      SHOULD SHOW: an Index Scan on post_answer_history_post_idx.
--   2. The id check, for a post with many replies:
--      EXPLAIN (ANALYZE, BUFFERS) SELECT 1 FROM public.openbuild_posts r WHERE r.id = '<a reply>' AND r.root_id = '<a post>';
--      SHOULD SHOW: an Index Scan on openbuild_posts_pkey.

-- 1. the columns --------------------------------------------------------------------------------------------------------------

ALTER TABLE public.openbuild_posts
  ADD COLUMN IF NOT EXISTS answer_note      text   NULL,
  ADD COLUMN IF NOT EXISTS answer_reply_ids uuid[] NULL;

ALTER TABLE public.openbuild_posts DROP CONSTRAINT IF EXISTS openbuild_posts_answer_note_ok;
ALTER TABLE public.openbuild_posts ADD CONSTRAINT openbuild_posts_answer_note_ok
  CHECK (
    (answer_note IS NULL OR char_length(answer_note) <= 1000)
    AND (answer_reply_ids IS NULL OR cardinality(answer_reply_ids) <= 50)
    AND ((answer_note IS NULL AND answer_reply_ids IS NULL) OR (parent_id IS NULL AND answered_at IS NOT NULL))
  );

-- The two columns are written by set_post_answered only, which checks the ids: a direct update by a signed-in person (the author can
-- update their own row) is refused. The function says it is writing with a setting local to its transaction. A separate trigger, so
-- posts_guard_update (CS-14, CM-01 and CM-03 patch it) is left as it is.
CREATE OR REPLACE FUNCTION public.posts_guard_answer_note()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF (NEW.answer_note, NEW.answer_reply_ids) IS DISTINCT FROM (OLD.answer_note, OLD.answer_reply_ids)
     AND (select auth.uid()) IS NOT NULL
     AND coalesce(current_setting('openbuilds.answering', true), '') <> 'on' THEN
    RAISE EXCEPTION 'What helped is set by marking the post answered.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_posts_guard_answer_note ON public.openbuild_posts;
CREATE TRIGGER trg_posts_guard_answer_note
BEFORE UPDATE OF answer_note, answer_reply_ids ON public.openbuild_posts
FOR EACH ROW EXECUTE FUNCTION public.posts_guard_answer_note();

-- 2. the history ---------------------------------------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.post_answer_history (
  id         uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id    uuid        NOT NULL REFERENCES public.openbuild_posts(id) ON DELETE CASCADE,
  answered   boolean     NOT NULL,
  note       text        NULL CHECK (note IS NULL OR char_length(note) <= 1000),
  reply_ids  uuid[]      NOT NULL DEFAULT '{}',
  by_id      uuid        NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS post_answer_history_post_idx ON public.post_answer_history (post_id, created_at DESC);

ALTER TABLE public.post_answer_history ENABLE ROW LEVEL SECURITY;

-- The starter reads their post's history. No policy writes: only set_post_answered (SECURITY DEFINER) does.
DROP POLICY IF EXISTS post_answer_history_starter_reads ON public.post_answer_history;
CREATE POLICY post_answer_history_starter_reads ON public.post_answer_history
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.openbuild_posts p WHERE p.id = post_answer_history.post_id AND p.author_id = (select auth.uid())));

REVOKE ALL ON public.post_answer_history FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.post_answer_history FROM authenticated;
GRANT SELECT ON public.post_answer_history TO authenticated;

-- 3a. notification_pref_key: reply_helped follows the post_reply switch (a reply of yours, on a post). CS-11's text with one line
-- added; nothing between CS-11 and this file redefines it.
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
      WHEN 'reply_helped'    THEN 'post_reply'
      ELSE NULL
    END
  END
$$;

REVOKE ALL ON FUNCTION public.notification_pref_key(text, text) FROM PUBLIC, anon, authenticated;

-- 3b. the write ----------------------------------------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.set_post_answered(_post_id uuid, _answered boolean, _note text, _reply_ids uuid[])
RETURNS timestamptz
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _caller uuid := (select auth.uid());
  _row    public.openbuild_posts%ROWTYPE;
  _ids    uuid[] := '{}';
  _before uuid[] := '{}';
  _words  text := nullif(btrim(coalesce(_note, '')), '');
  _reply  uuid;
  _author uuid;
BEGIN
  IF _caller IS NULL THEN
    RAISE EXCEPTION 'set_post_answered: not signed in' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO _row FROM public.openbuild_posts WHERE id = _post_id FOR UPDATE;
  IF NOT FOUND OR _row.author_id IS DISTINCT FROM _caller THEN
    RAISE EXCEPTION 'set_post_answered: only the person who started a post marks it Answered' USING ERRCODE = '42501';
  END IF;
  IF _row.parent_id IS NOT NULL THEN
    RAISE EXCEPTION 'set_post_answered: a reply is not a post' USING ERRCODE = 'check_violation';
  END IF;
  IF _row.kind = 'discuss' THEN
    RAISE EXCEPTION 'set_post_answered: a discussion is never marked answered' USING ERRCODE = 'check_violation';
  END IF;

  PERFORM set_config('openbuilds.answering', 'on', true);

  IF _answered THEN
    -- Each id once, in the order given.
    SELECT coalesce(array_agg(id ORDER BY first_at), '{}') INTO _ids
      FROM (SELECT id, min(ord) AS first_at FROM unnest(coalesce(_reply_ids, '{}')) WITH ORDINALITY AS t(id, ord) GROUP BY id) chosen;
    IF cardinality(_ids) > 50 THEN
      RAISE EXCEPTION 'set_post_answered: choose at most 50 replies' USING ERRCODE = 'check_violation';
    END IF;
    IF EXISTS (
      SELECT 1 FROM unnest(_ids) AS chosen(id)
       WHERE NOT EXISTS (
         SELECT 1 FROM public.openbuild_posts r
          WHERE r.id = chosen.id AND r.root_id = _post_id AND r.parent_id IS NOT NULL AND r.removed_at IS NULL
       )
    ) THEN
      RAISE EXCEPTION 'set_post_answered: every reply chosen must be a reply in this post' USING ERRCODE = 'check_violation';
    END IF;
    IF _words IS NOT NULL AND char_length(_words) > 1000 THEN
      RAISE EXCEPTION 'set_post_answered: the note is at most 1000 characters' USING ERRCODE = 'check_violation';
    END IF;

    _before := coalesce(_row.answer_reply_ids, '{}');
    UPDATE public.openbuild_posts
       SET answered_at = coalesce(_row.answered_at, now()),
           answer_note = _words,
           answer_reply_ids = CASE WHEN cardinality(_ids) = 0 THEN NULL ELSE _ids END
     WHERE id = _post_id
     RETURNING answered_at INTO _row.answered_at;
  ELSE
    _words := NULL;
    UPDATE public.openbuild_posts
       SET answered_at = NULL, answer_note = NULL, answer_reply_ids = NULL
     WHERE id = _post_id
     RETURNING answered_at INTO _row.answered_at;
  END IF;

  -- Every mark and every undo, kept for the starter.
  INSERT INTO public.post_answer_history (post_id, answered, note, reply_ids, by_id)
  VALUES (_post_id, _answered, _words, _ids, _caller);

  -- 4. A reply newly chosen tells its author once, ever: choosing it again after an undo says nothing new.
  FOREACH _reply IN ARRAY _ids LOOP
    CONTINUE WHEN _reply = ANY (_before);
    SELECT r.author_id INTO _author FROM public.openbuild_posts r WHERE r.id = _reply;
    CONTINUE WHEN EXISTS (
      SELECT 1 FROM public.notifications n
       WHERE n.recipient_id = _author AND n.notification_type = 'reply_helped' AND n.target_id = _reply
    );
    PERFORM public.rc_notify(_author, _caller, 'reply_helped', NULL, 'post', _reply, 'said your reply helped');
  END LOOP;

  PERFORM set_config('openbuilds.answering', '', true);
  RETURN _row.answered_at;
END;
$$;

REVOKE ALL ON FUNCTION public.set_post_answered(uuid, boolean, text, uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_post_answered(uuid, boolean, text, uuid[]) TO authenticated;

-- CS-10's two-argument call keeps working, with the same rules and no note.
CREATE OR REPLACE FUNCTION public.set_post_answered(_post_id uuid, _answered boolean)
RETURNS timestamptz
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.set_post_answered(_post_id, _answered, NULL::text, NULL::uuid[]);
$$;

REVOKE ALL ON FUNCTION public.set_post_answered(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_post_answered(uuid, boolean) TO authenticated;
