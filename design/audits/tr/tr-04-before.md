# TR-04 plan

Checked on `claude/practical-dirac-a53uuw`, on top of TR-03.

## Part 0: each link and how it is stored

| Link | Stored as | Number or text? |
| --- | --- | --- |
| A step's inputs | `payload.uses[]`: `{ kind, node_id }` | no, node id |
| What a step made | `payload.made_by` | no, node id |
| The version of code a step used | `node_id` is that version's own node; `based_on` joins versions | no, node id |
| The version of an agent used | `uses[].agent_version` beside its node id | a version, beside an id |
| A comment, a saved piece, a post's piece | `node_id` | no, node id |

Nothing is stored as a step number or as words, so there is no migration. A comment's copy does keep the numbers its steps had: they are shown as they were, and no longer count as a change.

## Plan

- Part 1: `stepEdgesOf` gives each input its piece's name, number and later version; the List draws them under the step's title -> verified by: `tr04.test.tsx`, `BuildList.test.tsx`, `EdgeSections.test.tsx`.
- Part 1b: `InputPicker` over `inputOptions` and `inputGroups` -> verified by: `tr04.test.tsx`.
- Part 2: `outputUseOf` -> verified by: `tr04.test.tsx`.
- Part 3: `bringRowsOf` -> verified by: `tr04.test.tsx`, the walk.
- Part 4: `pieceLines.ts` -> verified by: `tr04.test.tsx`, the walk.
- Part 5: the build with a step added before Step 5 -> verified by: `tr04.test.tsx`, the walk.

## Done

- "2 inputs ← config-by-command.md 2.1 ← config-issues.md 3.1" under Step 4. The window says "A later version is 5.2" where the file changed later.
- The input picker lists every session, newest last, with "Find a piece or branch", each version of a file on a row of its own, and each other session's branch.
- "Used in 5, 7–9, 12 and 14" on `schema.ts`.
- "Before you send it": one row per piece and step, each a link to the piece, six and then "Show 10 more".
- With a step added before Step 5, every input, Used in and row renumbers and keeps its piece, the Map joins the same pieces, and the comment on 5.4 is on 6.4.

## Differences

| Difference | Where it goes |
| --- | --- |
| The List's coloured file tabs (MV-03) and the coloured titles of made pieces (LC-03) are gone, as picture 02 has neither. The Map and the windows keep their colours. | For Miles |
| The Map draws lines only for the step picked: all of them at once cover the Map. | For Miles |
| The Map's badges are moments, not step numbers, so its lines and tabs name pieces and carry no 2.1. A line still passes over a session's or part's heading. | For Miles |
| A made piece is on the Map as its step's tab or chip, not as a tile inside a box. | TR-11 |
| "Attach" and "Paste": words (md, txt) are pasted, code and other files attached. A piece used by two steps has two rows, as each is brought to its own step. | here |
| A branch is stored as a new kind of input, `{ kind: "branch", node_id: <session key> }`. A page from before this change leaves it out. | LP series |
| The composer's side panel numbers what a step made by the piece ("9.1"), where it counted "1", "2". | here |
| The step before Step 5 is added to the stored build the tests load, not by pressing Add in the composer. | here |

## For Miles

- Are the file tabs and colours right to drop from the List?
- Should the Map have a switch that shows every line at once?
