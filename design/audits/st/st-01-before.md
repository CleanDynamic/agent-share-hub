# ST-01 before: the step viewer's items

Read on this branch, with ST-00 on top of main at `75c08c0`. `lib/` is `src/lib/build/`.

## Assumptions

- **Numbers.** `step.number` from `buildSteps`, reached through `readerSteps` (`lib/readerSteps.ts:788`), which the page draws. A piece inside a step takes its number from `windowOrder` (`lib/windowPlace.ts`, every step with what is inside it) or, for code or an attachment, from `stepGroupsOf` with `groupPlaces` and `shownNumberOf` (`lib/stepGroups.ts`). No second numbering is written.
- **Uses.** `step.uses`, which `buildSteps` fills from `usesOf` (`lib/graph.ts:553`). The kinds are `output`, `file` and `tool`.
- **Made by.** `madeFilesOf` (`lib/graph.ts`): each made file or piece of code to the step that made it. An agent or a decision with a `made_by` is "built in this session", not an output, and that function leaves it out, as the page does.
- **The Result.** `readerResults` (`lib/readerSteps.ts:822`). A build can have several: the one the builder marked main (`mainResultOf`, `src/lib/classify/results.ts:72`), else the first.
- **Counts.** `countComment` (`src/lib/social/work.ts:282`): a suggestion is counted apart from the rest, a deleted one not at all. The step window also leaves out hidden comments (`useWindowComments`, `src/components/build/stepWindowKit.tsx`), so these counts do too.
- **Does the window work out Sent with it and Part of in a function to call?** Partly.
  - `stepEdgesOf` (`lib/stepEdges.ts:125`) gives the window's Inputs and Outputs. It is not used here: it looks a use up among the numbered steps, so it drops every use of code a step made (6.3), and it sorts by colour, not nested pieces first. `st-00-before.md` part 4 has the detail.
  - `PartOfSection` (`src/components/build/PartWindow.tsx:625`) works out Part of from `step.inside`. The items are never inside a step, so the viewer needs none.
  - The reads under them (`stepGroupsOf`, `step.uses`, `madeFilesOf`) are callable, and are what this uses.
- **"Sessions" is not a table here.** A build's sessions are in `builds.making`, which `sessionGroups` reads. The Result also needs the build's title. So the second argument is the build's title and making, `{ title, making }`.
- **"n of N".** The reference's line reads "Step 6 of 22", the build's steps. `steps.json`'s `k` and `of` count the session's steps, and the viewer never shows them. The place holds the build's.
- **`steps.json` counts 22 steps; the page numbers 19.** The page wins. `st-00-before.md` part 1 has the table.

## Plan

- Part 1: `src/lib/build/stepViewer.ts`, `stepViewerItemsOf(tree, build, comments)`, pure -> verified by: `src/lib/build/stepViewer.test.ts`.
- Part 2: `src/lib/build/stepViewer.test.ts` on `e2e/build-page/build.ts` -> verified by: every step of `steps.json` compared with its item through the table of page numbers, and each case the prompt names.
