# ST-01: what the viewer shows

Branch `st-01-items`. Pull request title: **ST-01 step viewer items**.

## Part 0

Plan file. Record:
- the reads ST-00 found for numbers, uses, made-by and the Result;
- whether the step window already works out Sent with it and Part of in a function you can call.

## Part 1: `stepViewerItemsOf`

Add `src/lib/build/stepViewer.ts` with `stepViewerItemsOf(tree, sessions, comments)`. It returns one item per numbered step, in page order, then one Result item.

A step item holds:
- the node, its number, its kind word and model;
- its title;
- its place: session number, harness, day, and "n of N";
- **sentWith:** the pieces nested in it (with their n.m numbers), then the outputs it uses (each as the number of the step that holds it and its name);
- **made:** the outputs whose `made_by` is this step;
- **madeBy:** on an output, the step that made it;
- **usedIn:** the later steps whose uses point at this step or at anything it made, in order, without repeats;
- **counts:** its comments and its suggestions, from the comments whose `node_id` is the step.

The Result item holds the build's result text, the build's title, the number of steps and the build's comment count.

Reuse the existing reads for each of these. Do not write a second numbering or a second uses walk.

## Part 2: matched to the reference

Add `src/lib/build/stepViewer.test.ts` on the BP fixture (`e2e/build-page/build.ts`'s nodes, or the unit fixture the BP series made from it). It checks, against `design/reference/step-viewer/source/steps.json`:
- the items are 22 steps then the Result;
- Step 6's place is "Session 3 · Claude Code", its sentWith is 6.2 planning-desk/iht-engine, 3 iht-rules-2026-27.md and 5 estates-clean.csv, it made 7 src/engine/iht.ts, and it is used in 8, 9, 10, 12 and 14;
- Step 7's madeBy is 6;
- Step 4's sentWith begins 4.2 and 4.3;
- Step 6 has 1 suggestion and 0 comments;
- a step with none of these has empty lists.

Where the code numbers a step differently from `steps.json`, the page's numbering wins. List each difference.

## Checks

`npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`.
