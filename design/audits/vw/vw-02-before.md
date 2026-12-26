# VW-02 before

The suggestion viewer. The prompt is `design/prompts/vw-series/VW-02-suggestions.md`; the measures are `SUGGESTION` in `viewerRecipe.ts`.

## Assumptions

| The prompt says | Found |
| --- | --- |
| VW-01 has merged: one panel, one phone block, one growing comment box | Yes: `ViewerPanel`, `ViewerBlock` (with a `decision` slot in place of the pills) and `GrowingCommentBox`. The phone's `CommentBox` cannot post a reply yet: it has no parent |
| `versionsOf` | `src/lib/build/useThis.ts`. Takes the comment and the live node. "two" when the step is as it was, "three" when it changed. Gives `was`, `suggestion`, `now`, `marked` (the suggestion against `was`), `markedNow` (the step now against `was`; null for two) and `merged` |
| `choicesOf` | Two versions: `use`. Three: `both` when the edits merge, then `only`, then `mine` |
| `resultOf` | What the step will hold. `mine` is null: nothing is written |
| `mergeWords` | Merges the words, the model and the tool; null when any of the three meet |
| `creditPayload` | "Suggested by @who" on the step: the comment, its author and the time |
| What Use this does today | From a comment, `Comments` goes to `/compose/<build>?use=<comment>`. There `useUseThis` draws `UseThisPanel` with the versions and one button per choice. A choice writes one history step through `track`, so Undo puts it back, then marks the suggestion used. Keep mine writes nothing and closes. **The address carries no choice**, so a choice made in the viewer has to be carried there |
| `USE_THIS_COPY` has "Step n changed after @who suggested this." | Only a longer line, for the composer's panel: "... so all three are shown. Pick one, or edit." The short line, "Keep my later edit", "Current" and "Suggested" are not in it |
| A suggestion's tile in a comment is pressed to open it | Yes: `WorkTile`, through `PieceView opens`. Since ST-04 it opens the step viewer on the step |
| A step's "1 suggestion" is pressed to open it | **No.** It is plain words in the count row (`StepReach.tsx`). Only new comments, posts and rebuilds are links there |
| Part 4: Priya's suggestion says it changed since, and its step did not | Yes. The fixture's snapshot keeps only the words. `readSnapshot` turns the missing title into `null`, and `groupChanges` compares that with the live step's title, so any step with a title reads as changed. Every snapshot the site writes (`commentPieces.ts`, `suggestionSnapshot`) keeps the title, so a posted suggestion is not affected |
| A suggestion can change more than words | Yes (SW-03a): it can add and take out tiles. The composer's panel then asks Take or Leave for each, which three buttons cannot say |
| The walk finds the next arrow by `[data-viewer-next]` | The arrow has no such name yet |

## Plan

- Part 1: the items (`src/lib/build/suggestionViewer.ts`), the two versions, the viewer in both frames, and the two ways in (a comment's tile, a step's count) -> verified by: `suggestionViewer.test.ts`, `vw02.suggestion.test.tsx`, the suggestion walk.
- Part 2: the bar on the desktop and the decision on the phone; the choice carried to the composer in the history entry's state, never in the address, and applied by `useUseThis` -> verified by: `vw02.suggestion.test.tsx`, `vw02CarriedChoice.test.tsx`, the walk.
- Part 3: the panel's words and actions; `Comments` scoped to one comment's replies; the phone's box posting a reply -> verified by: `vw02.suggestion.test.tsx`, `panels.spec.ts`.
- Part 4: a snapshot that kept no title is compared on what it kept -> verified by: `groupSnapshot.test.ts`, `useThis.test.ts`, the walk's two-version frame.
