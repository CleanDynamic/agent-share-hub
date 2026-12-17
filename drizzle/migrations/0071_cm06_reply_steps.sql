-- CM-06: a reply owns its step (Decision 6). WRITTEN, NOT APPLIED.
--
-- "Add a step" in the reply box writes a step into the reply. On Reply it is stored as the reply's own attachment: a `step` row with
-- no build and no node, whose snapshot is the step and says "reply_step": true. No draft is made to hold it.
--
-- Until this is applied, post_attachments_step_columns refuses such a row (23514) and the app sends the reply as it did before
-- CM-06, through a draft (makeReplyDraft); it remembers the refusal for the visit and says nothing on screen.
--
--   1. post_attachments_step_columns: a step names its build and its node, OR names neither and carries a snapshot marked
--      reply_step. Every existing row keeps meeting it (each names both).
--   2. check_post_attachment (CS-10's, unchanged otherwise): a build-less step is a reply's, never a root post's, and its snapshot is
--      an object marked reply_step and not a suggestion. It returns before the build checks, since there is no build to check.
--
-- Nothing else changes: reading a reply's step needs no new column or policy (post_attachments is read with its post).
-- Correct whether or not any of it already exists. Never applied by Claude Code.
--
-- To check once applied, in the SQL editor:
--   SELECT count(*) FROM public.post_attachments WHERE kind = 'step' AND build_id IS NULL AND snapshot ->> 'reply_step' IS DISTINCT FROM 'true';
--   SHOULD SHOW: 0.

-- 1. the step columns ---------------------------------------------------------------------------------------------------------

ALTER TABLE public.post_attachments DROP CONSTRAINT IF EXISTS post_attachments_step_columns;
ALTER TABLE public.post_attachments ADD CONSTRAINT post_attachments_step_columns CHECK (
  kind <> 'step'
  OR (build_id IS NOT NULL AND node_id IS NOT NULL AND session_key IS NULL AND media_path IS NULL)
  OR (build_id IS NULL AND node_id IS NULL AND part_key IS NULL AND session_key IS NULL AND media_path IS NULL
      AND jsonb_typeof(snapshot) = 'object' AND snapshot ->> 'reply_step' = 'true')
);

-- 2. the attachment check -----------------------------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.check_post_attachment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _author uuid;
  _parent uuid;
  _status text;
  _allow  boolean;
  _owner  uuid;
  _suggests boolean := (NEW.kind = 'step' AND jsonb_typeof(NEW.snapshot) = 'object' AND NEW.snapshot ->> 'suggestion' = 'true');
BEGIN
  SELECT p.author_id, p.parent_id INTO _author, _parent FROM public.openbuild_posts p WHERE p.id = NEW.post_id;
  IF NOT FOUND THEN
    RETURN NEW; -- the foreign key refuses it
  END IF;

  IF NEW.kind = 'media' THEN
    IF split_part(NEW.media_path, '/', 1) <> 'entries' OR split_part(NEW.media_path, '/', 2) <> _author::text THEN
      RAISE EXCEPTION 'Media must sit in your own folder.';
    END IF;
    RETURN NEW;
  END IF;

  -- CM-06: a reply's own step names no build. It is a reply's, a step's, and its snapshot is the step, marked reply_step.
  IF NEW.build_id IS NULL AND NEW.kind = 'step' THEN
    IF _parent IS NULL THEN
      RAISE EXCEPTION 'Only a reply can carry a step written in it.';
    END IF;
    IF jsonb_typeof(NEW.snapshot) <> 'object' OR NEW.snapshot ->> 'reply_step' IS DISTINCT FROM 'true' OR NEW.snapshot ? 'suggestion' THEN
      RAISE EXCEPTION 'A step written in a reply needs its copy.';
    END IF;
    RETURN NEW;
  END IF;

  SELECT b.status, b.allow_as_post_source INTO _status, _allow FROM public.builds b WHERE b.id = NEW.build_id;
  IF NOT FOUND THEN
    RETURN NEW; -- the foreign key refuses it
  END IF;

  IF NEW.node_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.build_nodes n WHERE n.id = NEW.node_id AND n.build_id = NEW.build_id) THEN
    RAISE EXCEPTION 'That step is not in that build.';
  END IF;

  -- A suggestion is an edited copy of one step of a published build, on a reply.
  IF _suggests THEN
    IF _parent IS NULL THEN
      RAISE EXCEPTION 'Only a reply can suggest an edit.';
    END IF;
    IF _status = 'draft' THEN
      RAISE EXCEPTION 'That work is not published, so it can''t be edited by a suggestion.';
    END IF;
    RETURN NEW;
  END IF;

  _owner := public.post_attachment_owner(NEW.kind, NEW.build_id, NEW.node_id, NEW.session_key);

  IF _owner IS DISTINCT FROM _author THEN
    IF _parent IS NOT NULL THEN
      RAISE EXCEPTION 'A reply can attach only your own work.';
    END IF;
    IF _status = 'draft' THEN
      RAISE EXCEPTION 'That work is not published, so it can''t be attached.';
    END IF;
    IF NOT _allow THEN
      RAISE EXCEPTION 'This build''s maker doesn''t allow it to start topics.';
    END IF;
  END IF;

  -- Work from a draft travels as the copy taken now; published work is referenced and carries none.
  IF _status = 'draft' THEN
    IF NEW.snapshot IS NULL OR jsonb_typeof(NEW.snapshot) <> 'object' THEN
      RAISE EXCEPTION 'Work from a draft needs a copy taken when it is attached.';
    END IF;
  ELSE
    NEW.snapshot := NULL;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.check_post_attachment() FROM PUBLIC, anon, authenticated;
