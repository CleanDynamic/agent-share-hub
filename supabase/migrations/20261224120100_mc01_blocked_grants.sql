-- MC-01 Part 2: the block list. A revoked connection stops at once, not when its last token expires.
--
-- Revoking a connected tool (Settings, Apps; MC-07's Disconnect on Drafts) deletes that tool's refresh tokens, but an
-- access token it already holds is checked against the signing keys alone and keeps working until it expires, up to
-- an hour (design/audits/mc/mc-01-before.md). So the site also writes one row here, and every route a connector
-- token can reach asks public.connector_blocked() first: every table with row level security (a restrictive policy
-- for every command, reads included), storage.objects, and /connect itself.
--
-- A row blocks the tokens that tool was issued BEFORE blocked_at. A token issued after it comes from the builder
-- connecting the tool again, through the consent screen, and works. So a block never needs deleting, and nothing
-- here deletes one. client_id '*' blocks every connected tool of that builder, for an emergency.
--
-- Only the browser writes here: a connector token is refused by Part 1's policies, so a tool cannot lift its own block.
-- connector_blocked() is SECURITY DEFINER so the policies on this table can call it without calling themselves.
--
-- Written for Miles to apply, after 20261224120000_mc01_connector_writes.sql. Safe to run twice.

CREATE TABLE IF NOT EXISTS public.blocked_grants (
  user_id    uuid        NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  client_id  text        NOT NULL CHECK (char_length(client_id) BETWEEN 1 AND 255),
  blocked_at timestamptz NOT NULL DEFAULT now(),
  reason     text        CHECK (reason IS NULL OR char_length(reason) <= 200),
  PRIMARY KEY (user_id, client_id)
);

COMMENT ON TABLE public.blocked_grants IS
  'MC-01. Connected tools a builder revoked. Tokens issued to that client before blocked_at are refused everywhere; client_id ''*'' means every tool.';

ALTER TABLE public.blocked_grants ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.blocked_grants FROM anon;
GRANT SELECT, INSERT, UPDATE ON public.blocked_grants TO authenticated;
GRANT ALL ON public.blocked_grants TO service_role;

DROP POLICY IF EXISTS "Builders read their own blocks" ON public.blocked_grants;
DROP POLICY IF EXISTS "Builders block their own tools" ON public.blocked_grants;
DROP POLICY IF EXISTS "Builders block their own tools again" ON public.blocked_grants;

CREATE POLICY "Builders read their own blocks" ON public.blocked_grants
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "Builders block their own tools" ON public.blocked_grants
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()) AND NOT (SELECT public.is_connector()));

-- Blocking a tool again moves blocked_at forward (an upsert), which also refuses tokens issued since the last block.
CREATE POLICY "Builders block their own tools again" ON public.blocked_grants
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()) AND NOT (SELECT public.is_connector()))
  WITH CHECK (user_id = (SELECT auth.uid()) AND NOT (SELECT public.is_connector()));

-- What the site calls when a builder revokes a tool: block it from now, by the database's clock, never the browser's.
-- Invoker, so the policies above decide: only the builder, only from the browser.
CREATE OR REPLACE FUNCTION public.block_connector(_client_id text, _reason text DEFAULT 'revoked')
RETURNS void
LANGUAGE sql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $$
  INSERT INTO public.blocked_grants AS g (user_id, client_id, blocked_at, reason)
  VALUES ((SELECT auth.uid()), _client_id, now(), _reason)
  ON CONFLICT (user_id, client_id) DO UPDATE SET blocked_at = excluded.blocked_at, reason = excluded.reason;
$$;

COMMENT ON FUNCTION public.block_connector(text, text) IS
  'MC-01. Refuse every token this client was issued until now. Called by the site before it revokes the grant.';

REVOKE ALL ON FUNCTION public.block_connector(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.block_connector(text, text) TO authenticated, service_role;

-- Is this request a connected tool whose connection was revoked after its token was issued?
CREATE OR REPLACE FUNCTION public.connector_blocked()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  WITH t AS (
    SELECT (SELECT auth.jwt()) AS claims, (SELECT auth.uid()) AS uid
  )
  SELECT CASE
    WHEN coalesce(t.claims ->> 'client_id', '') = '' THEN false
    ELSE EXISTS (
      SELECT 1
        FROM public.blocked_grants g
       WHERE g.user_id = t.uid
         AND g.client_id IN (t.claims ->> 'client_id', '*')
         AND extract(epoch FROM g.blocked_at) >= CASE
               WHEN (t.claims ->> 'iat') ~ '^[0-9]+(\.[0-9]+)?$' THEN (t.claims ->> 'iat')::numeric
               ELSE 0  -- no readable issue time: treat it as issued before every block
             END
    )
  END
  FROM t;
$$;

COMMENT ON FUNCTION public.connector_blocked() IS
  'MC-01. True when the caller is a connected tool whose connection the builder revoked after this token was issued. Reads only the caller''s own rows.';

REVOKE ALL ON FUNCTION public.connector_blocked() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.connector_blocked() TO anon, authenticated, service_role;

-- Every table with row level security, for every command: a blocked token is refused.
DO $$
DECLARE
  _t record;
BEGIN
  FOR _t IN
    SELECT c.relname
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public'
       AND c.relkind IN ('r', 'p')
       AND c.relrowsecurity
     ORDER BY c.relname
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "MC-01 revoked connector tokens are refused" ON public.%I', _t.relname);
    EXECUTE format(
      'CREATE POLICY "MC-01 revoked connector tokens are refused" ON public.%I AS RESTRICTIVE FOR ALL TO authenticated '
      'USING (NOT (SELECT public.connector_blocked())) WITH CHECK (NOT (SELECT public.connector_blocked()))', _t.relname);
  END LOOP;
END;
$$;

DROP POLICY IF EXISTS "MC-01 revoked connector tokens are refused" ON storage.objects;
CREATE POLICY "MC-01 revoked connector tokens are refused" ON storage.objects
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (NOT (SELECT public.connector_blocked()))
  WITH CHECK (NOT (SELECT public.connector_blocked()));
