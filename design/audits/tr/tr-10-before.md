# TR-10 plan

Follows TR-09, which is in main. TR-10 to TR-12 share one branch and one pull request, as TR-06 to TR-09 did.

## Assumptions

- "Step n" in the menu is the selected step, or the step the selected piece is in. With nothing selected it is the last step of the session the menu belongs to. In a session with no step there is nothing to be inside: File, Code, Dataset and GitHub repository are then added on their own, as today, and Text, Command and Workflow are left out.
- A piece's place is `payload.order`, which TR-02 reads. Who set it is one new key beside it, `order_by: "builder"`. Without the key the order is the source's. No migration.
- The composer saves every change as it is made, so there is no moment that "saves the draft". "Added" and "was 5.4" compare with the draft as it was when this page opened, and go when it is opened again or posted.
- A result (`result`) is shown at the foot of the build, not inside its step, so it is not moved among the step's pieces.

## Where each entry goes, and why

| Entry | Where | Why |
| --- | --- | --- |
| Prompt, Manual step, Code prompt, Check, Approval | Steps | Each is a step under the placement rule |
| Text, File, Code, Command, Workflow, Dataset, Repository | Inside Step n | Sent with a step, or brought back by it |
| Agent, Tool, Decision, Retrieval | More types | SW-05: stay in their session or its setup, never inside a step from here |
| System prompt | More types | Session setup (SW-05) |
| Result | More types | Its own place at the foot of the build |
| Deployment | More types, its own group | SV-27, unchanged |
| From Library | Last | Not a kind; copies what was saved to where it belongs |

## What it was

| Place | What it did |
| --- | --- |
| Add | Five first (Prompt, Agent, Tool, File, Dataset), the rest under More types by registry category |
| Code | One entry that asked for one of four places |
| Text, Command | Could not be added by hand |
| File, Dataset, Repository | Always a tile of their own at the end of the session |
| A piece inside a step | Could be dragged when sent, never moved when made; no composer menu on a sent tile |
| Details | Empty for a command and a text |
| A new step | Took its number and renumbered the rest; nothing said what had changed |

## Plan

1. `addMenuGroups.ts`, `addItems.ts`, `AddMenu`: the two groups and one search; the small "Where does it go?" for a file; pieces written into the step.
2. `AddCommandDialog.tsx`: who ran it, the command, its output and end; `addCommand` and the manual step that holds a command.
3. `pieceOrder.ts` and `orderPieces`: Move up, Move down and the grip inside a step; "Order set by the builder".
4. Details for a command and a text, and one line for every piece.
5. "Added" and "was 5.4".
6. Tests, the walk's TR-10 step, pictures.

## Report

### Done

- Part 1: Add is split into Steps (Prompt, Manual step, Code prompt, Check, Approval) and "Inside Step 5", which names the step the picked piece or the insertion point is in. Search reads "Find a step or piece". The phone's sheet has the same two groups.
- Part 2: "Who ran it?" on a command: the harness, and it goes inside the step with the number it will have; or by hand, and it becomes a manual step after it. Output, exit code, time and folder are optional.
- Part 2b: a piece moves inside its own kind of place by its menu (Move up, Move down) or by its grip, with the mouse or the keys. A step whose pieces were moved says "Order set by the builder".
- Part 3: Details for a piece: its number, "was 5.4" when it changed, the comments on it, its facts, its words and its address.
- Part 4: every number is worked out again as a step or piece is added, moved or removed. A step added since the page was opened says "Added".
- Part 5: `tr10.pieces.test.ts`, `AddCommandDialog.test.tsx`, the menu tests, and two steps of the walk. Pictures in `tr-10/` at 1440, 1180, 900 and 390 in both themes.

### Differences

- The other things Add offers (agents, tools, datasets and the rest) stay where they were, under More types and From Library.
- "Added" and "was 5.4" compare with the numbers when the page was opened. The composer saves as you go, so there is no other "before" to compare with. Nothing is stored for either.
- The address is `#node-<id>`, without the build's address before it.
- Comments show in Details only on a posted build: a draft has none. They do not say "Posted when this was 5.4", because no comment stores the number it was posted at.
- What was sent with a step and what came back stay apart: a piece cannot be moved from one to the other by dragging.
- "GitHub repository" in Add reads "Repository".
- The pictures come from `e2e/tile-rule/composer-shots.spec.ts`, on the real composer: the dev page has no Add menu.

### For Miles

- Text is offered in Add only once `20270113120000_tr06_text_type.sql` is applied. Command's row (TR-05) was applied on 23 December.
