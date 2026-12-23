# TR-04 plan

Checked on `07134dc6`, the head of TR-02 (pull request 717, open). It follows TR-00 item 5 (`tr-00-before.md`).

## Assumptions

- TR-02 is not merged and conflicts with main, and TR-03 has not run. TR-04 needs TR-02's numbers, so it is stacked on TR-02's branch as it stands.
- The session runs on the environment's branch `claude/peaceful-babbage-qks9zq`, not `tr-04-links-by-id`.
- What TR-03 owns (the piece's full card, its "Open code" link, its menu and its comments) is not built here. The one line of a piece's footer TR-04 names, "Used in 5 and 7", is.
- A cloud build may leave Miles' questions open, so each is answered the safer way and repeated in the report.

## Merged with main, TR-02 and TR-03 (23 December 2026)

The first two assumptions no longer hold: TR-02 now merges with main, TR-03 has run, and this branch sits on both. What that changed here:

- A made piece is a full card (TR-03), so "Used in 5 and 7" stands first in that card's foot, before its facts. The one-line footer this prompt drew is gone.
- A row in Before you send opens the piece itself: from 1024 up it is selected where it stands, and below that its own window opens with "Back to Step 2".
- An input keeps both facts it can carry: the version it used, and whether a later version was made.
- The prompt windows read the same full pieces as the List, on the build page and on the dev page.

## Every link and how it is stored

TR-00 item 5 holds the table. No link is stored as a step number or as text: each holds a node id. A version of a piece is a node of its own, chained by `payload.based_on`, so an input's node id already names the version the step used. Nothing needs a version stored beside it, so there is **no migration**.

Two places let a number or a missing lookup leak in, and both are fixed here:

| Place | What it does | What it becomes |
| --- | --- | --- |
| `social/work.ts` `facts` (a comment's snapshot) | Holds each step's number, so adding a step marks a quote "Changed since" | The numbers leave the facts; what is compared is the content, by id |
| `readerSteps.ts` `readerStep` | Finds an "output" input among steps only, so a link to a made command or text is dropped | A link to any made piece is read as a link to the piece |

## The branch input

A session's branch is a new kind of input. It is stored as the others are, `{ kind: "branch", node_id: <the session's key> }`, and drawn with the branch named in the session's facts (`ownCopy`). The name is read when it is drawn, so renaming the branch renames it everywhere. A branch input whose session or branch is gone is not drawn.

## Plan

- Part 1: `stepGroups.ts` (a later version by `based_on`), `graph.ts` (made commands and text as inputs), `stepEdges.ts` (names and numbers from the groups), the List's inputs row, the windows' line -> verified by: `stepEdges.test.ts`, `BuildList.test.tsx`, `EdgeSections.test.tsx`.
- Part 1b: `inputPickerModel.ts` and `InputPicker.tsx`, used by a step's window and the composer -> verified by: `InputPicker.test.tsx`, the walk.
- Part 2: "Used in 5 and 7" in a piece's footer -> verified by: `stepEdges.test.ts`, `BuildList.test.tsx`.
- Part 3: `BeforeYouSend.tsx`, one row per piece -> verified by: `BeforeYouSend.test.tsx`.
- Part 4: the map's lines and boxes -> verified by: `linksById.test.ts`.
- Part 5: a step added before Step 5 -> verified by: `linksById.test.ts`, the walk in `e2e/tile-rule/walk.spec.ts`.
