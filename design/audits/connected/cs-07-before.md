# CS-07 plan

## Assumptions (checked on disk before any code)

- `build_comments` has no work columns, and its body check requires non-empty text. Found: the migration replaces the check with one rule per kind.
- `post_attachments` is the shape a snapshot follows (type, title, note, payload, source). Found; a suggestion's snapshot adds `was`.
- Outputs reuse `uploadEntryMedia` and `signEntryMedia` (`src/lib/openbuilds/media.ts`): the file goes under `entries/<author_id>/`. Found.
- `PieceMenu`, `PieceActionsProvider` (CS-05) and the address helpers (CS-06) exist. Found, reused.
- `numberParts` and `partText` only serve the old "Part 1" labels in `Comments.tsx`. Found; both are removed with `parts.ts`.
- CS-01's notepad key-text recipe is not on this branch's main. Not found: `KeyText` is added to `tileRecipes.tsx` and the quote tile is built from the recipes.
- The migration cannot be applied from here. It is checked on a scratch Postgres 16 only.
- `npx tsc --noEmit` checks nothing; the real check is `npx tsc -p tsconfig.app.json --noEmit`. The Map files already fail it.

## Plan

- Part 1: `supabase/migrations/20261203120000_cs07_comment_work.sql`: 9 columns, one CHECK per kind, `delete_build_comment`, `validate_build_comment`, the count trigger -> verified by `supabase/tests/cs07-comment-work.sql` on the scratch database and a text test.
- Part 2: comment box in `Comments.tsx` (Quote, Suggest an edit, Output); work is refused before the migration -> verified by `Comments.work.test.tsx`, `work.test.ts`.
- Part 3: labels "on Step 4", tiles with the piece menu, "Changed since this comment", "Suggestion" / "Used", outputs, "Comment deleted" -> verified by `Comments.work.test.tsx`.
- Part 4: counts in tile footers, session and part heads, window heads -> verified by `work.test.ts` and the head tests.
- Part 5: `?shot=comments`, tests, `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`.

## Before the migration is applied

The select falls back to the text columns, the work controls are hidden, an attached chip is kept for the old flow, and delete is the old row delete.
