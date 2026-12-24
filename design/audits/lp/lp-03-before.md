# LP-03 plan

Checked on `claude/nice-planck-6x4xwz` after LP-02. A join is worked out from the inputs a step already has. Nothing new is stored, and no kind is added.

## Assumptions

- A step's own session counts towards "more than one session" only through its branch. A step that takes a file from Session 3 and carries on from its own session's work is not a join; Step 14, which merges its own branch with two others, is.
- "Where it came together: Not recorded" is for sessions that ran beside others (`parallelWith`, or a `parallel` link). Any other session has nothing to say, and says nothing.
- A step named by `joined_in` counts only when its own inputs name no session: what the inputs say comes first, so a session whose work was not used is never said to have been.
- Picture `21` is a question in the Manual step flow, asked only while the build has work from more than one session to pick from.

## Plan

- Part 1: `inputSessionsOf` and `joinedSessionsOf` in `stepEdges.ts` give each input its session; the inputs line and the windows show it -> verified by: `stepEdges.test.ts`, `lp03.test.tsx` (Step 14: "feat/wire-commands S4").
- Part 2: `src/lib/build/joins.ts` says where a session's work came together, drawn in the session's window -> verified by: `joins.test.ts`, `lp03.test.tsx`.
- Part 3: the picker's heads name the session's tool, a branch says how many steps changed something, and the Manual step flow asks "What did you bring together?" with a checklist of the same rows -> verified by: `InputPicker.test.tsx`, `AddManualStepDialog.test.tsx`, the walk.
- Part 4: no code decides a kind -> verified by: `lp03.test.tsx` (a join of each kind keeps its own eyebrow).
- Part 5: the tests above, the walk's LP-03 step, pictures at 1440, 1180, 900 and 390 in both themes in `design/audits/lp/lp-03/`.

## Differences from the prompt

| Difference | What was done |
| --- | --- |
| A group has no window yet (LP-05). | Each contributing session's window says "Came together in Step 14". LP-05's group window can call the same reader, `cameTogetherOf`. |
| "More than one session", when one of them is the step's own. | The step's own session counts only through its branch. Step 14 is in Session 5 and merges Session 5's branch, so it has three. A step that takes in one other session's file and its own earlier work is not a join. |
| Picture 21 says "Question 2 of 4". | The Manual step flow already asks four questions, so this makes five. It is asked only while more than one session has something to pick, only when a step is added, and it can be skipped. An existing step's inputs stay in its window. |
| Picture 21 shows square green ticks and a white Next. | The site's own checkbox and buttons. |
| Picture 21 counts four and five steps of changes. | Worked out: the steps of the session that made something. The sample's three sessions have three each. |
| Picker heads named the session's title. | They name its tool, as in the picture ("Session 4 · Codex"), and the title where no tool is stored. The search still finds the title. |
| The picker listed a branch last. | It is first in its session. |
| The picker left out the step's own session's branch. | A manual step is offered it: a person merging in Session 5 merges Session 5's branch too. |
| A branch in an inputs line went nowhere, because its key was read as a step's. | It goes to its session: in the page to the session's head, in the step viewer to the session's window. |
| The step viewer's "Sent with it" left branches out. | It names each branch with its session ("feat/wire-commands S4"). |

## Done

- **Part 1:** `inputSessionsOf` and `joinedSessionsOf` in `stepEdges.ts`. The inputs line, the windows and the step viewer show each input's session. Nothing is stored and no kind is added.
- **Part 2:** `joins.ts` and the session window's section: the step, as a link; "Not recorded" for sessions beside others that nothing joined; "Not applicable" where the builder said so; nothing for any other session.
- **Part 3:** the picker groups by session with its tool, searches, and offers branches. "What did you bring together?" is a checklist of the same rows (`InputChecklist.tsx`), and the step is written once, with its inputs.
- **Part 4:** no code picks a kind. A join that is a manual step, a prompt or a check keeps its own eyebrow.
- **Part 5:** `joins.test.ts` (8), `lp03.test.tsx` (9), and additions to `InputPicker.test.tsx`, `AddManualStepDialog.test.tsx` and `graph.test.ts`. The walk's two LP-03 steps, at 1440 and 390: page to viewer to session window and back, and a manual step added with two branches. Pictures: `design/audits/lp/lp-03/`, 24, both themes, four widths.
- **Changed expectations:** in `e2e/tile-rule/walk.spec.ts`, Step 4 of the CLI build takes in files from Sessions 1 and 2, so its inputs now read "config-by-command.md 2.1 S1".

### Checks on the finished tree (LP-00 to LP-03)

- `npm test`: 16,475 passed, 39 failed. All 39 also fail on the tree before LP-00.
- `npx tsc -p tsconfig.app.json --noEmit`: no errors. `npm run lint`: 737 errors, the same number as before LP-00, none in a file changed here.
- Walks: loops, `mv-06`, `mv-07` and tile-rule. Three tests fail here and on the tree before LP-00: `tile-rule/walk` "TR-11: a phone reads a step", `agents/tools-used` "a connection's four parts" and `sw/groups` "the prompt window lists what was sent with the step".

### Checks after the four answers

- `npm test`: 16,505 passed, 41 failed. 40 also fail on the tree before LP-00. The other counted a step's outputs without its subagents (`tileRule.test.ts`); it now checks the shared count, and passes. `insideOrder.list.test.tsx` (3) was added after that count.
- Types: no errors. Lint: no errors in a file changed here.
- Walks: loops, `sw/session-progression`, `mv-06` and `mv-07` pass. In tile-rule, 17 pass and "TR-11: a phone reads a step" fails, as before LP-00. Its contact sheet, which only makes pictures, was not made again.

## For Miles

- On a phone, pressing a step in Contents does not bring it into view (TR-11's walk). It was so before this series, and is not fixed here.
- **Answered and done.** "What did you bring together?" listed every session in build order. It now lists the step's own session and the ones that ran beside it first, in build order; for a session that ran beside none, the nearest earlier ones that ran beside each other and have not all come together; then every other session, newest first (`sessionsToBringTogether` in `joins.ts`). Branches stay first within a session, the search covers every session and nothing is ticked in advance. A step's own Inputs are picked in build order, as before.
