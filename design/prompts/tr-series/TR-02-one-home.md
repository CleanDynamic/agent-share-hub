# TR-02: one home per piece

Branch `tr-02-one-home`. Pull request title: **TR-02 outputs inside their step, step and piece numbers, step and output counts**.

Reference README: the rule, Decisions 1 to 4. Pictures `01-today-session.jpg` (today) and `02-step-with-pieces.jpg`.

## Part 0: plan

From TR-00 items 1 to 4: the list of code paths that number a made piece as a step, and the list of places that show or store a step count. If counts are stored (`buildCounts.ts`, `heldCountsOf`), write the backfill migration here.

## Part 1: placement

- `placementOf` answers `{ sits: "output", step }` for every made code, file, command, text and workflow, from `made_by` or the nesting the step has. A made code node is no longer a step of `buildSteps`.
- Old builds whose made pieces have no `made_by`: a piece directly after a prompt in the same session, whose payload or source says that prompt wrote it (`codeReader.ts`, `codeInside.ts`, `codeVersions.ts`), is read as its output. When nothing says so, it stays where it is today. Never guess across a step boundary.
- The one tile draws the step, then its pieces inside it, in the order of the reference README. The nested "n.2 · Output" block and the second card become one piece.

## Part 2: numbers

- A step is `n`. Its pieces are `n.1`, `n.2`, … This replaces SW Decision 2 (`n.1` for the instruction): update `stepGroups.ts`, its tests, and the place lines ("Step 3.2 · Dataset · Part of Step 3" becomes "4.2 · Code · Step 4").
- Addresses do not change: they are ids. A link to an old instruction `n.1` opens step `n`.

## Part 3: counts

One function, `stepAndOutputCounts(tree)`, used everywhere TR-00 item 4 listed: steps are rule 1 and 2, outputs are the rest. "9 sessions · 17 steps" on the CLI build. Classification facts that read a step count are checked and listed in the report.

## Part 4: tests

The CLI fixture: 17 steps, Session 3 "3 steps · 7 outputs", no code card numbered as a step, schema.ts drawn once. The legacy fixture reads as before where nothing says which prompt made a piece. Every place in TR-00 item 4 shows the same count. Contact sheets at four widths.

Migration: written, not applied, only if counts are stored.
