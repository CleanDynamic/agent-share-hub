# LC-02 before: attached items and outputs

Branch `claude/peaceful-bohr-203tiw` (the session's branch; the prompt names `lc-02-attached-and-outputs`), from main at `3308700` (LC-00 and LC-01 merged).

## Where a step's group is drawn, and how each labels what it holds

| Surface | File | Attached items | Outputs | LC-02 |
| --- | --- | --- | --- | --- |
| Composer List and build page List | `BuildList.tsx` (`SentWithList`, `SentWithTile`, `AttachmentTile`, `OutputTile`). The build page draws the same component with `reader` on | Heading "Sent with it", only when the step also held an output (or was a check). Each item: "Part of Step 1" on its first line | Heading "Output" only with attached items; each item: "Output" on its first line | Heading "n attached" always; no "Part of"; no "Output" on the item; "Output" (or "n outputs") heads the outputs whenever there are any |
| Tile strip in a post card | `StepStripTiles.tsx`, counts from `postCardModel.ts` `groupCounts` | "2 sent with it" | "1 output" | "2 attached"; the output count stays (the strip draws no output) |
| Map tile in the composer's Map | `BuildList.tsx` `useMapGroupCounts` | "2 sent with it" | "1 output" | "2 attached"; "1 output" stays (the map draws none) |
| Map visualiser | `MomentMap.tsx` `MapTile` (draws its outputs as tabs and "Made" chips, its attached items as "With" chips) | counted in the tile foot by `useMapGroupCounts` | counted in the foot | "2 attached"; the output count goes, because the tile draws the output beside it (`SaidAbove.outputsShown`) |
| Step window | `PartWindow.tsx`, `FullPromptWindow.tsx` | section "Part of Step n" for a tile that is open on its own | not drawn here | unchanged: this is outside its step (R2) |
| Post attachment, comment quote, `PieceView` | `attach.ts`, `attachLabels.ts`, `commentPieces.ts`, `PieceView.tsx` | note "Part of Step n" | none | unchanged (R2) |
| Older reader row | `BuildSteps.tsx` `SentWithTile` ("Attached to Step n") | its own text | none | not on the List path; untouched |

## Measures (c1-inputs, 1440 wide, Dusk)

Today, from `c1-inputs-today.jpg` and the live page before the change:

| | attached item with description (1.2) | attached item, no description (1.4) | output item (1.5) |
| --- | --- | --- | --- |
| padding | 12 | 12 | 12 |
| drag slot | 16 | 16 | none |
| number left edge | 116 | 116 | 92 |
| title left edge | 92 (under the number) | 92 | 92 |
| height | 105 | 75 | 69 |

The number sat on its own line with "Part of Step 1", the title under it, so a description lined up with neither the number nor the title consistently, and an output's number sat 24px left of an attached item's.

After (live page, same fixture): every item has number left 116 and title left 155; an item with no description (1.4) and the output item (1.5) are both 45 tall.

## Decisions taken in this prompt

- The "n attached" heading shows whenever an item is attached, not only when the step also held an output. The old rule (a heading only to separate two groups) cannot hold once the heading is the count.
- The "Output" heading shows whenever the step made one, for the same reason: the item no longer says "Output" itself, so the heading must always be there.
- A dataset keeps its role word ("Dataset · Examples · tickets.csv"): it is a fact no other line on the screen says.
- Code sent with a step still says "Sent with Step n" in its own type line (`typeLineOf`). That is a different line from "Part of Step n" and is LC-04's to look at.
