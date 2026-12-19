-- =============================================================================
-- MC-08 — reading the hub from any tool
-- =============================================================================
-- Written for Miles to apply; never applied from a session. Safe to run twice. Additive: the only policies dropped
-- are this file's own, to be made again. Apply after 20261228120000_mc07_hub.sql (source_groups), which comes after
-- MC-05 (import_sources) and the MC-01 files (is_connector, connector_blocked).
--
-- A connected tool may now read the builder's Sources, when the builder turned on Read your Sources for it (decision
-- 6, design/reference/connector/README.md): off by default, per tool, every read logged where the builder sees it.
--
--   1. public.connector_may(scope): whether this request may do what a scope allows. The browser may. A connected tool
--      may when its verified token carries the scope; a token that carries none of the series' scopes (sources:,
--      drafts:, proposals:, builds:) predates MC-09 and keeps the switches' defaults, which are On for sources:write and
--      drafts:write and Off for the rest. The same rule as scopeAllows in supabase/functions/mcp/compose.ts. MC-09 adds
--      its switch table (connector_permissions) to this function.
--   2. public.source_reads: the read log. One row per list and get a connected tool makes: who (user_id, client_id,
--      tool), which read (kind), what it read (source_ids, group_id) and when (at). The columns are the walk's
--      (readRow in e2e/connector/support/connectorWorld.ts) and the page's (readHub in src/lib/build/hub.ts); id and
--      kind are added here (design/audits/mc/mc-08-before.md). The builder reads it; nobody writes it but 3.
--   3. public.log_source_read(kind, source_ids, group_id): writes one row, after checking the tool may read, and counts
--      the tool's reads in the last hour under a lock, refusing the 61st (MAX_SOURCE_READS_PER_HOUR in
--      supabase/functions/mcp/constants.ts says the same number). Each write first removes the builder's rows older
--      than 90 days (READ_LOG_DAYS): the log is kept 90 days.
--   4. public.group_sources(source_ids, group_id | name): adds the caller's sources to one of their groups, or to a new
--      group the tool names. MC-01 refuses a connected tool every write to source_groups and its members; this is the
--      one way it groups. Adding to a suggested group makes it the tool's (origin 'tool'), so MC-07's suggestion, which
--      replaces suggested groups whose members changed, leaves it alone.
--   5. Restrictive SELECT policies, so the database checks the switch again underneath the server:
--        import_sources        a connected tool sees a source only with sources:read, or when it sent it itself
--                              (MC-05's import_complete_source is invoker and reads back the row it writes);
--        source_groups,
--        source_group_members  only with sources:read;
--        source_reads          never: it is the builder's record of their tools.
--      The browser is unchanged.
--
-- WHAT THIS DOES NOT COVER. The redacted copies are objects in the private imports bucket, at
-- {user}/sources/{import}.txt, under the owner's storage policies since EX-P05. A restrictive SELECT policy there
-- would also apply to the INSERT ... RETURNING a send makes when it stores its copy, and break every send from a tool
-- without sources:read. The edge function reads a copy only through import_sources (so with the switch on); a tool
-- that guesses a path with its own token reads its own builder's copy. Raised in the pull request.
--
-- Until this is applied, every hub tool answers that reading Sources is not available yet, and the Drafts page draws
-- no reads (it probes for source_reads, MC-07).
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. What may this request do?
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.connector_may(_scope text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  WITH t AS (SELECT (SELECT auth.jwt()) AS claims),
  s AS (
    SELECT coalesce(array_agg(x), '{}') AS scopes
      FROM t, LATERAL (
        SELECT unnest(regexp_split_to_array(btrim(t.claims ->> 'scope'), '\s+'))
         WHERE jsonb_typeof(t.claims -> 'scope') = 'string'
        UNION ALL
        SELECT jsonb_array_elements_text(t.claims -> 'scopes')
         WHERE jsonb_typeof(t.claims -> 'scopes') = 'array'
      ) AS u(x)
     WHERE x ~ '^(sources|drafts|proposals|builds):'
  )
  SELECT CASE
    WHEN coalesce(t.claims ->> 'client_id', '') = '' THEN true
    WHEN cardinality(s.scopes) = 0 THEN _scope IN ('sources:write', 'drafts:write')
    ELSE _scope = ANY (s.scopes)
  END
  FROM t, s;
$$;

COMMENT ON FUNCTION public.connector_may(text) IS
  'MC-08. True for the browser; for a connected tool, whether its verified token carries the scope (a token with none of the series'' scopes keeps the defaults: sources:write and drafts:write on, the rest off). MC-09 adds the switch table.';

REVOKE ALL ON FUNCTION public.connector_may(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.connector_may(text) TO anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2. The read log
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.source_reads (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  client_id  TEXT        NOT NULL CHECK (char_length(client_id) BETWEEN 1 AND 200),
  tool       TEXT        NULL CHECK (tool IS NULL OR char_length(tool) <= 64),
  kind       TEXT        NOT NULL CHECK (kind IN ('list_my_work', 'list_sources', 'get_source')),
  source_ids UUID[]      NOT NULL DEFAULT '{}' CHECK (cardinality(source_ids) <= 200),
  group_id   UUID        NULL REFERENCES public.source_groups(id) ON DELETE SET NULL,
  at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.source_reads IS
  'MC-08. One row per read a connected tool made of its builder''s Sources, drafts and builds. Written only by log_source_read; readable by the builder; kept 90 days.';
COMMENT ON COLUMN public.source_reads.tool IS 'The OAuth client''s registered name when the auth server''s table could be read, else null. The page names a reader by its grant first.';
COMMENT ON COLUMN public.source_reads.kind IS 'Which read: list_my_work, list_sources or get_source.';
COMMENT ON COLUMN public.source_reads.source_ids IS 'The import_sources ids the read returned, the caller''s own only. Empty for a list of drafts and groups.';
COMMENT ON COLUMN public.source_reads.group_id IS 'The group the read was filtered to, or null.';

CREATE INDEX IF NOT EXISTS idx_source_reads_user_at ON public.source_reads (user_id, at DESC);
CREATE INDEX IF NOT EXISTS idx_source_reads_user_client_at ON public.source_reads (user_id, client_id, at DESC);
CREATE INDEX IF NOT EXISTS idx_source_reads_group ON public.source_reads (group_id) WHERE group_id IS NOT NULL;

ALTER TABLE public.source_reads ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.source_reads FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.source_reads TO authenticated;
GRANT ALL ON public.source_reads TO service_role;

DROP POLICY IF EXISTS "Source reads are readable by their owner" ON public.source_reads;
DROP POLICY IF EXISTS "MC-08 connected tools do not read the read log" ON public.source_reads;
DROP POLICY IF EXISTS "MC-01 connector tokens do not insert" ON public.source_reads;
DROP POLICY IF EXISTS "MC-01 connector tokens do not update" ON public.source_reads;
DROP POLICY IF EXISTS "MC-01 connector tokens do not delete" ON public.source_reads;
DROP POLICY IF EXISTS "MC-01 revoked connector tokens are refused" ON public.source_reads;

CREATE POLICY "Source reads are readable by their owner" ON public.source_reads
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY "MC-08 connected tools do not read the read log" ON public.source_reads
  AS RESTRICTIVE FOR SELECT TO authenticated USING (NOT (SELECT public.is_connector()));
-- MC-01's three and the block list, by hand, as on every table since MC-01. authenticated has no write grant at all.
CREATE POLICY "MC-01 connector tokens do not insert" ON public.source_reads
  AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (NOT (SELECT public.is_connector()));
CREATE POLICY "MC-01 connector tokens do not update" ON public.source_reads
  AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (NOT (SELECT public.is_connector())) WITH CHECK (NOT (SELECT public.is_connector()));
CREATE POLICY "MC-01 connector tokens do not delete" ON public.source_reads
  AS RESTRICTIVE FOR DELETE TO authenticated USING (NOT (SELECT public.is_connector()));
CREATE POLICY "MC-01 revoked connector tokens are refused" ON public.source_reads
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (NOT (SELECT public.connector_blocked())) WITH CHECK (NOT (SELECT public.connector_blocked()));

-- ---------------------------------------------------------------------------
-- 3. Writing a read
-- ---------------------------------------------------------------------------
-- The registered name of the calling tool, from the auth server's own table. Its shape is Supabase's and has changed
-- (client_id, then id), so each is tried and anything that fails is no name. Never from the request.
CREATE OR REPLACE FUNCTION public.connector_tool_name(_client text)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _name text;
BEGIN
  IF _client IS NULL OR _client = '' OR to_regclass('auth.oauth_clients') IS NULL THEN
    RETURN NULL;
  END IF;
  BEGIN
    EXECUTE 'SELECT client_name FROM auth.oauth_clients WHERE id::text = $1 LIMIT 1' INTO _name USING _client;
  EXCEPTION WHEN OTHERS THEN
    _name := NULL;
  END;
  IF _name IS NULL THEN
    BEGIN
      EXECUTE 'SELECT client_name FROM auth.oauth_clients WHERE client_id::text = $1 LIMIT 1' INTO _name USING _client;
    EXCEPTION WHEN OTHERS THEN
      _name := NULL;
    END;
  END IF;
  RETURN nullif(left(btrim(_name), 64), '');
END;
$$;

COMMENT ON FUNCTION public.connector_tool_name(text) IS
  'MC-08. The OAuth client''s registered name, or null. Read only by log_source_read and group_sources.';

REVOKE ALL ON FUNCTION public.connector_tool_name(text) FROM PUBLIC, anon, authenticated;

-- Answers { id, reads_this_hour, limit }. Refuses with:
--   BGBLK  the tool was disconnected        BGAUT  not signed in, or not a connected tool
--   BGSCP  the switch is off                BGARG  an unknown kind, or too many ids
--   BGCAP  the hour's reads are used; DETAIL is {"limit":60,"retry_after_seconds":n}
CREATE OR REPLACE FUNCTION public.log_source_read(_kind text, _source_ids uuid[] DEFAULT '{}', _group_id uuid DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _uid    uuid := (SELECT auth.uid());
  _client text := coalesce((SELECT auth.jwt()) ->> 'client_id', '');
  _limit  constant int := 60;          -- MAX_SOURCE_READS_PER_HOUR
  _keep   constant interval := '90 days';  -- READ_LOG_DAYS
  _count  int;
  _oldest timestamptz;
  _ids    uuid[];
  _group  uuid;
  _id     uuid;
BEGIN
  -- Not refuse_connector(): connected tools are who this function is for. MC-01's loop leaves a body that names it
  -- alone. A revoked tool is refused here, first.
  IF public.connector_blocked() THEN
    RAISE EXCEPTION 'This connection was revoked.' USING ERRCODE = 'BGBLK';
  END IF;
  IF _uid IS NULL OR _client = '' THEN
    RAISE EXCEPTION 'only a connected tool logs a read' USING ERRCODE = 'BGAUT';
  END IF;
  IF _kind IS NULL OR _kind NOT IN ('list_my_work', 'list_sources', 'get_source') THEN
    RAISE EXCEPTION 'argument out of bounds' USING ERRCODE = 'BGARG';
  END IF;
  IF cardinality(coalesce(_source_ids, '{}')) > 200 THEN
    RAISE EXCEPTION 'argument out of bounds' USING ERRCODE = 'BGARG';
  END IF;
  IF NOT (public.connector_may('sources:read')
          OR (_kind = 'list_my_work' AND cardinality(coalesce(_source_ids, '{}')) = 0 AND _group_id IS NULL
              AND public.connector_may('drafts:write'))) THEN
    RAISE EXCEPTION 'Read your Sources is off for this tool.' USING ERRCODE = 'BGSCP';
  END IF;

  -- One tool's reads are counted one at a time, so parallel reads cannot all pass the count.
  PERFORM pg_advisory_xact_lock(hashtextextended('source_reads:' || _uid::text || ':' || _client, 0));

  DELETE FROM public.source_reads WHERE user_id = _uid AND at < now() - _keep;

  SELECT count(*), min(at) INTO _count, _oldest
    FROM public.source_reads
   WHERE user_id = _uid AND client_id = _client AND at > now() - interval '1 hour';
  IF _count >= _limit THEN
    RAISE EXCEPTION 'too many reads this hour' USING ERRCODE = 'BGCAP',
      DETAIL = jsonb_build_object('limit', _limit,
        'retry_after_seconds', greatest(1, ceil(extract(epoch FROM (_oldest + interval '1 hour' - now())))::int))::text;
  END IF;

  -- Only the caller's own sources and group are written down, whatever was passed.
  SELECT coalesce(array_agg(s.id ORDER BY s.id), '{}') INTO _ids
    FROM public.import_sources s
   WHERE s.id = ANY (coalesce(_source_ids, '{}')) AND s.user_id = _uid;
  SELECT g.id INTO _group FROM public.source_groups g WHERE g.id = _group_id AND g.user_id = _uid;

  INSERT INTO public.source_reads (user_id, client_id, tool, kind, source_ids, group_id)
  VALUES (_uid, left(_client, 200), public.connector_tool_name(_client), _kind, _ids, _group)
  RETURNING id INTO _id;

  RETURN jsonb_build_object('id', _id, 'reads_this_hour', _count + 1, 'limit', _limit);
END;
$$;

COMMENT ON FUNCTION public.log_source_read(text, uuid[], uuid) IS
  'MC-08. Writes one row of the read log for the calling connected tool, after checking Read your Sources (or Compose drafts, for a list of drafts) and counting its reads in the last hour (60). Removes the caller''s rows older than 90 days. Definer.';

REVOKE ALL ON FUNCTION public.log_source_read(text, uuid[], uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.log_source_read(text, uuid[], uuid) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 4. Grouping
-- ---------------------------------------------------------------------------
-- Exactly one of _group_id (one of the caller's groups, not dismissed) and _name (a group this tool made with that
-- name is reused, case ignored; else a new one). Answers { group_id, name, created, added, already, not_found }:
-- not_found counts ids that are not the caller's kept sources. Refuses with BGBLK, BGAUT, BGSCP (a connected tool
-- without sources:read), BGARG (both or neither of the two, no ids, more than 200, an empty name) and BGNOF (no such
-- group of the caller's).
CREATE OR REPLACE FUNCTION public.group_sources(_source_ids uuid[], _group_id uuid DEFAULT NULL, _name text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _uid     uuid := (SELECT auth.uid());
  _client  text := nullif(left(coalesce((SELECT auth.jwt()) ->> 'client_id', ''), 200), '');
  _clean   text := nullif(left(btrim(regexp_replace(coalesce(_name, ''), '\s+', ' ', 'g')), 200), '');
  _group   public.source_groups%ROWTYPE;
  _created boolean := false;
  _wanted  uuid[];
  _owned   uuid[];
  _added   int;
BEGIN
  -- Not refuse_connector(): this function is how a connected tool groups its builder's sources. MC-01's loop leaves a
  -- body that names it alone. A revoked tool is refused here, first.
  IF public.connector_blocked() THEN
    RAISE EXCEPTION 'This connection was revoked.' USING ERRCODE = 'BGBLK';
  END IF;
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'not signed in' USING ERRCODE = 'BGAUT';
  END IF;
  IF NOT public.connector_may('sources:read') THEN
    RAISE EXCEPTION 'Read your Sources is off for this tool.' USING ERRCODE = 'BGSCP';
  END IF;
  IF (_group_id IS NULL) = (_name IS NULL) OR (_name IS NOT NULL AND _clean IS NULL) THEN
    RAISE EXCEPTION 'argument out of bounds' USING ERRCODE = 'BGARG';
  END IF;
  SELECT coalesce(array_agg(DISTINCT x), '{}') INTO _wanted FROM unnest(coalesce(_source_ids, '{}')) AS x WHERE x IS NOT NULL;
  IF cardinality(_wanted) = 0 OR cardinality(_wanted) > 200 THEN
    RAISE EXCEPTION 'argument out of bounds' USING ERRCODE = 'BGARG';
  END IF;

  IF _group_id IS NOT NULL THEN
    SELECT * INTO _group FROM public.source_groups
     WHERE id = _group_id AND user_id = _uid AND dismissed_at IS NULL
     FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'no such group' USING ERRCODE = 'BGNOF';
    END IF;
  ELSE
    -- One name, one group per tool: a retry, or the same name again, adds to the group it made.
    PERFORM pg_advisory_xact_lock(hashtextextended('group_sources:' || _uid::text || ':' || coalesce(_client, ''), 0));
    SELECT * INTO _group FROM public.source_groups
     WHERE user_id = _uid AND dismissed_at IS NULL AND origin = CASE WHEN _client IS NULL THEN 'builder' ELSE 'tool' END
       AND client_id IS NOT DISTINCT FROM _client AND lower(name) = lower(_clean)
     ORDER BY created_at
     LIMIT 1
     FOR UPDATE;
    IF NOT FOUND THEN
      INSERT INTO public.source_groups (user_id, name, origin, client_id)
      VALUES (_uid, _clean, CASE WHEN _client IS NULL THEN 'builder' ELSE 'tool' END, _client)
      RETURNING * INTO _group;
      _created := true;
    END IF;
  END IF;

  SELECT coalesce(array_agg(s.id), '{}') INTO _owned
    FROM public.import_sources s
   WHERE s.id = ANY (_wanted) AND s.user_id = _uid AND s.deleted_at IS NULL;

  INSERT INTO public.source_group_members (group_id, source_id, user_id)
  SELECT _group.id, x, _uid FROM unnest(_owned) AS x
  ON CONFLICT (group_id, source_id) DO NOTHING;
  GET DIAGNOSTICS _added = ROW_COUNT;

  -- A suggestion someone added to is a choice now: MC-07's suggestion replaces only groups still suggested.
  UPDATE public.source_groups
     SET origin = CASE WHEN origin = 'suggested' AND _added > 0
                       THEN CASE WHEN _client IS NULL THEN 'builder' ELSE 'tool' END ELSE origin END,
         client_id = CASE WHEN origin = 'suggested' AND _added > 0 THEN _client ELSE client_id END,
         updated_at = now()
   WHERE id = _group.id
  RETURNING * INTO _group;

  RETURN jsonb_build_object(
    'group_id', _group.id, 'name', _group.name, 'created', _created,
    'added', _added, 'already', cardinality(_owned) - _added, 'not_found', cardinality(_wanted) - cardinality(_owned));
END;
$$;

COMMENT ON FUNCTION public.group_sources(uuid[], uuid, text) IS
  'MC-08. Adds the caller''s kept sources to one of their groups, or to a group the calling tool names (reused by name). Needs sources:read for a connected tool. A suggested group added to becomes the tool''s. Definer.';

REVOKE ALL ON FUNCTION public.group_sources(uuid[], uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.group_sources(uuid[], uuid, text) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 5. The switch, checked again underneath
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "MC-08 connected tools read sources only with Read your Sources" ON public.import_sources;
CREATE POLICY "MC-08 connected tools read sources only with Read your Sources" ON public.import_sources
  AS RESTRICTIVE FOR SELECT TO authenticated
  USING (
    NOT (SELECT public.is_connector())
    OR (SELECT public.connector_may('sources:read'))
    OR client_id = (SELECT (SELECT auth.jwt()) ->> 'client_id'));

DROP POLICY IF EXISTS "MC-08 connected tools read groups only with Read your Sources" ON public.source_groups;
CREATE POLICY "MC-08 connected tools read groups only with Read your Sources" ON public.source_groups
  AS RESTRICTIVE FOR SELECT TO authenticated
  USING (NOT (SELECT public.is_connector()) OR (SELECT public.connector_may('sources:read')));

DROP POLICY IF EXISTS "MC-08 connected tools read groups only with Read your Sources" ON public.source_group_members;
CREATE POLICY "MC-08 connected tools read groups only with Read your Sources" ON public.source_group_members
  AS RESTRICTIVE FOR SELECT TO authenticated
  USING (NOT (SELECT public.is_connector()) OR (SELECT public.connector_may('sources:read')));
