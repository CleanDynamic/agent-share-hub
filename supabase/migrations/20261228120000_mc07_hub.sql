-- =============================================================================
-- MC-07 — the hub on Drafts: groups of sources
-- =============================================================================
-- Written for Miles to apply; never applied from a session. Safe to run twice. Additive: nothing is dropped. Apply
-- after 20261226120000_mc05_sources.sql (import_sources) and the MC-01 files (is_connector, connector_blocked,
-- refuse_connector).
--
--   1. public.source_groups: sources the hub thinks belong to one build, with the reasons as short codes the page
--      turns into words. Owner-only. origin says who made it: 'suggested' (suggest_source_groups below), 'builder'
--      (the browser) or 'tool' (a connected tool, through MC-08's group_sources). A suggestion the builder dismissed
--      keeps dismissed_at and is never suggested again.
--   2. public.source_group_members: which sources are in which group. Owner-only; a member is the owner's own source
--      in the owner's own group. A source's row going removes its membership; so does marking it deleted (MC-05
--      deletes by setting deleted_at), through the trigger in 3.
--   3. The trigger that drops a deleted source from every group.
--   4. public.suggest_source_groups(): the server's suggestion, from METADATA ONLY (decision 8,
--      design/reference/connector/README.md). It never reads a source's text: it reads import_sources.project_hints
--      and the manifest's hashes. Sources that share a key are one group. Called by the Drafts page when it opens.
--
-- THE HINTS IT READS. project_hints is MC-05's column; no reader writes it yet (MC-10 to MC-12 do). The names are
-- fixed here, and a hint that is missing or of another type is ignored:
--   repo         text      the repository's remote or name ("iht-desk")
--   folder       text      the working folder
--   project      text      a project name the tool gives (a Lovable project, a ChatGPT project)
--   file_hashes  text[]    sha256 of files the session read or wrote
--   started_at   timestamptz, ended_at timestamptz   when the session ran
-- and entries[].sha256 from the manifest. Times are a reason, never a key: sending two things close together does not
-- make them one build.
--
-- A connected tool cannot write any of this directly: MC-01's restrictive policies are added by hand below, as on
-- every table since MC-01. MC-08's group_sources will be a constrained function.
--
-- Until this is applied, the Drafts page probes for source_groups, finds it missing, and shows today's page.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. Groups
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.source_groups (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name         TEXT        NOT NULL CHECK (char_length(name) BETWEEN 1 AND 200),
  origin       TEXT        NOT NULL DEFAULT 'builder' CHECK (origin IN ('suggested', 'builder', 'tool')),
  client_id    TEXT        NULL CHECK (client_id IS NULL OR char_length(client_id) <= 200),
  reasons      JSONB       NOT NULL DEFAULT '[]'::jsonb
                           CHECK (jsonb_typeof(reasons) = 'array' AND jsonb_array_length(reasons) <= 20
                                  AND octet_length(reasons::text) <= 4000),
  -- The members it was suggested with (md5 of their sorted ids): the same members are never suggested twice.
  signature    TEXT        NULL CHECK (signature IS NULL OR signature ~ '^[0-9a-f]{32}$'),
  dismissed_at TIMESTAMPTZ NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.source_groups IS
  'MC-07. Sources the hub thinks belong to one build, with the reasons as codes. Suggested from metadata only by suggest_source_groups(); never imposed.';
COMMENT ON COLUMN public.source_groups.reasons IS
  '[{ code, value?, count? }]. Codes: same_repo, same_folder, same_project (value: the shared name; count: members sharing it), shared_files (count: files in common), overlapping_times (count: members whose times overlap).';

CREATE UNIQUE INDEX IF NOT EXISTS source_groups_user_signature
  ON public.source_groups (user_id, signature) WHERE signature IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_source_groups_user
  ON public.source_groups (user_id, updated_at DESC) WHERE dismissed_at IS NULL;

ALTER TABLE public.source_groups ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.source_groups FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.source_groups TO authenticated;
GRANT ALL ON public.source_groups TO service_role;

DROP POLICY IF EXISTS "Source groups are readable by their owner" ON public.source_groups;
DROP POLICY IF EXISTS "Source groups are made by their owner" ON public.source_groups;
DROP POLICY IF EXISTS "Source groups are changed by their owner" ON public.source_groups;
DROP POLICY IF EXISTS "Source groups are removed by their owner" ON public.source_groups;
DROP POLICY IF EXISTS "MC-01 connector tokens do not insert" ON public.source_groups;
DROP POLICY IF EXISTS "MC-01 connector tokens do not update" ON public.source_groups;
DROP POLICY IF EXISTS "MC-01 connector tokens do not delete" ON public.source_groups;
DROP POLICY IF EXISTS "MC-01 revoked connector tokens are refused" ON public.source_groups;

CREATE POLICY "Source groups are readable by their owner" ON public.source_groups
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY "Source groups are made by their owner" ON public.source_groups
  FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "Source groups are changed by their owner" ON public.source_groups
  FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "Source groups are removed by their owner" ON public.source_groups
  FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY "MC-01 connector tokens do not insert" ON public.source_groups
  AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (NOT (SELECT public.is_connector()));
CREATE POLICY "MC-01 connector tokens do not update" ON public.source_groups
  AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (NOT (SELECT public.is_connector())) WITH CHECK (NOT (SELECT public.is_connector()));
CREATE POLICY "MC-01 connector tokens do not delete" ON public.source_groups
  AS RESTRICTIVE FOR DELETE TO authenticated USING (NOT (SELECT public.is_connector()));
CREATE POLICY "MC-01 revoked connector tokens are refused" ON public.source_groups
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (NOT (SELECT public.connector_blocked())) WITH CHECK (NOT (SELECT public.connector_blocked()));

-- ---------------------------------------------------------------------------
-- 2. Members
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.source_group_members (
  group_id   UUID        NOT NULL REFERENCES public.source_groups(id) ON DELETE CASCADE,
  source_id  UUID        NOT NULL REFERENCES public.import_sources(id) ON DELETE CASCADE,
  user_id    UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (group_id, source_id)
);

COMMENT ON TABLE public.source_group_members IS
  'MC-07. Which of the owner''s sources are in which of the owner''s groups. A source marked deleted leaves every group.';

CREATE INDEX IF NOT EXISTS idx_source_group_members_source ON public.source_group_members (source_id);
CREATE INDEX IF NOT EXISTS idx_source_group_members_user ON public.source_group_members (user_id);

ALTER TABLE public.source_group_members ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.source_group_members FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.source_group_members TO authenticated;
GRANT ALL ON public.source_group_members TO service_role;

DROP POLICY IF EXISTS "Source group members are readable by their owner" ON public.source_group_members;
DROP POLICY IF EXISTS "Source group members are added by their owner" ON public.source_group_members;
DROP POLICY IF EXISTS "Source group members are removed by their owner" ON public.source_group_members;
DROP POLICY IF EXISTS "MC-01 connector tokens do not insert" ON public.source_group_members;
DROP POLICY IF EXISTS "MC-01 connector tokens do not update" ON public.source_group_members;
DROP POLICY IF EXISTS "MC-01 connector tokens do not delete" ON public.source_group_members;
DROP POLICY IF EXISTS "MC-01 revoked connector tokens are refused" ON public.source_group_members;

CREATE POLICY "Source group members are readable by their owner" ON public.source_group_members
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
-- Both ends must be the owner's: their group, and one of their own sources that is not deleted.
CREATE POLICY "Source group members are added by their owner" ON public.source_group_members
  FOR INSERT TO authenticated WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (SELECT 1 FROM public.source_groups g WHERE g.id = group_id AND g.user_id = (SELECT auth.uid()))
    AND EXISTS (SELECT 1 FROM public.import_sources s
                 WHERE s.id = source_id AND s.user_id = (SELECT auth.uid()) AND s.deleted_at IS NULL));
CREATE POLICY "Source group members are removed by their owner" ON public.source_group_members
  FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY "MC-01 connector tokens do not insert" ON public.source_group_members
  AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (NOT (SELECT public.is_connector()));
CREATE POLICY "MC-01 connector tokens do not update" ON public.source_group_members
  AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (NOT (SELECT public.is_connector())) WITH CHECK (NOT (SELECT public.is_connector()));
CREATE POLICY "MC-01 connector tokens do not delete" ON public.source_group_members
  AS RESTRICTIVE FOR DELETE TO authenticated USING (NOT (SELECT public.is_connector()));
CREATE POLICY "MC-01 revoked connector tokens are refused" ON public.source_group_members
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (NOT (SELECT public.connector_blocked())) WITH CHECK (NOT (SELECT public.connector_blocked()));

-- ---------------------------------------------------------------------------
-- 3. A deleted source leaves every group
-- ---------------------------------------------------------------------------
-- Definer so it runs whoever marked the source (only the owner's browser can, MC-05's guard), and touches only that
-- source's own memberships. Not refuse_connector(): it is a trigger, reached only through MC-05's guarded update.
CREATE OR REPLACE FUNCTION public.source_left_groups()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.deleted_at IS NOT NULL AND OLD.deleted_at IS NULL THEN
    DELETE FROM public.source_group_members m WHERE m.source_id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.source_left_groups() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS source_left_groups ON public.import_sources;
CREATE TRIGGER source_left_groups
  AFTER UPDATE OF deleted_at ON public.import_sources
  FOR EACH ROW EXECUTE FUNCTION public.source_left_groups();

-- ---------------------------------------------------------------------------
-- 4. The suggestion
-- ---------------------------------------------------------------------------
-- Invoker: it reads and writes only through the caller's own rows, under the policies above. Refuses a connected
-- tool first (its writes would be refused by the policies anyway; this says so plainly).
--
-- 1. The caller's sources that are not deleted and not in a group a builder or tool made: the latest 500.
-- 2. Their keys: repo, folder and project (lowercased, trimmed), and file hashes (hints and the manifest).
-- 3. Sources that share a key, directly or through others, are one group (connected components). Two or more.
-- 4. Each group's reasons, from the same metadata; its name from a project name one of its sources carries, else the
--    repo or folder most of it shares, else the title of its earliest source.
-- 5. Suggested groups whose members changed are replaced; one the builder dismissed stays dismissed, and the same
--    members are not suggested again.
--
-- Returns the number of suggested groups standing (not dismissed) once it is done.
CREATE OR REPLACE FUNCTION public.suggest_source_groups()
RETURNS integer
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  _uid  uuid := (SELECT auth.uid());
  _sugg jsonb;
  _g    record;
  _id   uuid;
  _n    integer;
BEGIN
  PERFORM public.refuse_connector();
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'Sign in to see your sources.' USING ERRCODE = 'insufficient_privilege';
  END IF;

  WITH src AS (
    SELECT s.id, s.title, s.created_at, s.project_hints AS h, s.entries
      FROM public.import_sources s
     WHERE s.user_id = _uid
       AND s.deleted_at IS NULL
       AND NOT EXISTS (
             SELECT 1 FROM public.source_group_members m
               JOIN public.source_groups g ON g.id = m.group_id
              WHERE m.source_id = s.id AND g.origin <> 'suggested')
     ORDER BY s.created_at DESC
     LIMIT 500
  ),
  named AS (
    SELECT src.id, k.kind, lower(btrim(src.h ->> k.kind)) AS v, btrim(src.h ->> k.kind) AS raw
      FROM src CROSS JOIN (VALUES ('repo'), ('folder'), ('project')) AS k(kind)
     WHERE jsonb_typeof(src.h -> k.kind) = 'string' AND btrim(src.h ->> k.kind) <> ''
  ),
  hashes AS (
    SELECT DISTINCT id, v FROM (
      SELECT src.id, lower(x.v) AS v
        FROM src, LATERAL jsonb_array_elements_text(
               CASE WHEN jsonb_typeof(src.h -> 'file_hashes') = 'array' THEN src.h -> 'file_hashes' ELSE '[]'::jsonb END) AS x(v)
      UNION ALL
      SELECT src.id, lower(e ->> 'sha256')
        FROM src, LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(src.entries) = 'array' THEN src.entries ELSE '[]'::jsonb END) AS e
       WHERE jsonb_typeof(e -> 'sha256') = 'string'
    ) h
     WHERE v ~ '^[0-9a-f]{64}$'
  ),
  keys AS (
    SELECT id, kind || ':' || v AS key FROM named
    UNION
    SELECT id, 'file:' || v FROM hashes
  ),
  edges AS (
    SELECT DISTINCT a.id AS a, b.id AS b FROM keys a JOIN keys b ON a.key = b.key AND a.id <> b.id
  ),
  reach AS (
    WITH RECURSIVE r(start, node) AS (
      SELECT id, id FROM src
      UNION
      SELECT r.start, e.b FROM r JOIN edges e ON e.a = r.node
    )
    SELECT start, min(node::text) AS comp FROM r GROUP BY start
  ),
  comps AS (
    SELECT comp, array_agg(start ORDER BY start) AS members FROM reach GROUP BY comp HAVING count(*) >= 2
  ),
  -- For each group and each named kind: the value most members share, and how many share it.
  shared_named AS (
    SELECT DISTINCT ON (c.comp, n.kind) c.comp, n.kind, n.v, n.raw, count(*) OVER (PARTITION BY c.comp, n.kind, n.v) AS cnt
      FROM comps c JOIN named n ON n.id = ANY (c.members)
     ORDER BY c.comp, n.kind, count(*) OVER (PARTITION BY c.comp, n.kind, n.v) DESC, n.v, n.raw
  ),
  shared_files AS (
    SELECT c.comp, count(*) AS cnt
      FROM comps c
      JOIN LATERAL (
        SELECT h.v FROM hashes h WHERE h.id = ANY (c.members) GROUP BY h.v HAVING count(*) >= 2
      ) f ON true
     GROUP BY c.comp
  ),
  spans AS (
    SELECT src.id,
           CASE WHEN (src.h ->> 'started_at') ~ '^\d{4}-\d{2}-\d{2}' THEN (src.h ->> 'started_at')::timestamptz END AS s,
           CASE WHEN (src.h ->> 'ended_at') ~ '^\d{4}-\d{2}-\d{2}' THEN (src.h ->> 'ended_at')::timestamptz END AS e
      FROM src
  ),
  overlapping AS (
    SELECT c.comp, count(DISTINCT x.id) AS cnt
      FROM comps c
      JOIN spans x ON x.id = ANY (c.members) AND x.s IS NOT NULL AND x.e IS NOT NULL AND x.s <= x.e
      JOIN spans y ON y.id = ANY (c.members) AND y.id <> x.id AND y.s IS NOT NULL AND y.e IS NOT NULL
                  AND y.s <= y.e AND x.s <= y.e AND y.s <= x.e
     GROUP BY c.comp
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object(
           'signature', md5(array_to_string(c.members, ',')),
           'name', left(coalesce(
           (SELECT sn.raw FROM shared_named sn WHERE sn.comp = c.comp AND sn.kind = 'project'),
           (SELECT sn.raw FROM shared_named sn WHERE sn.comp = c.comp AND sn.kind = 'repo' AND sn.cnt >= 2),
           (SELECT sn.raw FROM shared_named sn WHERE sn.comp = c.comp AND sn.kind = 'folder' AND sn.cnt >= 2),
           (SELECT nullif(btrim(s.title), '') FROM src s WHERE s.id = ANY (c.members) ORDER BY s.created_at LIMIT 1),
           'Untitled group'), 200),
           'reasons', coalesce((
           SELECT jsonb_agg(r.reason ORDER BY r.ord) FROM (
             SELECT CASE sn.kind WHEN 'repo' THEN 1 WHEN 'folder' THEN 2 ELSE 3 END AS ord,
                    jsonb_build_object('code', 'same_' || sn.kind, 'value', left(sn.raw, 120), 'count', sn.cnt) AS reason
               FROM shared_named sn WHERE sn.comp = c.comp AND sn.cnt >= 2
             UNION ALL
             SELECT 4, jsonb_build_object('code', 'shared_files', 'count', sf.cnt)
               FROM shared_files sf WHERE sf.comp = c.comp
             UNION ALL
             SELECT 5, jsonb_build_object('code', 'overlapping_times', 'count', o.cnt)
               FROM overlapping o WHERE o.comp = c.comp
           ) r), '[]'::jsonb),
           'members', to_jsonb(c.members))), '[]'::jsonb)
    INTO _sugg
    FROM comps c;

  -- Suggestions that no longer stand (their members changed) go, unless the builder dismissed them.
  DELETE FROM public.source_groups g
   WHERE g.user_id = _uid AND g.origin = 'suggested' AND g.dismissed_at IS NULL
     AND NOT EXISTS (SELECT 1 FROM jsonb_to_recordset(_sugg) AS x(signature text) WHERE x.signature = g.signature);

  FOR _g IN
    SELECT x.* FROM jsonb_to_recordset(_sugg) AS x(signature text, name text, reasons jsonb, members uuid[])
     WHERE NOT EXISTS (SELECT 1 FROM public.source_groups g WHERE g.user_id = _uid AND g.signature = x.signature)
  LOOP
    INSERT INTO public.source_groups (user_id, name, origin, reasons, signature)
    VALUES (_uid, _g.name, 'suggested', _g.reasons, _g.signature)
    RETURNING id INTO _id;
    INSERT INTO public.source_group_members (group_id, source_id, user_id)
    SELECT _id, m, _uid FROM unnest(_g.members) AS m;
  END LOOP;

  -- A suggestion that stands keeps its row; its name and reasons follow the metadata.
  UPDATE public.source_groups g
     SET name = x.name, reasons = x.reasons, updated_at = now()
    FROM jsonb_to_recordset(_sugg) AS x(signature text, name text, reasons jsonb)
   WHERE g.user_id = _uid AND g.origin = 'suggested' AND g.signature = x.signature
     AND (g.name IS DISTINCT FROM x.name OR g.reasons IS DISTINCT FROM x.reasons);

  SELECT count(*) INTO _n FROM public.source_groups g
   WHERE g.user_id = _uid AND g.origin = 'suggested' AND g.dismissed_at IS NULL;
  RETURN _n;
END;
$$;

COMMENT ON FUNCTION public.suggest_source_groups() IS
  'MC-07. Suggests groups of the caller''s sources from metadata only (repo, folder, project, file hashes; times as a reason). Never reads a source''s text, never touches a group a builder or tool made, never brings back a dismissed one.';

REVOKE ALL ON FUNCTION public.suggest_source_groups() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.suggest_source_groups() TO authenticated, service_role;
