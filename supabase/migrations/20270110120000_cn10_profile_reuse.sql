-- =============================================================================
-- CN-10 H31: a person's most reused step, for "Step 2 used in 5 builds"
-- =============================================================================
-- One step of theirs, and in how many other posted builds it stands. A build that
-- is a rebuild of the step's build is not counted: it holds every step, and the
-- line above already says how often the person's builds were rebuilt.
--
-- Read by src/lib/profile/whereItWent.ts. Runs as the reader, so what a reader may
-- not see is not counted. It uses idx_build_nodes_source_node (SV-17).
--
-- NOT APPLIED. Written for Miles to apply. Until it is, the line is not drawn.
-- Safe to run twice.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.get_most_used_step(p_username text)
RETURNS TABLE (build_id uuid, slug text, node_id uuid, builds bigint)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$
  WITH who AS (SELECT * FROM public.profile_reader_view(p_username))
  SELECT b.id, b.slug, src.id, count(DISTINCT n.build_id)
    FROM who
    JOIN public.builds b ON b.creator_id = who.user_id AND b.status IN ('published', 'gallery') AND b.published_at IS NOT NULL
    JOIN public.build_nodes src ON src.build_id = b.id AND src.position IS NOT NULL
    JOIN public.build_nodes n ON n.source_ref ->> 'node_id' = src.id::text AND n.build_id <> b.id
    JOIN public.builds c ON c.id = n.build_id AND c.status IN ('published', 'gallery') AND c.parent_build_id IS DISTINCT FROM b.id
   GROUP BY b.id, b.slug, src.id, b.published_at, src.position
   ORDER BY count(DISTINCT n.build_id) DESC, b.published_at, src.position
   LIMIT 1
$$;

REVOKE ALL ON FUNCTION public.get_most_used_step(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_most_used_step(text) TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';
