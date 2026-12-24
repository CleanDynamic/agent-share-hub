# LP-06 plan

Checked on `claude/beautiful-cray-5cjm5x` after LP-05. Three flows of questions write the links LP-04 stores and LP-05 draws. No new kind of data, and no migration.

## Assumptions

- "Match the fixture's drawing" is checked against `cli` with its links and the facts that say the same taken out. `cli-plain` has fewer steps, no branches and no setups, so the same answers can't draw the same group on it. Every flow is made on it too, in the composer itself.
- A limit is stored only when the Stop line gives it in figures ("after 3 reviews"). No figure is guessed from words.
- A file is read as text for its When, Then, Continue and Stop: a settings file's hooks, a workflow's `on:` and a shell loop. A line that can't be read stays empty.
- Asking again about the same session, steps or step opens the group that is there. It never makes a second one.

## Plan

- Part 1: the first rows of the session's and the step's options, in `SessionHead.tsx` and `BuildList.tsx` -> verified by: `lp06.making.test.tsx`; pictures 11, 14.
- Parts 2 to 4: `linkMaking.ts` and `loopFiles.ts` turn answers into links and back; `LinkMaking.tsx` asks them -> verified by: `linkMaking.test.ts`, `loopFiles.test.ts`, `LinkMaking.test.tsx`; pictures 12, 13, 15 to 18.
- Part 5: Edit and Remove group in `GroupWindow.tsx` -> verified by: `GroupWindow.test.tsx`, `lp06.making.test.tsx`.
- Part 6: the tests above, and the walk's LP-06 step at 1440 and 390.

## Questions on each path

| Flow | Questions |
|---|---|
| Ran beside other sessions | 2 |
| Repeats, from a file, the harness or a description | 3 |
| Repeats, "I asked each time" | 1, and nothing is made |
| Agents this step started | 3 |

## Differences from the prompt

| The prompt or its picture | What was built |
|---|---|
| The pictures draw the questions in the Details column. | The window every other set of questions uses, and its sheet on a phone. |
| Picture 12 lists four sessions. | Every other session, those with a branch first and then the nearest. |
| "Add a step for it" makes a step with the sessions' branches as inputs. | The same, for the sessions whose branch was recorded. The row says so when some or none were. The step says "Brought the work of 3 sessions together", comes after the last of those sessions' steps, and Undo takes it back with the group. |
| Question 2 offers the step the page can work out. | It also has "Another step", for one whose inputs don't say it. |
| "How many ran at once, the same". | A number or Not recorded. The stored shape has no "Chosen during the work" for it, and how many did run at once is not something anyone chose. |
| Picture 18 shows "14 started" beside a setup. | A ticked setup has a "Started" field, since a setup made by hand has no count yet. |
| Picture 18: "Made in Step 5". | "Made in Step 3": steps no longer count their outputs (TR series). |
| "I asked each time" in Edit. | Not offered there. Remove group takes a loop away; an answer never does. |
| Edit goes back into the questions. | The sentences' own Edit (LP-04) is now "Edit sentences", so one window doesn't have two buttons with one name. |
| Each group's window has Edit. | A planner's delegated tasks have only Remove group. They were read from the session, and no flow makes them by hand. |

## Done

- **Part 1:** "Ran beside other sessions…" is first in a session's options, with a line under it. "Repeats… · 3 selected" and "Agents this step started…" are first in a step's. A build with one session shows the first greyed, with the reason. The reader's menu has none of them. Text was already in Add step (TR-10), and a manual step with inputs is LP-03's.
- **Part 2:** the two questions write one `parallel` link and `parallelWith` on each session. Undo and Remove group take both away.
- **Part 3:** the file's lines fill the fields and stay the builder's to change. "What repeats?" is optional and never filled. The ticked files get the "Defines" mark, and a file's older version keeps the one it had. An edit that doesn't change what made it repeat doesn't change who said so.
- **Part 4:** counts, setups and tasks, with no conversation needed. The group says how many conversations were not supplied.
- **Part 5:** Edit opens the answers as a review. Remove group takes the link and the sessions' word of each other, and touches no piece: a file that defined it keeps its own record, whose mark is drawn only while the group is there. Undo puts the group back.
- **Part 6:** `linkMaking.test.ts` (8), `loopFiles.test.ts` (7), `LinkMaking.test.tsx` (14), `lp06.making.test.tsx` (3, in the composer on `cli-plain`), `GroupWindow.test.tsx` (6). Pictures: `design/audits/lp/lp-06/`, 96, both themes, four widths.

### Checks

Run on LP-04, LP-05 and LP-06 together, in this branch.

- `npm test`: 16,682 tests, 16,617 passed, 47 failed, against 16,567, 16,506 and 43 on `main` before the three prompts. Six of the 47 were not failing on `main`:
  - Two were LP-06's own tests, whose files were changed while the run was going. They pass on the final files.
  - One was the copy rule for "workflow". "A hook, a script, a workflow or a schedule" means a CI file, so it is on the rule's list of exceptions with its reason. "A file in the project" is on the "project" list the same way. That rule still fails, as on `main`, for "Private project" in `AddCodeDialog.tsx`.
  - Three pass when run again without the rest: a 66-prompt session on a new post, colouring a component, and Home's batches.
- `npx tsc -p tsconfig.app.json --noEmit`: clean.
- `npm run lint`: 737 errors, the same as `main`.
- `vite build`: builds.
- The loops walk: LP-00 to LP-06 and the contact sheets pass at 1440 and 390.
- `mv-06` and `mv-07` pass. In `tile-rule/walk`, `sw/groups` and `agents/tools-used`, 19 pass and 3 fail: "TR-11: a phone reads a step", "the prompt window lists what was sent with the step" and "a connection's four parts". All three fail on `main` too.

## Decided

- **A loop's lines don't update by themselves when their file gets a newer version.** The builder may have edited them, and older turns ran on the older file. LP-09 stores the version they were read from (`rule_from`), tells the builder when there is a newer one, and lets them read the lines again. It is in LP-09's prompt and the loops reference, and nothing of it is built here.
- **Edit no longer reads the file again.** It used to fill a line the builder had cleared from the file as it is now, so the line came back when they saved. It now shows the lines as they are kept. A file is read only when the builder picks it.
