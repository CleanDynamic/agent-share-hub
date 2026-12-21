-- =============================================================================
-- MC-15 — the build page's composed line
-- =============================================================================
-- Written for Miles to apply; never applied from a session. Safe to run twice. Additive: one function, nothing dropped.
-- Apply after 20261227120000_mc06_composed_drafts.sql, whose table it reads.
--
-- A build composed through the connector shows one line under its builder on /b2/:slug: "Composed with Claude from 6
-- sessions in 6 tools · prompts quoted from their sessions" (design/reference/connector/pictures/06-proposed-build-line.jpg).
-- The facts are on public.composed_drafts, which only its builder may read (MC-06). This function gives anyone who may
-- read the build the line's facts, and nothing else:
--
--   composed_by  the connected tool's name, as the send named it ("Claude"), at most 64 characters
--   sessions     the composed document's sessions, as the checker counted them (counts.sessions)
--   tools        how many distinct harnesses those sessions were made in (composed_drafts.tools)
--   rebuilt      prompts the AI wrote from memory that are still on the build: not those the builder removed
--
-- Never the sources, the values, the gaps, the secrets' kinds, the client id or anything a tool wrote beyond its name.
--
-- WHO MAY READ IT is who may read the build, as the builds policies say: a build that is not a draft and not hidden, or
-- the caller's own, or any build to an admin. A revoked connector token is refused, as MC-01 refuses it everywhere.
-- A build that was not composed, or one the caller cannot read, answers NULL: the two are not told apart.
--
-- Until this is applied the build page draws no line (src/lib/build/composedLine.ts reads a missing function as off).
-- =============================================================================

CREATE OR REPLACE FUNCTION public.composed_line(_build_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  -- Reads only; writes nothing. refuse_connector is not called: a connected tool may read what anyone may read, and
  -- connector_blocked() below refuses a revoked one.
  SELECT jsonb_build_object(
           'composed_by', d.composed_by,
           'sessions', CASE WHEN jsonb_typeof(d.counts -> 'sessions') = 'number'
                            THEN greatest((d.counts ->> 'sessions')::numeric, 0)::integer ELSE 0 END,
           'tools', cardinality(d.tools),
           'rebuilt', (SELECT count(*)::integer FROM jsonb_array_elements(d.rebuilt) r
                        WHERE coalesce(r ->> 'settled', '') <> 'removed'))
    FROM public.composed_drafts d
    JOIN public.builds b ON b.id = d.build_id
   WHERE d.build_id = _build_id
     AND NOT (SELECT public.connector_blocked())
     AND (
       (b.status <> 'draft' AND NOT b.is_hidden)
       OR b.creator_id = (SELECT auth.uid())
       OR public.is_admin((SELECT auth.uid()))
     );
$$;

COMMENT ON FUNCTION public.composed_line(uuid) IS
  'MC-15. The facts of the build page''s "Composed with" line, for a build the caller may read: the tool''s name and three counts. NULL otherwise.';

REVOKE ALL ON FUNCTION public.composed_line(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.composed_line(uuid) TO anon, authenticated, service_role;
