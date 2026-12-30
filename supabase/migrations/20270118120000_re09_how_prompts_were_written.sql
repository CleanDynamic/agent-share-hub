-- =============================================================================
-- RE-09: the build page's line says how the prompts were written
-- =============================================================================
-- NOT APPLIED. For Miles, after 20270103120000_mc15_composed_line.sql, whose function it replaces with the same arguments, the
-- same readers and the same facts, and three more. Safe to run twice. Nothing is dropped and nothing is written.
--
--   approach         how the build was made: 'from_output' when from the finished project, else what the document said, else null
--   written_prompts  prompts an AI wrote from the finished project, still on the build
--   quoted_prompts   prompts quoted from what the builder sent, still on the build
--
-- Neither counts a prompt whose words the builder changed since: the composer puts `edited` beside where its text came from
-- (src/lib/build/promptWords.ts). The node's `sha` isn't used for this, because it covers the whole step: a reply or a model
-- added by the builder would take a written prompt out of the count, and the line would then say less than is true.
--
-- What it was read from, how many details there are and that there is a breakdown at all are not here, and stay the builder's.
--
-- Until this is applied the line ends after the tool's name (src/lib/build/composedLine.ts).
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
                        WHERE coalesce(r ->> 'settled', '') <> 'removed'),
           'approach', d."values" ->> 'approach',
           'written_prompts', p.written,
           'quoted_prompts', p.quoted)
    FROM public.composed_drafts d
    JOIN public.builds b ON b.id = d.build_id
    CROSS JOIN LATERAL (
      SELECT count(*) FILTER (WHERE n.source_ref #>> '{composed,values,text,source}' = 'written_from_output')::integer AS written,
             count(*) FILTER (WHERE n.source_ref #>> '{composed,values,text,source}' = 'quoted')::integer AS quoted
        FROM public.build_nodes n
       WHERE n.build_id = d.build_id AND n.type = 'prompt'
         AND NOT coalesce((n.source_ref #> '{composed,edited}') = 'true'::jsonb, false)
         AND n.source_ref ->> 'node_id' IS NULL
    ) p
   WHERE d.build_id = _build_id
     AND NOT (SELECT public.connector_blocked())
     AND (
       (b.status <> 'draft' AND NOT b.is_hidden)
       OR b.creator_id = (SELECT auth.uid())
       OR public.is_admin((SELECT auth.uid()))
     );
$$;

COMMENT ON FUNCTION public.composed_line(uuid) IS
  'MC-15, RE-09. The facts of the build page''s "Composed with" line, for a build the caller may read: the tool''s name, how the build was made and counts. NULL otherwise.';

REVOKE ALL ON FUNCTION public.composed_line(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.composed_line(uuid) TO anon, authenticated, service_role;
