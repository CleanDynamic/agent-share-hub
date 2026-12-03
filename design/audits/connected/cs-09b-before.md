# CS-09b plan

## Assumptions (checked on disk before any code)

- CS-09 is **not merged**: its commits are on this branch (`claude/sharp-planck-ej66k7`), under CS-09b's. So "pull main" had nothing of CS-09 to pull; the CS-09b work sits on top of it.
- `matchNodes`, `changeSet`, `serialiseChangeSet`, `rebuildReadiness`, `isLightRebuild`, `rebuildMarks`, `publishRebuild` in `src/lib/build/rebuild.ts`. Found, as CS-09 left them.
- "The rebuild's composer" is the **legacy** composer (`ComposePage`), not the `BuildList` one (CS-09's audit found this). Pair it, Keep it as new and Restore are drawn in `NodeTree`/`CentrePanel`, and the decisions are kept on the draft's `making`.
- `building.making` is merged by `mergeMaking` (`clash.ts`), generic over unknown keys, so `making.rebuild_pairs` needs no schema change. Found.
- `build_comments` uses **`author_id`**, not `user_id`: the unique index of the prompt is on `(parent_id, author_id, rebuild_build_id)`.
- The Builds page reads `builds` directly (many client reads, no SQL function), so there is **no Builds function to patch**. Only `get_build_feed` is. See Questions.
- `src/lib/social/comments.ts` already falls back when CS-07's columns are missing (codes 42703, PGRST204, PGRST200). The CS-09b reads use the same codes.
- No composer undo exists: Restore is one write (and one reorder), but nothing in the composer undoes writes. See Differences.
- `npx tsc -p tsconfig.app.json --noEmit` is the type check.

## Plan

- Part 0: this file.
- Part 1: migration `20261204120000_cs09b_rebuilds_stored.sql` (written, never applied) and types by hand -> `cs09bMigration.test.ts`.
- Part 2: `making.rebuild_pairs`, `matchNodes(…, fixed)`, Pair it / Keep it as new / Restore -> `rebuild.test.ts`, `ComposeRebuild.test.tsx`.
- Part 3: `rebuild_first_change` and `rebuild_light` written with the post; `firstChangeLine`; one `RebuildNote` drawn on the rebuild's page, Home, the source's list, Activity and profiles -> `rebuildStored.test.ts`, `RebuildNote.test.tsx` and one test each.
- Part 4: `answers_comment_id`, the Post toggle, one reply updated on repost, drawn as the rebuild's card -> `rebuildReply.test.ts`, `RebuildReply.test.tsx`.
- Part 5: `e2e/tier2/rebuilds.spec.ts` on `fakeDb.ts`.
- Part 6: `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`, the new spec, screenshots.
