-- =============================================================================
-- CS-07 · Comments carry work
-- =============================================================================
-- WRITTEN, NOT APPLIED (design/prompts/cs-series/README.md, house rule "Migrations are written, never applied").
--
-- A comment can carry a quote of a piece, a suggested edit of a piece, or an output. This adds the columns, the checks and the
-- delete that keeps replies. The shape is post_attachments' (20261107130000_ux04_posts.sql): a reference by node_id, session_key
-- or part_key, a snapshot of the piece as it was, and a media path and kind for an output.
--
--   1. build_comments gains work_kind, session_key, part_key, snapshot, media_path, media_kind, used_at, used_by, deleted_at.
--   2. One CHECK per kind says which columns it needs; the snapshot is size-checked as post_attachments_snapshot_size is.
--   3. delete_build_comment(id): the author's delete. A comment with replies is kept as "Comment deleted" (deleted_at set, words
--      and work cleared); one with none is deleted. parent_id keeps ON DELETE CASCADE, for an admin's removal by the DELETE policy.
--   4. validate_build_comment learns the new columns. used_at and used_by are the build's builder's alone (CS-08 sets them).
--   5. builds.comment_count stops counting a comment once it is deleted but kept.
--
-- RLS is not changed for reading. Inserting work follows the existing insert policy (and UX-15's restrictive block policy);
-- the column grants are not changed, so an author still edits only body and edited_at.
--
-- WHAT THE CODE DOES BEFORE THIS IS APPLIED: it reads the new columns only when they are there and falls back to text-only
-- comments (src/lib/social/comments.ts), the work controls in the comment box are hidden, and Delete uses the old row delete.
-- =============================================================================

-- 1. The columns ---------------------------------------------------------------------------------------------------------------

ALTER TABLE public.build_comments
  ADD COLUMN IF NOT EXISTS work_kind   text        NULL,
  ADD COLUMN IF NOT EXISTS session_key text        NULL,
  ADD COLUMN IF NOT EXISTS part_key    text        NULL,
  ADD COLUMN IF NOT EXISTS snapshot    jsonb       NULL,
  ADD COLUMN IF NOT EXISTS media_path  text        NULL,
  ADD COLUMN IF NOT EXISTS media_kind  text        NULL,
  ADD COLUMN IF NOT EXISTS used_at     timestamptz NULL,
  ADD COLUMN IF NOT EXISTS used_by     uuid        NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS deleted_at  timestamptz NULL;

-- 2. The checks ----------------------------------------------------------------------------------------------------------------

-- A comment that was deleted but kept has no words, so the body rule lets an empty body through for it. A comment carrying work
-- may have its words left empty: the work is the comment.
ALTER TABLE public.build_comments DROP CONSTRAINT IF EXISTS build_comments_body_check;
ALTER TABLE public.build_comments DROP CONSTRAINT IF EXISTS build_comments_body_rule;
ALTER TABLE public.build_comments ADD CONSTRAINT build_comments_body_rule CHECK (
  (deleted_at IS NOT NULL AND body = '')
  OR (work_kind IS NOT NULL AND char_length(body) <= 4000)
  OR char_length(btrim(body)) BETWEEN 1 AND 4000
);

ALTER TABLE public.build_comments DROP CONSTRAINT IF EXISTS build_comments_work_kind_check;
ALTER TABLE public.build_comments ADD CONSTRAINT build_comments_work_kind_check
  CHECK (work_kind IS NULL OR work_kind IN ('quote', 'suggestion', 'output'));

ALTER TABLE public.build_comments DROP CONSTRAINT IF EXISTS build_comments_media_kind_check;
ALTER TABLE public.build_comments ADD CONSTRAINT build_comments_media_kind_check
  CHECK (media_kind IS NULL OR media_kind IN ('image', 'video', 'file'));

-- One check per kind says which columns it needs. A quote and a suggestion keep the piece as it was (the snapshot) and carry no
-- media; the piece itself (node_id, session_key, part_key) is required on the way in by validate_build_comment, not here, because
-- build_nodes' ON DELETE SET NULL must be able to clear node_id and leave the snapshot standing. An output is media and nothing
-- else of the three.
ALTER TABLE public.build_comments DROP CONSTRAINT IF EXISTS build_comments_quote_columns;
ALTER TABLE public.build_comments ADD CONSTRAINT build_comments_quote_columns
  CHECK (work_kind IS DISTINCT FROM 'quote' OR (snapshot IS NOT NULL AND media_path IS NULL AND media_kind IS NULL AND used_at IS NULL AND used_by IS NULL));

ALTER TABLE public.build_comments DROP CONSTRAINT IF EXISTS build_comments_suggestion_columns;
ALTER TABLE public.build_comments ADD CONSTRAINT build_comments_suggestion_columns
  CHECK (work_kind IS DISTINCT FROM 'suggestion' OR (snapshot IS NOT NULL AND media_path IS NULL AND media_kind IS NULL));

ALTER TABLE public.build_comments DROP CONSTRAINT IF EXISTS build_comments_output_columns;
ALTER TABLE public.build_comments ADD CONSTRAINT build_comments_output_columns
  CHECK (work_kind IS DISTINCT FROM 'output' OR (media_path IS NOT NULL AND media_kind IS NOT NULL AND snapshot IS NULL AND used_at IS NULL AND used_by IS NULL));

-- Without work, none of the work's columns is set. A comment about a piece may still name it (node_id, session_key, part_key).
-- A comment that was deleted and kept has had its work cleared, so work_kind is null there and the same rule holds.
ALTER TABLE public.build_comments DROP CONSTRAINT IF EXISTS build_comments_plain_columns;
ALTER TABLE public.build_comments ADD CONSTRAINT build_comments_plain_columns
  CHECK (work_kind IS NOT NULL OR (snapshot IS NULL AND media_path IS NULL AND media_kind IS NULL AND used_at IS NULL AND used_by IS NULL));

ALTER TABLE public.build_comments DROP CONSTRAINT IF EXISTS build_comments_snapshot_size;
ALTER TABLE public.build_comments ADD CONSTRAINT build_comments_snapshot_size
  CHECK (snapshot IS NULL OR pg_column_size(snapshot) <= 262144);

-- Only a suggestion is ever used.
ALTER TABLE public.build_comments DROP CONSTRAINT IF EXISTS build_comments_used_only_suggestion;
ALTER TABLE public.build_comments ADD CONSTRAINT build_comments_used_only_suggestion
  CHECK ((used_at IS NULL AND used_by IS NULL) OR work_kind = 'suggestion');

-- "3 comments · 1 suggestion" on a piece, and the counts read, look comments up by piece.
CREATE INDEX IF NOT EXISTS idx_build_comments_session
  ON public.build_comments (build_id, session_key)
  WHERE session_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_build_comments_part
  ON public.build_comments (build_id, part_key)
  WHERE part_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_build_comments_used_by
  ON public.build_comments (used_by)
  WHERE used_by IS NOT NULL;

COMMENT ON COLUMN public.build_comments.work_kind IS
  'CS-07. What the comment carries: quote, suggestion or output. Null for words alone.';
COMMENT ON COLUMN public.build_comments.snapshot IS
  'CS-07. A quote or suggestion: the piece as it was when the comment was posted (a suggestion: the piece as the commenter edited it), in the shape of post_attachments.snapshot. At most 256 KiB.';
COMMENT ON COLUMN public.build_comments.deleted_at IS
  'CS-07. Set by delete_build_comment when the comment has replies: the words and the work are cleared and the replies stay under "Comment deleted".';

-- 3. The author's delete -------------------------------------------------------------------------------------------------------

-- SECURITY DEFINER because it updates a row the author's column grants would not let them update. It takes the checks the DELETE
-- policy "Authors and admins delete comments" uses: the author, or an admin. Anyone else, and a comment that is not there, get the
-- same refusal, so the function does not say which comments exist.
CREATE OR REPLACE FUNCTION public.delete_build_comment(_comment_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _caller  uuid := (select auth.uid());
  _row     public.build_comments%ROWTYPE;
BEGIN
  IF _caller IS NULL THEN
    RAISE EXCEPTION 'delete_build_comment: not signed in' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO _row FROM public.build_comments WHERE id = _comment_id FOR UPDATE;

  IF NOT FOUND OR NOT (_row.author_id = _caller OR public.is_admin(_caller)) THEN
    RAISE EXCEPTION 'delete_build_comment: comment % is not yours to delete', _comment_id USING ERRCODE = '42501';
  END IF;

  IF _row.deleted_at IS NOT NULL THEN
    RETURN 'kept';
  END IF;

  IF EXISTS (SELECT 1 FROM public.build_comments r WHERE r.parent_id = _comment_id) THEN
    -- Other people's replies stay. Words and work go; credit for a used suggestion is stored on the build that took it (CS-08),
    -- so clearing used_at and used_by here removes nothing the builder was given.
    UPDATE public.build_comments
       SET deleted_at  = now(),
           body        = '',
           node_id     = NULL,
           session_key = NULL,
           part_key    = NULL,
           work_kind   = NULL,
           snapshot    = NULL,
           media_path  = NULL,
           media_kind  = NULL,
           used_at     = NULL,
           used_by     = NULL
     WHERE id = _comment_id;
    RETURN 'kept';
  END IF;

  DELETE FROM public.build_comments WHERE id = _comment_id;
  RETURN 'deleted';
END;
$$;

REVOKE ALL ON FUNCTION public.delete_build_comment(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_build_comment(uuid) TO authenticated;

-- A comment that was deleted but kept is read-only: its author cannot edit words that are gone.
DROP POLICY IF EXISTS "Authors edit their own comments" ON public.build_comments;
CREATE POLICY "Authors edit their own comments"
  ON public.build_comments FOR UPDATE
  TO authenticated
  USING (author_id = (select auth.uid()) AND deleted_at IS NULL)
  WITH CHECK (author_id = (select auth.uid()) AND deleted_at IS NULL);

-- 4. validate_build_comment ----------------------------------------------------------------------------------------------------

-- The three rules of RC-P15 stay as they were. New: a quote needs a piece, a suggestion needs a snapshot and exactly one piece, an
-- output needs a media_path that is under the author's own entries/<id>/ prefix (src/lib/openbuilds/media.ts), and used_at and
-- used_by are the build's builder's alone. A request with no signed-in user (the service role, a migration) is not an end user and
-- is let through on that last rule. The rules about what a comment carries run on INSERT only, so build_nodes' ON DELETE SET NULL
-- can clear node_id on a comment that is already stored.
CREATE OR REPLACE FUNCTION public.validate_build_comment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  _node_build    uuid;
  _parent_build  uuid;
  _parent_parent uuid;
  _caller        uuid := (select auth.uid());
  _pieces        int;
  _prefix        text;
BEGIN
  IF NEW.node_id IS NOT NULL THEN
    SELECT n.build_id INTO _node_build
      FROM public.build_nodes n
     WHERE n.id = NEW.node_id;

    IF _node_build IS DISTINCT FROM NEW.build_id THEN
      RAISE EXCEPTION 'build_comments: node % is not a part of build %', NEW.node_id, NEW.build_id
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;

  IF NEW.parent_id IS NOT NULL THEN
    SELECT c.build_id, c.parent_id INTO _parent_build, _parent_parent
      FROM public.build_comments c
     WHERE c.id = NEW.parent_id;

    IF _parent_build IS DISTINCT FROM NEW.build_id THEN
      RAISE EXCEPTION 'build_comments: parent % is not a comment on build %', NEW.parent_id, NEW.build_id
        USING ERRCODE = 'check_violation';
    END IF;

    IF _parent_parent IS NOT NULL THEN
      RAISE EXCEPTION 'build_comments: parent % is itself a reply', NEW.parent_id
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;

  IF TG_OP = 'INSERT' THEN
    _pieces := num_nonnulls(NEW.node_id, NEW.session_key, NEW.part_key);

    IF NEW.work_kind = 'quote' AND _pieces = 0 THEN
      RAISE EXCEPTION 'build_comments: a quote needs a piece' USING ERRCODE = 'check_violation';
    END IF;

    IF NEW.work_kind = 'suggestion' THEN
      IF NEW.snapshot IS NULL THEN
        RAISE EXCEPTION 'build_comments: a suggestion needs a snapshot' USING ERRCODE = 'check_violation';
      END IF;
      IF _pieces <> 1 THEN
        RAISE EXCEPTION 'build_comments: a suggestion is for one piece' USING ERRCODE = 'check_violation';
      END IF;
    END IF;

    IF NEW.work_kind = 'output' THEN
      IF NEW.media_path IS NULL THEN
        RAISE EXCEPTION 'build_comments: an output needs a media path' USING ERRCODE = 'check_violation';
      END IF;
      _prefix := 'entries/' || NEW.author_id::text || '/';
      IF left(NEW.media_path, length(_prefix)) <> _prefix THEN
        RAISE EXCEPTION 'build_comments: media path is not the author''s own' USING ERRCODE = 'check_violation';
      END IF;
    END IF;
  END IF;

  -- Used is the builder's: set on insert or changed on update only by the build's builder.
  IF _caller IS NOT NULL
     AND (
       (TG_OP = 'INSERT' AND (NEW.used_at IS NOT NULL OR NEW.used_by IS NOT NULL))
       OR (TG_OP = 'UPDATE' AND (NEW.used_at IS DISTINCT FROM OLD.used_at OR NEW.used_by IS DISTINCT FROM OLD.used_by))
     )
     AND public.build_maker(NEW.build_id) IS DISTINCT FROM _caller
     -- delete_build_comment clears them, and runs as the comment's author or an admin.
     AND NOT (TG_OP = 'UPDATE' AND NEW.used_at IS NULL AND NEW.used_by IS NULL AND NEW.deleted_at IS NOT NULL)
  THEN
    RAISE EXCEPTION 'build_comments: only the builder of build % marks a suggestion used', NEW.build_id
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.validate_build_comment() FROM PUBLIC, anon, authenticated;

-- 5. builds.comment_count ------------------------------------------------------------------------------------------------------

-- A comment counts while it is neither hidden nor deleted-and-kept.
CREATE OR REPLACE FUNCTION public.sync_build_comment_count()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _was boolean;
  _is  boolean;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NOT NEW.is_hidden AND NEW.deleted_at IS NULL THEN
      UPDATE public.builds SET comment_count = GREATEST(comment_count + 1, 0) WHERE id = NEW.build_id;
    END IF;
  ELSIF TG_OP = 'DELETE' THEN
    IF NOT OLD.is_hidden AND OLD.deleted_at IS NULL THEN
      UPDATE public.builds SET comment_count = GREATEST(comment_count - 1, 0) WHERE id = OLD.build_id;
    END IF;
  ELSIF TG_OP = 'UPDATE' THEN
    _was := NOT OLD.is_hidden AND OLD.deleted_at IS NULL;
    _is  := NOT NEW.is_hidden AND NEW.deleted_at IS NULL;
    IF NOT _was AND _is THEN
      UPDATE public.builds SET comment_count = GREATEST(comment_count + 1, 0) WHERE id = NEW.build_id;
    ELSIF _was AND NOT _is THEN
      UPDATE public.builds SET comment_count = GREATEST(comment_count - 1, 0) WHERE id = NEW.build_id;
    END IF;
  END IF;
  RETURN NULL;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.sync_build_comment_count() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_build_comments_count ON public.build_comments;
CREATE TRIGGER trg_build_comments_count
AFTER INSERT OR DELETE OR UPDATE OF is_hidden, deleted_at ON public.build_comments
FOR EACH ROW EXECUTE FUNCTION public.sync_build_comment_count();
