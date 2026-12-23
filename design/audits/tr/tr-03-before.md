# TR-03 plan

Checked on main with TR-02 merged into it. It follows TR-00 items 5 to 8 (`tr-00-before.md`).

## Assumptions

- An address is a node id (`#node-<id>`), so a piece that moved inside a step keeps the address it had. Nothing stored changes.
- TR-02 draws each made piece inside its step as a row: its number, kind and name. This prompt makes that row the full card.
- "Used in" stays at the right of the card's head. TR-04 moves it to the foot.
- The windows of a command and a text are plain here: their words, their facts and their output. TR-05 and TR-06 give them their sections.

## What missed a made piece

| Place | What it did |
| --- | --- |
| `BuildList.tsx` `OutputTile` | No menu, no count, no window, no `#node-<id>` target |
| `BuildSteps.tsx` `sessionHolding`, `revealStep`, the address effect | Knew only steps and what was sent with them, so an address to 5.4 opened no session |
| `ReaderDetails.tsx` `find` | Said "Select a step" for a made piece |
| `findIndex.ts` | Read no made piece, and no command output |
| `PieceView.tsx`, `pieceSlice.ts`, `savedPiece.ts` | A quote, a post or a Library item of a made piece drew nothing, or a numbered card |
| `commentPieces.ts` | A comment's copy kept a made piece's name alone; a session's copy left it out |
| `postCardModel.ts`, `postModel.ts`, `attachLabels.ts`, `stepNumbers.ts`, `tileEdits.ts` | Each joined "Step 4.2" and the kind by itself |

## Plan

- One value carries the piece: `GroupOutput.step`, filled by `madeOutputs` (`placement.ts`). Every page that draws the List gets the full card from it.
- One function says where a piece is: `placeNameOf` (`stepGroups.ts`), "4.2 · Code · Step 4".
- Part 1 -> `tr03.test.tsx`, `BuildList.nest.test.tsx`.
- Part 2 -> `tr03.test.tsx`, the walk's TR-03 step.
- Part 3 -> `tr03.test.tsx`, `stepNumbers.test.ts`, `sw03aAttach.test.ts`.
- Part 4 -> the walk, and the pictures in `tr-03/`.
