# LP-12 plan

Built after LP-11, on this session's branch. A group's window, its members' windows and its tasks are one path in and the same path out. Nothing is stored and there is no migration.

## Assumptions

- "Back" is the breadcrumb's first part and the member's own Close. Each goes to what the member was opened from: the group's window, or the page with the group still open.
- A step (a turn) opens in the step viewer. A session or a subagent's conversation has no place in that viewer (ST-04), so it opens its own window, with the same breadcrumb.
- "Over 10" counts the rows a list would have: the conversations included and the tasks the builder wrote down. The fixture's 20 agents came with 6 conversations, so they still open in the page.

## Plan

- Part 1: `groupTrail.tsx` (where a group's window was left, and the breadcrumb), read by the build page, the composer and the step viewer -> verified by: `lp12.test.tsx`, the walk at 390.
- Part 2: `groupTasks.ts` (rows by setup, search, the rows in view), `GroupTasksWindow.tsx`, and "Show the 120 tasks" wherever each task would be drawn -> verified by: `groupTasks.test.ts`, `lp12.test.tsx`, the walk with 120 tasks.
- Part 3: against `22-mob-parallel` and `23-mob-loop` -> verified by: the walk's frames and `lp-12/`.

## Differences from the prompt

| The prompt | What was built |
|---|---|
| "Step 8 › Cart review". | For a planner's task and a started agent. For a turn it is "Reviews repeat › Turn 2", and for a session the group's name: those stand in no step. |
| At 390. | At every width. |
| A sheet. | A sheet on a phone, a window elsewhere, as every window of the series is. |
| By setup. | Conversations with no setup recorded come last, under "Setup not recorded". A planner's tasks have no setups, so they have no headings. |
| The pictures show "You said" and four steps in Session 4. | The page says what the fixture holds, as in LP-05. |

## Done

- **Part 1:** at 390 a group is one column. A member's window or viewer says its group. Going back finds the group's window scrolled to the same place, with focus on the row that was pressed and the page behind it not moved.
- **Part 2:** the list has its coverage and a search at the top. With 120 tasks fewer than 40 rows are ever in the page, and it opens in under 2 seconds in the walk. Going back to it keeps the words looked for.
- **Part 3:** the walk's LP-12 steps pass at 390 and 1440.

Found on the way and put right:

- On the published page the step viewer was given a build without its links, so LP-10's "Copy the loop instead" never showed there. The dev page does not open the viewer, which is why LP-10 missed it.
- A group whose agents came back on both sides of an output was drawn twice in its step.
- Pressing a conversation in the page only ringed it. It now opens, as a step does.

## For Miles

- Nothing to apply.
- A loop's window still lists every turn. Each turn is a step the page already draws.
