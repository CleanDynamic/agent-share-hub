-- =============================================================================
-- MC-09 — what a connected tool may do
-- =============================================================================
-- Written for Miles to apply; never applied from a session. Safe to run twice. Additive: the only policies and
-- triggers dropped are this file's own, to be made again. Apply after 20261229120000_mc08_reading_the_hub.sql
-- (connector_may), which comes after the MC-01, MC-02, MC-05, MC-06 and MC-07 files.
--
-- The builder chooses, per connected tool, what it may do: four switches (design/reference/connector/README.md,
-- Permissions). They are set on the consent screen when the tool connects and on Drafts, Manage, at any time after.
--
--   1. public.connector_permissions: one row per builder and tool, the four switches and when they last changed. The
--      columns are the walk's (hubSeed in e2e/connector/support/connectorWorld.ts) and the page's (readHub and
--      setPermission in src/lib/build/hub.ts), plus updated_at (design/audits/mc/mc-09-before.md). No row means the
--      defaults: Send to your Sources on, Compose drafts on, Read your Sources off, Prepare posts and replies off.
--      The builder's own, in the browser. A connected tool can neither read nor write it: a tool never grants itself
--      a switch.
--   2. public.connector_switch_on(scope): whether the caller's switch for that scope is on, read for the caller's own
--      verified client_id. Definer, because a tool cannot select the table.
--   3. public.connector_switches(): the caller's four switches, defaults filled in. The server reads it on every tool
--      call (supabase/functions/mcp/switches.ts), so a switch turned off takes effect on the next call.
--   4. public.connector_may(scope), MC-08's, now with the switch: for a connected tool, the switch must be on, and a
--      token that carries the series' scopes must carry this one. A token that carries none of them is decided by the
--      switch alone (the server may refuse it outright: MCP_REQUIRE_SCOPES). MC-08's policies and functions read it,
--      so Read your Sources follows the switch underneath the server.
--   5. Triggers that refuse a connected tool's write when its switch is off, underneath the server too:
--        import_sessions insert, import_chunks insert          Send to your Sources (sources:write)
--        composed_drafts insert and update, draft_files insert Compose drafts (drafts:write)
--      The browser is never stopped by a switch. Each refusal is SQLSTATE BGSWT with the switch's scope in DETAIL.
--
-- Until this is applied, every tool keeps the defaults, the switches on Drafts, Manage are shown and cannot be
-- changed, and the consent screen shows them as information.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. The switches
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.connector_permissions (
  user_id         UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  client_id       TEXT        NOT NULL CHECK (char_length(client_id) BETWEEN 1 AND 200),
  sources_write   BOOLEAN     NOT NULL DEFAULT true,
  drafts_write    BOOLEAN     NOT NULL DEFAULT true,
  sources_read    BOOLEAN     NOT NULL DEFAULT false,
  proposals_write BOOLEAN     NOT NULL DEFAULT false,
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, client_id)
);

COMMENT ON TABLE public.connector_permissions IS
  'MC-09. What each connected tool may do, per builder: the four switches on Connect, the consent screen and Drafts, Manage. No row is the defaults. The builder''s own; a connected tool can neither read nor write it.';
COMMENT ON COLUMN public.connector_permissions.client_id IS 'The OAuth client id, as auth.jwt() ->> ''client_id'' carries it.';
COMMENT ON COLUMN public.connector_permissions.sources_write IS 'Send to your Sources (sources:write). Default on.';
COMMENT ON COLUMN public.connector_permissions.drafts_write IS 'Compose drafts (drafts:write). Default on.';
COMMENT ON COLUMN public.connector_permissions.sources_read IS 'Read your Sources (sources:read). Default off.';
COMMENT ON COLUMN public.connector_permissions.proposals_write IS 'Prepare posts and replies (proposals:write). Default off.';
COMMENT ON COLUMN public.connector_permissions.updated_at IS 'When the builder last changed a switch.';

ALTER TABLE public.connector_permissions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.connector_permissions FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.connector_permissions TO authenticated;
GRANT ALL ON public.connector_permissions TO service_role;

DROP POLICY IF EXISTS "Connector permissions are their owner's" ON public.connector_permissions;
DROP POLICY IF EXISTS "MC-09 connected tools do not read the switches" ON public.connector_permissions;
DROP POLICY IF EXISTS "MC-01 connector tokens do not insert" ON public.connector_permissions;
DROP POLICY IF EXISTS "MC-01 connector tokens do not update" ON public.connector_permissions;
DROP POLICY IF EXISTS "MC-01 connector tokens do not delete" ON public.connector_permissions;
DROP POLICY IF EXISTS "MC-01 revoked connector tokens are refused" ON public.connector_permissions;

CREATE POLICY "Connector permissions are their owner's" ON public.connector_permissions
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "MC-09 connected tools do not read the switches" ON public.connector_permissions
  AS RESTRICTIVE FOR SELECT TO authenticated USING (NOT (SELECT public.is_connector()));
-- MC-01's three and the block list, by hand, as on every table since MC-01.
CREATE POLICY "MC-01 connector tokens do not insert" ON public.connector_permissions
  AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (NOT (SELECT public.is_connector()));
CREATE POLICY "MC-01 connector tokens do not update" ON public.connector_permissions
  AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (NOT (SELECT public.is_connector())) WITH CHECK (NOT (SELECT public.is_connector()));
CREATE POLICY "MC-01 connector tokens do not delete" ON public.connector_permissions
  AS RESTRICTIVE FOR DELETE TO authenticated USING (NOT (SELECT public.is_connector()));
CREATE POLICY "MC-01 revoked connector tokens are refused" ON public.connector_permissions
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (NOT (SELECT public.connector_blocked())) WITH CHECK (NOT (SELECT public.connector_blocked()));

-- ---------------------------------------------------------------------------
-- 2. One switch, for the caller's own tool
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.connector_switch_on(_scope text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  WITH me AS (
    SELECT (SELECT auth.uid()) AS uid, coalesce((SELECT auth.jwt()) ->> 'client_id', '') AS client
  ),
  row_ AS (
    SELECT p.sources_write, p.drafts_write, p.sources_read, p.proposals_write
      FROM public.connector_permissions p, me
     WHERE p.user_id = me.uid AND p.client_id = me.client
  )
  SELECT CASE _scope
    WHEN 'sources:write'   THEN coalesce((SELECT sources_write FROM row_), true)
    WHEN 'drafts:write'    THEN coalesce((SELECT drafts_write FROM row_), true)
    WHEN 'sources:read'    THEN coalesce((SELECT sources_read FROM row_), false)
    WHEN 'proposals:write' THEN coalesce((SELECT proposals_write FROM row_), false)
    WHEN 'builds:read'     THEN true  -- public reading needs no switch: it reads only what anyone can see
    ELSE false
  END;
$$;

COMMENT ON FUNCTION public.connector_switch_on(text) IS
  'MC-09. Whether the caller''s switch for this scope is on, for the caller''s own verified client_id; the defaults when the builder has set none. builds:read needs no switch; an unknown scope is off.';

REVOKE ALL ON FUNCTION public.connector_switch_on(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.connector_switch_on(text) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 3. All four, for the server
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.connector_switches()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'sources_write',   public.connector_switch_on('sources:write'),
    'drafts_write',    public.connector_switch_on('drafts:write'),
    'sources_read',    public.connector_switch_on('sources:read'),
    'proposals_write', public.connector_switch_on('proposals:write')
  );
$$;

COMMENT ON FUNCTION public.connector_switches() IS
  'MC-09. The caller''s four switches for its own tool, defaults filled in. The MCP server reads it on every tool call.';

REVOKE ALL ON FUNCTION public.connector_switches() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.connector_switches() TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 4. connector_may, with the switch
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
    WHEN NOT public.connector_switch_on(_scope) THEN false
    WHEN cardinality(s.scopes) = 0 THEN true
    ELSE _scope = ANY (s.scopes)
  END
  FROM t, s;
$$;

COMMENT ON FUNCTION public.connector_may(text) IS
  'MC-08, with MC-09''s switch. True for the browser; for a connected tool, its builder''s switch for the scope must be on (connector_permissions, else the defaults), and a token that carries the series'' scopes must carry this one.';

REVOKE ALL ON FUNCTION public.connector_may(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.connector_may(text) TO anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 5. Writes under a switch
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.refuse_switched_off()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  _scope text := TG_ARGV[0];
BEGIN
  IF NOT public.connector_may(_scope) THEN
    RAISE EXCEPTION 'This switch is off for this tool.'
      USING ERRCODE = 'BGSWT', DETAIL = jsonb_build_object('scope', _scope)::text;
  END IF;
  RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.refuse_switched_off() IS
  'MC-09. Refuses a connected tool''s write when its switch for the scope named by the trigger is off. The browser always passes.';

REVOKE ALL ON FUNCTION public.refuse_switched_off() FROM PUBLIC, anon;

DROP TRIGGER IF EXISTS mc09_send_switch ON public.import_sessions;
CREATE TRIGGER mc09_send_switch BEFORE INSERT ON public.import_sessions
  FOR EACH ROW EXECUTE FUNCTION public.refuse_switched_off('sources:write');

DROP TRIGGER IF EXISTS mc09_send_switch ON public.import_chunks;
CREATE TRIGGER mc09_send_switch BEFORE INSERT ON public.import_chunks
  FOR EACH ROW EXECUTE FUNCTION public.refuse_switched_off('sources:write');

DROP TRIGGER IF EXISTS mc09_compose_switch ON public.composed_drafts;
CREATE TRIGGER mc09_compose_switch BEFORE INSERT OR UPDATE ON public.composed_drafts
  FOR EACH ROW EXECUTE FUNCTION public.refuse_switched_off('drafts:write');

DROP TRIGGER IF EXISTS mc09_compose_switch ON public.draft_files;
CREATE TRIGGER mc09_compose_switch BEFORE INSERT ON public.draft_files
  FOR EACH ROW EXECUTE FUNCTION public.refuse_switched_off('drafts:write');
