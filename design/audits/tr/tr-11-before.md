# TR-11 plan

Follows TR-10 on the same branch.

## Assumptions

- `FullPromptWindow`'s phone sheet is the pattern: Back and Next at its foot. `PartWindow` draws every other piece's window, so it gets the same two.
- "A compact contents control" grows from the one that is there: `SessionJump` (CA-14 P6), the sessions menu on a phone and the row of session chips on a computer.
- A phone's tile has no Open link: the whole tile opens its window (Prompt 23). Pictures 13 and 14 draw the link; that decision is not reopened here.

## What it was

| Place | What it did |
| --- | --- |
| The step header at 390 | Already stacked: number and kind, then the title |
| A piece's menu at 390 | Always shown, 44 across, but hanging below the line it belongs to |
| A step's inputs at 390 | Every one listed, however many |
| A piece's window at 390 | The sheet, with no way to the next piece |
| The sessions menu and chips | Sessions only |
| An address inside a folded session | Opened its part and session (TR-03) |

## Plan

1. `StepInputs.tsx`: three inputs, then "3 more inputs". The menu on the kind's line. Back and Next in `PartWindow`.
2. `SessionJump`: each session's steps under it; a step goes where its address goes. On a computer it is "Contents", before the chips.
3. `tr11.test.tsx`, two steps of the walk, pictures at the four widths.

## Report

### Done

- Part 1: past three inputs a phone shows "3 more inputs"; pressing it draws the rest and moves to the first of them. A piece's menu stands on its kind's line. A piece's window has Back and Next at its foot, through the pieces of the step and on to the next step; when it has actions of its own they are on the line above. A workflow opens on its node list.
- Part 2: Contents lists every session and its steps. Choosing a step opens the part and session it is in and brings it into view.
- Part 3: at 1440, 1180, 900 and 390 the page never scrolls sideways with everything open: the walk and `tr-11-shots.cjs` both measure it. Code and output scroll inside their own box. Pictures and the contact sheets are in `tr-11/`.

### Differences

- Pictures 13 and 14 draw "Open plan" and "Open check" on the phone. The phone has no such link; the whole tile opens the window.
- A long command wraps on the phone where the picture cuts it.
- The Check's tile keeps "Show all", which the build page gives every step (BP-04).
- Contents is on the build page, for builds of three sessions or more. The composer keeps its list of sessions, which the builder turns on.

### For Miles

- Nothing to apply.
