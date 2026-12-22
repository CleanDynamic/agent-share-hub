-- =============================================================================
-- TR-02: count steps again where a step's outputs were counted as steps
-- =============================================================================
-- `builds.step_count` (SV-23) is the number of steps the composer numbers. A
-- made file, and code its prompt says it wrote, used to be a step of its own;
-- the tile rule makes it an output inside its step, so those builds hold a
-- number that is now too high.
--
-- This clears the count of those builds only. The app counts a build again the
-- next time it is saved, and the admin's count page (src/lib/build/backfillCounts.ts,
-- which reads `step_count is null`) counts all of them at once. Nothing is
-- worked out here: the numbering has one home, `stepAndOutputCounts`, and a
-- second one in SQL would drift from it.
--
-- NOT APPLIED. Written for Miles to apply, then open the admin's count page and
-- press its button. Until then the Builds table shows the old number for these
-- builds; every other page counts from the nodes and is right. Between the two,
-- these builds show no step count and a "steps" filter leaves them out. Safe to
-- run twice before the recount; after it, running it again only means counting
-- again.
-- =============================================================================

-- A recount is not an edit: `updated_at` stays as it was.
ALTER TABLE public.builds DISABLE TRIGGER trg_builds_updated_at;

UPDATE public.builds AS b
   SET step_count = NULL
 WHERE b.step_count IS NOT NULL
   AND EXISTS (
     SELECT 1
       FROM public.build_nodes AS made
      WHERE made.build_id = b.id
        AND made.parent_id IS NULL
        AND (
          -- A made file that was also drawn as a step.
          (made.type = 'document' AND made.payload ->> 'step' = 'true' AND EXISTS (
            SELECT 1
              FROM public.build_nodes AS maker
             WHERE maker.build_id = b.id
               AND maker.parent_id IS NULL
               AND maker.id::text = made.payload ->> 'made_by'))
          -- Code with no `made_by` that says the AI wrote it: the prompt above it may be what made it.
          OR (made.type = 'code' AND made.payload ->> 'made_by' IS NULL AND made.payload ->> 'changed_after' IS NOT NULL AND made.payload ->> 'changed_after' <> 'unsure')
        )
   );

ALTER TABLE public.builds ENABLE TRIGGER trg_builds_updated_at;
