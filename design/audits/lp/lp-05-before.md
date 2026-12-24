# LP-05 plan

Checked on `claude/beautiful-cray-5cjm5x` after LP-04. A group is one of the build's links (`builds.making.links`) drawn with the pieces it names. Nothing new is stored.

## Assumptions

- A group holds references only, so it has no address of its own. "Open group" opens its window; every row in it goes to a piece by the piece's own address.
- "Folding is view state" means it lasts for the visit, as Expand all does. A reload draws the first and last turns.
- A group is drawn where its first member stands: above the first session, above the first turn, or inside the step that started the agents.
- A link whose pieces were all removed draws nothing. One with some removed says "Session removed", "Setup removed" or "Step removed" where the name stood.

## Plan

- Part 1: `linkGroups.ts` works out each group from its link; `LinkGroupTiles.tsx` draws the heading, the source line, the body and the join line -> verified by: `linkGroups.test.ts`, `lp05.test.tsx`.
- Part 2: the four groups in `BuildList.tsx` -> verified by: `lp05.test.tsx` at 1440, 1180, 900 and 390; pictures 01, 02, 04, 07, 22, 23.
- Part 3: `GroupWindow.tsx`, opened by every page that has a piece's window -> verified by: `lp05.test.tsx`, `GroupWindow.test.tsx`; pictures 03, 05, 08.
- Part 4: the composer's List draws the same groups, and Edit opens the sentences; the step viewer keeps the page's order -> verified by: `GroupWindow.test.tsx`, the walk.
- Part 5: the tests above, and a drop beside folded turns in `useBuildSorting.placeAt.test.ts`.

## Differences from the prompt

| The prompt or its picture | What was built |
|---|---|
| Picture 04: "Set up by the builder · branches from the session facts". | "Recorded · The builder said · branches from the session facts". The sample link is a recorded one, and the README asks that "set up to" and "recorded" always read differently. |
| Pictures 04 and 05: "Codex, Cursor and Claude Code work beside each other, each in its own worktree of typed-config." | "Sessions 4, 5 and 6 ran beside each other." Two sessions can use one tool, so the chips name sessions. Each session's isolation is in the window's Facts. |
| Pictures 01 and 02 have no "Open group" on the planner or the fan-out. | Both have it. Without it their windows could not be reached. |
| Picture 02: the output under the step is 3.1. | It is 3.7: the six conversations are numbered first (LP-01). |
| Picture 05's Facts: "Elapsed time: 26 minutes". | Left out. Decision 13 keeps start and end times out of the build. |
| Pictures 05 and 08: "More details", and a Copy button. | LP-10 builds Copy. "More details" holds only what Copy carries, so it comes with it. |
| Picture 08: "Older turns used version 1 of the definition." | LP-09 pins a turn to its version. The window says "4 turns recorded". |
| Picture 03: the title line names the build. | It names the step that started the agents. No other window names the build. |
| Picture 03: a search in Tasks. | Left out: six conversations are listed. LP-12 covers large groups. |
| The mark "Defines Reviews repeat" went to the first turn (LP-02). | It opens the loop's window. |
| A step's subagents stood under "3 subagents" (LP-01). | Under "3 delegated tasks" where a planner's link names them; the old count stays where no link does. |

## Done

- **Part 1:** one group component. It states its fact, one line of source, its body and where the work came together.
- **Part 2:** sessions beside each other, with a member in another part as a "Linked" row; a loop over its first turn with its four lines, the first and last turns drawn and the rest behind "Show"; the agents a step started, inside it, with each setup once and what was not recorded or supplied; a planner's delegated tasks folded under the step, and "Combines 1.2, 1.3 and 1.4" on what combined them.
- **Part 3:** the window for each. A fact nobody recorded says "Not recorded". The conversations' tokens stand alone and are never added to the step's.
- **Part 4:** the composer draws the same groups. Edit in the window opens the sentences in place and each change is one step of the build's history. On the build page the builder's Edit goes to the composer.
- **Part 5:** `linkGroups.test.ts` (15), `lp05.test.tsx` (18, the four widths among them), `GroupWindow.test.tsx` (4), `useBuildSorting.placeAt.test.ts` (3). The walk's LP-05 step, at 1440 and 390, takes frames 01, 02, 03, 04, 05, 07 and 08. Pictures: `design/audits/lp/lp-05/`, 64, both themes, four widths.
- **Found on the way:** dragging a step counted only the tiles drawn above it, so folded turns would have put it in the wrong place. A folded turn now keeps its place.

### Checks

Run with LP-06's: see `lp-06-before.md`.

## Decided

- **The group's sentence names sessions, not tools.** The numbers are written together: "Sessions 4, 5 and 6 ran beside each other", each number its own chip that opens its session. The link keeps each session's key, so the numbers follow when sessions move. A team's sentences still name agents. The loops reference says this replaces the wording in pictures 04 and 05.
