# CL-11: words, cleanup and the walk

Branch `cl-11-words-and-cleanup`. Pull request title: **CL-11 classification words, cleanup and the walk**.

## Part 0

Plan file. Record every place that still shows an old word from the series README's table. Search the copy objects and the tests, not only the screens.

## Part 1: the words

- Change every remaining old word on screen to its new one.
- Keep internal names (`facet`, `Facet`, `SandboxCard`) where renaming them would only churn code. List them under `Differences from the prompt`.

## Part 2: cleanup

Remove what the series replaced, once nothing reads it:
- `classificationLines` (replaced by `cardLines`);
- `DISPUTABLE_FACETS`;
- the autonomy scale filter section;
- the five-synonym test;
- `TASK_FROM_DERIVED` rows that pointed at moved values;
- the text blocks in `taxonomy.ts` that the register replaced.

Keep:
- every legacy value;
- `oldIds.ts`;
- `frozenIds.ts`;
- the version 1 reader.

List dead code you did not create under `Dead code seen`.

## Part 3: the walk

Run `CL_FRAMES=1` on `e2e/classification/frames.spec.ts` at 1440, 1180, 900 and 390. Read every frame beside its reference picture:
- the builder's window;
- the reader's window;
- filters;
- cards;
- the table;
- the build page section;
- a feed card.

Fix differences the series asked for. List the rest with a reason.

## Part 4: the cases, one more time

- Every row of `rule-tests.csv` is now a live test or is listed in the report with why it can't be. For example, a row that needs a fact no tile records.
- `frozenIds.test.ts` is green.

## Checks

`npm test`, lint, typecheck, and the walk.
