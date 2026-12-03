-- CS-09b: what a rebuild stores. WRITTEN, NOT APPLIED: Miles applies it.
--
--   builds           rebuild_first_change jsonb   the first entry of the change set, as data (never a sentence)
--                    rebuild_light boolean        the rebuild changed only its title or description
--                    answers_comment_id uuid      the comment or suggestion the rebuild was started from
--   build_comments   rebuild_build_id uuid        a reply that carries a rebuild; work_kind 'rebuild'
--
--   get_build_feed   leaves out light rebuilds (patched from its LIVE definition, as UX-15 did: exact text, counted; if the live text
--                    is not what this file expects the migration stops with nothing changed).
--
-- The profile, Activity and the source's Rebuilds lists keep light rebuilds. Nothing is backfilled: a rebuild posted before this has no
-- first change and is not light. The code reads these columns only when they are there (src/lib/build/rebuildStored.ts).

ALTER TABLE public.builds
  ADD COLUMN IF NOT EXISTS rebuild_first_change jsonb   NULL,
  ADD COLUMN IF NOT EXISTS rebuild_light        boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS answers_comment_id   uuid    NULL REFERENCES public.build_comments(id) ON DELETE SET NULL;

ALTER TABLE public.builds DROP CONSTRAINT IF EXISTS builds_rebuild_first_change_shape;
ALTER TABLE public.builds ADD CONSTRAINT builds_rebuild_first_change_shape CHECK (
  rebuild_first_change IS NULL
  OR (jsonb_typeof(rebuild_first_change) = 'object'
      AND rebuild_first_change ->> 'kind' IN ('changed', 'added', 'removed', 'moved')
      AND pg_column_size(rebuild_first_change) <= 4096)
);

-- A light rebuild is a rebuild: only a build with a parent can be one.
ALTER TABLE public.builds DROP CONSTRAINT IF EXISTS builds_rebuild_light_needs_parent;
ALTER TABLE public.builds ADD CONSTRAINT builds_rebuild_light_needs_parent CHECK (NOT rebuild_light OR parent_build_id IS NOT NULL);

CREATE INDEX IF NOT EXISTS idx_builds_answers_comment ON public.builds (answers_comment_id) WHERE answers_comment_id IS NOT NULL;

ALTER TABLE public.build_comments
  ADD COLUMN IF NOT EXISTS rebuild_build_id uuid NULL REFERENCES public.builds(id) ON DELETE SET NULL;

ALTER TABLE public.build_comments DROP CONSTRAINT IF EXISTS build_comments_work_kind_check;
ALTER TABLE public.build_comments ADD CONSTRAINT build_comments_work_kind_check
  CHECK (work_kind IS NULL OR work_kind IN ('quote', 'suggestion', 'output', 'rebuild'));

-- A rebuild reply carries the rebuild and nothing else of the work columns (its words are the builder's note).
ALTER TABLE public.build_comments DROP CONSTRAINT IF EXISTS build_comments_rebuild_columns;
ALTER TABLE public.build_comments ADD CONSTRAINT build_comments_rebuild_columns
  CHECK (work_kind IS DISTINCT FROM 'rebuild' OR (rebuild_build_id IS NOT NULL AND snapshot IS NULL AND media_path IS NULL AND media_kind IS NULL AND used_at IS NULL AND used_by IS NULL));

ALTER TABLE public.build_comments DROP CONSTRAINT IF EXISTS build_comments_rebuild_only_rebuild;
ALTER TABLE public.build_comments ADD CONSTRAINT build_comments_rebuild_only_rebuild
  CHECK (rebuild_build_id IS NULL OR work_kind = 'rebuild');

-- One rebuild has at most one reply under a comment, whoever posts it again.
CREATE UNIQUE INDEX IF NOT EXISTS uq_build_comments_rebuild_reply
  ON public.build_comments (parent_id, author_id, rebuild_build_id)
  WHERE rebuild_build_id IS NOT NULL;

-- The feed leaves out light rebuilds. The rebuild branch of get_build_feed is the one place that selects `item_kind = 'rebuild'`.
DO $patch$
DECLARE
  _fn   regprocedure := to_regprocedure('public.get_build_feed(timestamptz, integer, boolean)');
  _def  text;
  _old  text := $o$          AND b.parent_build_id IS NOT NULL
          AND b.published_at < get_build_feed.before
$o$;
  _new  text := $n$          AND b.parent_build_id IS NOT NULL
          AND NOT b.rebuild_light
          AND b.published_at < get_build_feed.before
$n$;
  _n    int;
BEGIN
  IF _fn IS NULL THEN
    RAISE EXCEPTION 'CS-09b: get_build_feed (public.get_build_feed(timestamptz, integer, boolean)) was not found; nothing was changed';
  END IF;
  _def := pg_get_functiondef(_fn);
  IF position('NOT b.rebuild_light' in _def) > 0 THEN
    RETURN; -- already patched: running this twice changes nothing
  END IF;
  _n := (length(_def) - length(replace(_def, _old, ''))) / length(_old);
  IF _n <> 1 THEN
    RAISE EXCEPTION 'CS-09b: get_build_feed no longer has the text patch (found % times, expected 1); nothing was changed', _n;
  END IF;
  EXECUTE replace(_def, _old, _new);
END;
$patch$;
