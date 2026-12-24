# LP-11 plan

Built after LP-10, on this session's branch. The Map draws the List's own groups (`linkGroupsOf`): it stores nothing and works nothing out again. No migration.

## Assumptions

- "The map" is the Map by moments (`MomentMap`), which the build page, the composer's Map tab and the picture viewer draw. A build with no sessions keeps the older map, and has no groups to draw.
- A line keeps to the space round the boxes and between them, so none crosses a tile.
- A line is dashed when its link was set up, and solid when it was recorded. Its label says "Set up to" or "Recorded" each time.

## Plan

- Part 1: `mapGroups.ts` (which groups, their words, where each line goes), `MapGroupTiles.tsx` (labels, lines, what stands under a step), `MomentMap.tsx` -> verified by: `mapGroups.test.ts`, `lp11.test.tsx`, the walk.
- Part 2: a label opens the group's window by the address the List uses (`link:<id>`) -> verified by: `lp11.test.tsx`.
- Part 3: the fixture's four groups, a fan-out opened by setup and by task, and the words -> verified by: `lp11.test.tsx`.

## Differences from the prompt

| The prompt | What was built |
|---|---|
| A loop's rule as a label. | "Reviews repeat · Set up to continue when the review asks for changes", over the first turn. With no Continue line it says when it stops. |
| Lines into the join step. | One from each session but the one that holds the step. The label also names the step, because the line can be long. |
| The planner's lines. | They run from its tile to its tasks, listed under it. A subagent has no tile of its own on the Map (MV-01). |
| A fan-out expands by setup or task. | Up to 10 rows. Past that it says how many more are in the group's window (LP-12 Part 2). |
| "No ids". | The Map numbers steps by moment and the List by step, so no label names a step by its number. |

## Done

- **Part 1:** the four groups, at every width and in both themes, in the reader's Map, the composer's and the picture viewer's. The steps of one moment stay level where a loop's label stands over one of them.
- **Part 2:** nothing can be read, edited or copied only on the Map. Each label is a button that the keyboard reaches.
- A group dims with the rest when a step that is not in it is picked, and is hidden while Start plays until its pieces are shown.
- The walk's LP-11 step passes at 1440 and 390; pictures in `lp-11/`.

## For Miles

- Nothing to apply.
- At 390 the Map is still the desktop Map made small (MV decision 5), and its labels with it. The groups in the List are what a phone reads (LP-12).
