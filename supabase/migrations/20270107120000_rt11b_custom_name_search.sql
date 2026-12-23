-- =============================================================================
-- RT-11 follow-up: search finds a build by its custom names
-- =============================================================================
-- A harness, tool, MCP server or model the registry doesn't list is stored in a
-- build's payload as an object with custom: true (RT-03). Search read none of
-- them, so the admin page's list of names (custom_entry_names) linked to
-- searches that found nothing.
--
-- build_custom_names holds one row per posted build with any: the names, and
-- nothing else of an entry. Never the link, never where it ran. A draft has no
-- row, and a build that stops being posted loses its own.
--
-- WHAT COUNTS AS A NAME
--   1. the name of each custom entry in a piece a reader can see: placed, its
--      ancestors placed, no hidden event on any of them. A session's harness and
--      model (making.sessions_meta, making.session_tools) are read the same way.
--   2. a plain string there that is the whole name of an entry the builder saved
--      to their account: a field that keeps a picked entry by name alone.
--
-- A name is compared as custom_entries compares it (lower case; spaces, dots,
-- dashes and underscores gone) less the characters a search can't carry, so any
-- spelling the admin list counts together is found by the one it links to.
--
-- HOW IT IS READ
--   custom_names(builds)   a computed column: the Builds page filters on it
--                          beside title and outcome (src/lib/build/gallery.ts)
--   search_build_ids       the same function as CS-14b's, plus these names
--
-- A table and not a column on builds: writing one would move builds.updated_at.
--
-- NOT APPLIED. Written for Miles to apply, after RT-03's
-- 20270104120000_rt03_custom_entries.sql. Until it is, the Builds page searches
-- without custom names, as it did. Safe to run twice.
-- =============================================================================

DO $$
BEGIN
  IF to_regclass('public.custom_entries') IS NULL THEN
    RAISE EXCEPTION 'RT-11: custom_entries is missing. Apply 20270104120000_rt03_custom_entries.sql first.';
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.build_custom_names (
  build_id uuid PRIMARY KEY REFERENCES public.builds(id) ON DELETE CASCADE,
  -- Each name as compared, between bars: '|acme|localmodel|'.
  names    text NOT NULL
);

COMMENT ON TABLE public.build_custom_names IS
  'The custom names a posted build shows, as search compares them. Names only: no link and no other detail. Kept by triggers.';

ALTER TABLE public.build_custom_names ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.build_custom_names FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.build_custom_names TO anon, authenticated;
GRANT ALL ON public.build_custom_names TO service_role;

DROP POLICY IF EXISTS "Custom names of posted builds: read" ON public.build_custom_names;
CREATE POLICY "Custom names of posted builds: read" ON public.build_custom_names FOR SELECT TO anon, authenticated
  USING (EXISTS (SELECT 1 FROM public.builds b WHERE b.id = build_id AND b.status IN ('published', 'gallery')));

-- src/lib/build/gallery.ts makes the same key from what a reader typed.
CREATE OR REPLACE FUNCTION public.custom_name_key(_name text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT pg_catalog.lower(pg_catalog.regexp_replace(coalesce(_name, ''), '[\s._,()"\\%*|-]+', '', 'g'));
$$;

CREATE OR REPLACE FUNCTION public.refresh_build_custom_names(_build_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _creator uuid;
  _making  jsonb;
  _names   text;
BEGIN
  -- A draft is left at once: it has no row to keep.
  IF NOT EXISTS (SELECT 1 FROM public.builds b WHERE b.id = _build_id AND b.status IN ('published', 'gallery')) THEN
    DELETE FROM public.build_custom_names WHERE build_id = _build_id;
    RETURN;
  END IF;

  -- Two saves at once take turns, so the second counts what the first wrote.
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('build_custom_names:' || _build_id::text, 0));

  SELECT b.creator_id, b.making INTO _creator, _making FROM public.builds b WHERE b.id = _build_id;

  WITH RECURSIVE shown AS (
    SELECT n.id, n.payload
      FROM public.build_nodes n
     WHERE n.build_id = _build_id AND n.parent_id IS NULL AND n.position IS NOT NULL
       AND NOT EXISTS (SELECT 1 FROM public.build_events ev WHERE ev.id = n.event_id AND ev.visibility = 'hidden')
    UNION
    SELECT n.id, n.payload
      FROM shown s
      JOIN public.build_nodes n ON n.parent_id = s.id AND n.build_id = _build_id
     WHERE n.position IS NOT NULL
       AND NOT EXISTS (SELECT 1 FROM public.build_events ev WHERE ev.id = n.event_id AND ev.visibility = 'hidden')
  ), said AS (
    SELECT s.payload AS doc FROM shown s
    UNION ALL
    SELECT pg_catalog.jsonb_build_array(_making -> 'sessions_meta', _making -> 'session_tools')
  ), named AS (
    SELECT public.custom_name_key(entry ->> 'name') AS key
      FROM said, pg_catalog.jsonb_path_query(said.doc, 'strict $.** ? (@.type() == "object" && @.custom == true && @.name.type() == "string")', '{}', true) entry
    UNION
    SELECT public.custom_name_key(own.name)
      FROM said, pg_catalog.jsonb_path_query(said.doc, 'strict $.** ? (@.type() == "string")', '{}', true) word
      JOIN public.custom_entries own
        ON own.user_id = _creator
       AND pg_catalog.char_length(word #>> '{}') <= 120
       AND own.normalised_name = pg_catalog.lower(pg_catalog.regexp_replace(word #>> '{}', '[\s._-]+', '', 'g'))
  )
  SELECT '|' || pg_catalog.string_agg(named.key, '|' ORDER BY named.key) || '|' INTO _names FROM named WHERE named.key <> '';

  IF _names IS NULL THEN
    DELETE FROM public.build_custom_names WHERE build_id = _build_id;
  ELSE
    INSERT INTO public.build_custom_names AS held (build_id, names) VALUES (_build_id, _names)
    ON CONFLICT (build_id) DO UPDATE SET names = EXCLUDED.names WHERE held.names IS DISTINCT FROM EXCLUDED.names;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.build_custom_names_changed()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _one uuid;
BEGIN
  IF TG_TABLE_NAME = 'builds' THEN
    PERFORM public.refresh_build_custom_names(NEW.id);
  ELSIF TG_TABLE_NAME = 'custom_entries' THEN
    -- A name saved after the build that types it.
    FOR _one IN SELECT b.id FROM public.builds b WHERE b.creator_id = NEW.user_id AND b.status IN ('published', 'gallery') ORDER BY b.id LOOP
      PERFORM public.refresh_build_custom_names(_one);
    END LOOP;
  ELSE
    -- build_nodes and build_events.
    PERFORM public.refresh_build_custom_names(CASE WHEN TG_OP = 'DELETE' THEN OLD.build_id ELSE NEW.build_id END);
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_builds_custom_names_added ON public.builds;
CREATE TRIGGER trg_builds_custom_names_added
  AFTER INSERT ON public.builds
  FOR EACH ROW WHEN (NEW.status IN ('published', 'gallery'))
  EXECUTE FUNCTION public.build_custom_names_changed();

DROP TRIGGER IF EXISTS trg_builds_custom_names ON public.builds;
CREATE TRIGGER trg_builds_custom_names
  AFTER UPDATE OF status, making ON public.builds
  FOR EACH ROW WHEN (OLD.status IS DISTINCT FROM NEW.status OR OLD.making IS DISTINCT FROM NEW.making)
  EXECUTE FUNCTION public.build_custom_names_changed();

DROP TRIGGER IF EXISTS trg_build_nodes_custom_names_added ON public.build_nodes;
CREATE TRIGGER trg_build_nodes_custom_names_added
  AFTER INSERT OR DELETE ON public.build_nodes
  FOR EACH ROW EXECUTE FUNCTION public.build_custom_names_changed();

-- A reorder moves many rows and changes no name: only leaving or joining the tray counts.
DROP TRIGGER IF EXISTS trg_build_nodes_custom_names ON public.build_nodes;
CREATE TRIGGER trg_build_nodes_custom_names
  AFTER UPDATE OF payload, position, parent_id, event_id ON public.build_nodes
  FOR EACH ROW WHEN (
    OLD.payload IS DISTINCT FROM NEW.payload
    OR (OLD.position IS NULL) IS DISTINCT FROM (NEW.position IS NULL)
    OR OLD.parent_id IS DISTINCT FROM NEW.parent_id
    OR OLD.event_id IS DISTINCT FROM NEW.event_id
  )
  EXECUTE FUNCTION public.build_custom_names_changed();

DROP TRIGGER IF EXISTS trg_build_events_custom_names ON public.build_events;
CREATE TRIGGER trg_build_events_custom_names
  AFTER UPDATE OF visibility ON public.build_events
  FOR EACH ROW WHEN (OLD.visibility IS DISTINCT FROM NEW.visibility)
  EXECUTE FUNCTION public.build_custom_names_changed();

DROP TRIGGER IF EXISTS trg_custom_entries_custom_names ON public.custom_entries;
CREATE TRIGGER trg_custom_entries_custom_names
  AFTER INSERT ON public.custom_entries
  FOR EACH ROW EXECUTE FUNCTION public.build_custom_names_changed();

REVOKE ALL ON FUNCTION public.refresh_build_custom_names(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.build_custom_names_changed() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.custom_name_key(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.custom_name_key(text) TO anon, authenticated, service_role;

-- The computed column. It reads as the caller, so the table's policy holds.
CREATE OR REPLACE FUNCTION public.custom_names(b public.builds)
RETURNS text
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT held.names FROM public.build_custom_names held WHERE held.build_id = b.id;
$$;

REVOKE ALL ON FUNCTION public.custom_names(public.builds) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.custom_names(public.builds) TO anon, authenticated, service_role;

-- The builds posted already.
DO $$
DECLARE
  _one uuid;
BEGIN
  FOR _one IN SELECT b.id FROM public.builds b WHERE b.status IN ('published', 'gallery') ORDER BY b.id LOOP
    PERFORM public.refresh_build_custom_names(_one);
  END LOOP;
END $$;

-- CS-14b's function, with one more place to look.
CREATE OR REPLACE FUNCTION public.search_build_ids(
  q           TEXT,
  max_results INT DEFAULT 200
)
RETURNS TABLE (build_id UUID)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  needle  TEXT := pg_catalog.left(
                    pg_catalog.btrim(
                      pg_catalog.regexp_replace(COALESCE(q, ''), '\s+', ' ', 'g')
                    ),
                    80
                  );
  like_pattern TEXT;
  -- A name of one character is matched whole.
  name_key TEXT := public.custom_name_key(needle);
  cap     INT := LEAST(GREATEST(COALESCE(max_results, 200), 0), 200);
BEGIN
  IF pg_catalog.char_length(needle) < 2 THEN
    RETURN;
  END IF;

  -- The reader's text, literally: backslash first, then the two wildcards.
  like_pattern := '%'
    || pg_catalog.replace(
         pg_catalog.replace(
           pg_catalog.replace(needle, '\', '\\'),
           '%', '\%'),
         '_', '\_')
    || '%';

  RETURN QUERY
  WITH hits AS (
    SELECT b.id
      FROM public.builds b
     WHERE b.status IN ('published', 'gallery')
       AND b.title ILIKE like_pattern
    UNION
    SELECT b.id
      FROM public.builds b
     WHERE b.status IN ('published', 'gallery')
       AND b.outcome ILIKE like_pattern
    UNION
    SELECT b.id
      FROM public.builds b
     WHERE b.status IN ('published', 'gallery')
       AND EXISTS (
             SELECT 1
               FROM pg_catalog.unnest(b.made_for || b.made_with) AS tag(v)
              WHERE tag.v ILIKE like_pattern
           )
    UNION
    SELECT n.build_id
      FROM public.build_nodes n
     WHERE n.position IS NOT NULL
       AND n.title ILIKE like_pattern
    UNION
    SELECT held.build_id
      FROM public.build_custom_names held
     WHERE name_key <> ''
       AND pg_catalog.strpos(held.names, CASE WHEN pg_catalog.char_length(name_key) = 1 THEN '|' || name_key || '|' ELSE name_key END) > 0
  )
  SELECT b.id
    FROM public.builds b
    JOIN hits h ON h.id = b.id
   WHERE b.status IN ('published', 'gallery')
     AND NOT public.is_blocked_between((select auth.uid()), b.creator_id)
   ORDER BY b.published_at DESC NULLS LAST, b.id
   LIMIT cap;
END;
$$;
