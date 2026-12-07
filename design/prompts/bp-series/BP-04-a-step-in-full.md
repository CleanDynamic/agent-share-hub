# BP-04 · A step shown in full, in place

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** After BP-03 has merged. Read the README (Decisions 4 and 5). Look at `design/reference/build-page/desktop/3-step-in-full.jpg` and `phone/3-step-in-full.jpg`, and at `stepsExpand.tsx` in `code/build-page.patch`. Pull main. Branch `bp-04-a-step-in-full`. Open one pull request titled `BP-04 a step in full`.

## Part 0: plan

The README's plan file, with one row per tile kind: what its short form clips today (the key text's line clamp, a long field cut to one line, inner tiles counted) and what its full form shows.

## Part 1: Show all and Show less

- On the build page only (`props.reader`), each step's tile gains Show all at its foot, a small secondary button inside the tile's own padding: 28 tall on desktop, aligned with the key text; full width and 36 tall on a phone. The tile's bottom padding grows to hold it, from a measure in `tileRecipes.tsx`.
- Show all shows the step in full in place: every line of its key text with its line breaks (the notepad layer unchanged), every field the tile clips, and for a grouped step every tile in it in full. It then reads Show less.
- A double click on the tile still opens its window, and a single click still selects it at 1024 and up. Show all never opens the window.
- One context gives each tile its state and the toggle, so Expand all (BP-03) can open every step and Collapse all can close them. A step's state lasts for this visit.
- The composer never draws Show all.

## Part 2: the rest of the page

A step shown in full stays shown when its session folds and opens again. An address to a step shown in full lands on its top. The window's Back and Next do not change what is shown on the page.

## Part 3: check

Tests: Show all and Show less on a prompt, a dataset, code and a grouped step; a double click still opens the window; Expand all opens every step and Collapse all closes them; no Show all in the composer; keyboard reaches and works the button. Film state 3 and Expand all at the four widths in both themes into `design/audits/bp/bp-04/`, each beside its picture. `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`.
