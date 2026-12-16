# CL-01: ids that never change

Branch `cl-01-ids`. Pull request title: **CL-01 classification ids that never change**.

Decision 6. Nothing visible changes.

## Part 0

Plan file. Record:
- how `parse` builds ids today (`parent.segment`);
- how `stackValues` builds tool ids from the registry's `group`;
- every place that splits an id on `.` to find its parent or ancestors (`addWithAncestors`, the filter tree, the table, the cards).

## Part 1: freeze today's ids

- Write `src/lib/classify/frozenIds.ts`: every id in `TAXONOMY` today, by list, generated once and checked in.
- Check it against `design/reference/classification/register/migration.csv`, which lists the same 703 ids. List any difference in the report.
- Add `frozenIds.test.ts`. It fails if any frozen id is missing from `TAXONOMY`, or is reachable only under a different list.
- The test stays in the repo for good, and every later prompt keeps it green.

## Part 2: explicit ids and parents

Every `TaxonomyValue` gets its id and its parent from data, never from its path:
- `id` is stored with the value.
- `parent` is the parent's id.
- `parents` is an optional list of extra browse parents (Decision 1).

`parse` stays for the blocks still written as text, but takes an explicit id where one is given (for example `Label {id}`). A value moved under another heading keeps its id.

Replace every "split the id on `.`" with a walk up `parent`:
- `addWithAncestors` walks `parent` and `parents`;
- `valueOf` and `BY_KEY` are unchanged.

Tool ids stay as they are (`ai-applications.claude`). The headings they sit under will change in CL-03; their ids will not.

## Part 3: what an old id becomes

Write `src/lib/classify/oldIds.ts`, read from `register/migration.csv` (copy the CSV into the generated data in CL-03; until then, a small hand list of the splits is fine):
- `successorsOf(list, id)` gives the ids a split or moved value may become;
- `isLegacy(list, id)` is true for a value kept only to label old builds (Decision 7, and every split).

Nothing reads these yet.

## Checks

- **Unit tests:**
  - every frozen id resolves;
  - an id given a new parent in a test fixture keeps its id, and its ancestors are the new parent's;
  - `computeFacets` for every fixture build in `src/dev/fixtures` is unchanged.
- `npm test`, lint, typecheck.
