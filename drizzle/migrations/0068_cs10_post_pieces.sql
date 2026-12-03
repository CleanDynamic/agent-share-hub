-- CS-10: OpenBuilds posts carry pieces.
--
-- WRITTEN, NOT APPLIED. Until it is applied the code reads none of what is added here and writes none of it: Answered and a
-- reply's suggestion are not offered, and every post and reply reads as before.
--
--   1. openbuild_posts.answered_at   a post's one state, Answered, set and undone by the person who started it.
--   2. post_attachments.used_at/by   a reply's suggestion the builder took (CS-08's Use this, run from a post).
--   3. check_post_attachment         a reply may suggest an edit of a step in a PUBLISHED build (the one case where a reply attaches
--                                    work that is not its author's), and that attachment keeps its snapshot (the edited copy).
--   4. set_post_answered, use_post_suggestion   the two writes.
--
-- A suggestion is a reply's `step` attachment whose snapshot says `"suggestion": true` and keeps the piece as it was in `was`.
-- reward_gbp and closes_at stay on openbuild_posts for CS-14.

ALTER TABLE public.openbuild_posts
  ADD COLUMN IF NOT EXISTS answered_at timestamptz NULL;

ALTER TABLE public.post_attachments
  ADD COLUMN IF NOT EXISTS used_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS used_by uuid        NULL REFERENCES public.profiles(id) ON DELETE SET NULL;

ALTER TABLE public.post_attachments DROP CONSTRAINT IF EXISTS post_attachments_used_only_suggestion;
ALTER TABLE public.post_attachments ADD CONSTRAINT post_attachments_used_only_suggestion
  CHECK ((used_at IS NULL AND used_by IS NULL) OR (kind = 'step' AND snapshot ->> 'suggestion' = 'true'));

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

-- Answered: set and undone by the person who started the post. A reply is not a post that can be answered.
CREATE OR REPLACE FUNCTION public.set_post_answered(_post_id uuid, _answered boolean)
RETURNS timestamptz
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _caller uuid := (select auth.uid());
  _row    public.openbuild_posts%ROWTYPE;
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
  UPDATE public.openbuild_posts SET answered_at = CASE WHEN _answered THEN coalesce(_row.answered_at, now()) ELSE NULL END WHERE id = _post_id RETURNING answered_at INTO _row.answered_at;
  RETURN _row.answered_at;
END;
$$;

REVOKE ALL ON FUNCTION public.set_post_answered(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_post_answered(uuid, boolean) TO authenticated;

-- Use this on a reply's suggestion: only the builder of the build the step is in.
CREATE OR REPLACE FUNCTION public.use_post_suggestion(_post_id uuid, _position smallint)
RETURNS timestamptz
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _caller uuid := (select auth.uid());
  _row    public.post_attachments%ROWTYPE;
BEGIN
  IF _caller IS NULL THEN
    RAISE EXCEPTION 'use_post_suggestion: not signed in' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO _row FROM public.post_attachments WHERE post_id = _post_id AND position = _position FOR UPDATE;
  IF NOT FOUND OR _row.build_id IS NULL OR public.build_maker(_row.build_id) IS DISTINCT FROM _caller THEN
    RAISE EXCEPTION 'use_post_suggestion: only the builder uses a suggestion' USING ERRCODE = '42501';
  END IF;
  IF _row.kind <> 'step' OR _row.snapshot ->> 'suggestion' IS DISTINCT FROM 'true' THEN
    RAISE EXCEPTION 'use_post_suggestion: that attachment is not a suggestion' USING ERRCODE = 'check_violation';
  END IF;
  IF _row.used_at IS NOT NULL THEN
    RETURN _row.used_at;
  END IF;
  UPDATE public.post_attachments SET used_at = now(), used_by = _caller WHERE post_id = _post_id AND position = _position RETURNING used_at INTO _row.used_at;
  RETURN _row.used_at;
END;
$$;

REVOKE ALL ON FUNCTION public.use_post_suggestion(uuid, smallint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.use_post_suggestion(uuid, smallint) TO authenticated;
