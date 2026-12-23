-- TR-02 Part 3: stored step counts that were worked out before a step's outputs moved inside it.
--
-- builds.step_count is the number of numbered steps, written by the composer (SV-23) and by the admin backfill, from the app's own
-- count (src/lib/build/stepAndOutputCounts.ts). Under the tile rule a piece a step made is not a step. Two shapes were counted as one:
--   1. a File tile (payload.step = true) that says which step made it (payload.made_by);
--   2. code with no payload.made_by whose own record can say which prompt wrote it: the transcript turn it was read from
--      (source_ref.session_id and source_ref.index), or "What did you ask?" (payload.ask).
--
-- This does not work the new number out in SQL: whether a piece is inside a step is decided by the app (makersOf in
-- src/lib/build/graph.ts), and a second copy of that rule here could disagree with the page. It sets step_count back to NULL, "not
-- counted yet", for the builds that hold one of those shapes. The admin backfill (src/lib/build/backfillCounts.ts, "every build whose
-- step_count is null") then counts them again with the app's function. RUN THE BACKFILL STRAIGHT AFTER THIS: until it has run, those
-- builds show no step count in the Builds table and a Steps range filter leaves them out. A build saved in the composer is counted
-- again on its own.
--
-- updated_at is not touched: the updated_at trigger is switched off for this one statement and on again, so no build looks changed by
-- its maker (as 20261231120000_cl04_facets_moved_values.sql does).
--
-- Correct in both worlds: with no step_count column (SV-23 not applied) there is nothing stored to correct and it does nothing.
-- Idempotent: a build already at NULL is not written again. Running it again after the backfill clears the same builds again, which
-- the backfill then recounts to the same numbers.
--
-- EXPLAIN (ANALYZE, BUFFERS) to run once applied:
--   SELECT b.id FROM public.builds b WHERE b.step_count IS NOT NULL AND EXISTS (SELECT 1 FROM public.build_nodes n WHERE n.build_id = b.id
--     AND n.parent_id IS NULL AND n.position IS NOT NULL AND n.type IN ('document', 'code'));
--   SHOULD SHOW: the inner side read through an index on build_nodes(build_id), not a Seq Scan per build. It is a one-off.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'builds' AND column_name = 'step_count'
  ) THEN
    RAISE NOTICE 'TR-02: builds.step_count is not there; nothing to recount.';
    RETURN;
  END IF;

  ALTER TABLE public.builds DISABLE TRIGGER trg_builds_updated_at;

  EXECUTE $sql$
    UPDATE public.builds b
    SET step_count = NULL
    WHERE b.step_count IS NOT NULL
      AND EXISTS (
        SELECT 1
        FROM public.build_nodes n
        WHERE n.build_id = b.id
          AND n.parent_id IS NULL
          AND n.position IS NOT NULL
          AND (
            (
              n.type = 'document'
              AND n.payload->'step' = 'true'::jsonb
              AND btrim(COALESCE(n.payload->>'made_by', '')) <> ''
            )
            OR (
              n.type = 'code'
              AND btrim(COALESCE(n.payload->>'made_by', '')) = ''
              AND (
                btrim(COALESCE(n.payload->>'ask', '')) <> ''
                OR (n.source_ref->>'session_id' IS NOT NULL AND n.source_ref->>'index' IS NOT NULL)
              )
            )
          )
      )
  $sql$;

  ALTER TABLE public.builds ENABLE TRIGGER trg_builds_updated_at;
END $$;
