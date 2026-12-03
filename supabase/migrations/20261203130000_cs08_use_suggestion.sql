-- CS-08: the builder takes a suggestion. Written, not applied.
--
-- The credit itself is stored on the step (payload.credit), so this only marks the comment: used_at and used_by. The builder is not
-- the comment's author, so the "Authors edit their own comments" policy would refuse a plain update; this function is the one way in.
-- It marks one open suggestion on the caller's own build, once, and returns when it was used.

CREATE OR REPLACE FUNCTION public.use_build_suggestion(_comment_id uuid)
RETURNS timestamptz
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _caller uuid := (select auth.uid());
  _row    public.build_comments%ROWTYPE;
BEGIN
  IF _caller IS NULL THEN
    RAISE EXCEPTION 'use_build_suggestion: not signed in' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO _row FROM public.build_comments WHERE id = _comment_id FOR UPDATE;
  IF NOT FOUND OR public.build_maker(_row.build_id) IS DISTINCT FROM _caller THEN
    RAISE EXCEPTION 'use_build_suggestion: only the builder uses a suggestion' USING ERRCODE = '42501';
  END IF;
  IF _row.work_kind IS DISTINCT FROM 'suggestion' OR _row.deleted_at IS NOT NULL THEN
    RAISE EXCEPTION 'use_build_suggestion: comment % is not an open suggestion', _comment_id USING ERRCODE = 'check_violation';
  END IF;
  IF _row.used_at IS NOT NULL THEN
    RETURN _row.used_at;
  END IF;
  UPDATE public.build_comments SET used_at = now(), used_by = _caller WHERE id = _comment_id RETURNING used_at INTO _row.used_at;
  RETURN _row.used_at;
END;
$$;

REVOKE ALL ON FUNCTION public.use_build_suggestion(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.use_build_suggestion(uuid) TO authenticated;
