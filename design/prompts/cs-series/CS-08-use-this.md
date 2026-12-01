# CS-08 · Use this: taking a suggestion

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** After CS-07 has merged and its migration has been applied by Miles. If `build_comments.used_at` is not in `src/integrations/supabase/types.ts`, stop after Part 0 and report. Read the README (Decisions 4, 5, 6) and `CONNECTIVITY.md` section 5. Look at the top of `05-use-this-and-rebuild.png`. Pull main. Branch `cs-08-use-this`. Open one pull request titled `CS-08 use this`. **This prompt may write a migration and does not apply it.**

## Part 0: plan

The README's audit file and plan. Read `matchNodes` and `changeSet` in `src/lib/build/rebuild.ts`.

## Part 1: Use this opens the composer

Use this (shown to the builder only) opens the builder's build in the composer with the suggested piece beside their own, paired by `matchNodes`.

- If the piece has not changed since the suggestion, the composer shows two versions: "Step 4 now" and "@kofi's suggestion", each as the composer's tile with the notepad layer and the changes marked.
- If it has changed, three versions: as it was when suggested (the snapshot), the suggestion, and as it is now. Buttons: "Use the suggestion and keep my later edit" (when the two edits touch different words), "Use the suggestion only", "Keep mine". Nothing is overwritten silently. The choice is one composer edit and can be undone like any other.

## Part 2: credit

When the builder posts the edit:

- The step's payload gains `credit: { kind: "suggestion", by: <user id>, handle, comment_id, used_at }` (or the nearest field the payload already has for credit; check `graph.ts` and report). Credit is stored on the build, so deleting the comment later never removes it.
- The comment's `used_at` and `used_by` are set through a function the builder may call (add it to a migration file if CS-07's doesn't cover it; written, not applied).
- The step's window (CS-04) shows "Suggested by @kofi · used 2 Dec"; the tile shows "1 suggestion used" in its footer and nothing more.
- The suggester is told (CS-11 adds the kind; until then, no notification).

## Part 3: check

Dev page states for two and three versions. Tests: pairing, the three-way choice, credit persists after the comment is deleted. `npm test`, `npm run lint`, `npx tsc --noEmit`.
