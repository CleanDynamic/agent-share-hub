# CL-00: foundation

Branch `cl-00-foundation`. Pull request title: **CL-00 classification foundation**.

Nothing visible changes.

## Part 0

Plan file `design/audits/cl/cl-00-before.md`. Under `Assumptions`, check and record:

- **`src/lib/classify/taxonomy.ts`:**
  - `parse` and how it makes an id from the parent path;
  - `stackValues` and `GROUP_OF_TOOL`;
  - `DECLARED_FACETS`, `DERIVED_FACETS`, `DISPUTABLE_FACETS`;
  - `FACET_LABEL`;
  - the count of values in each list (the register's `migration.csv` expects 703).
- **`src/lib/classify/derive.ts`:** every rule the series README lists, with its line numbers today.
- **`src/lib/classify/suggest.ts`:** `COMMON`, `TASK_FROM_DERIVED`, `DATA_HINTS`, `scoreText`.
- **`src/lib/classify/facets.ts`:** `computeFacets`, `addWithAncestors`, `regulatedArea`, `shownValues`.
- **`src/lib/classify/types.ts` and `storage.ts`:**
  - the stored shape and its `version`;
  - how a missing column is handled;
  - the `classification_facets` function in `supabase/migrations/20261022120000_ca16_classification.sql`.
- **`src/lib/classify/lines.ts`:** `classificationLines`, `REGULATED_TAG`, `REGULATED_NOTICE`, and every reader of the last two (`ClassificationBits.tsx`, `ClassificationSection.tsx`, `classificationModel.ts`, the vision fixture).
- **The screens:**
  - `SandboxCard.tsx` and `CardPreview.tsx` (the composer's Classification window);
  - `BuildsFiltersDialog.tsx`, `BuildsFiltersView.tsx` (`FILTER_GROUPS`), `BuildsFiltersPhone.tsx`;
  - `buildsModel.ts` (`panelSections`, `PANEL_FACETS`, `SCALE_FACETS`);
  - `BuildsClassificationView.tsx` and `classificationModel.ts`;
  - `BuildsTableView.tsx`'s column groups;
  - `ClassificationSection.tsx` on the build page;
  - `FeedPost.tsx`'s two lines.
- **The query:** how `src/lib/build/gallery.ts` turns facet keys into `facets.ov` clauses.
- **What AG left in place:** whether AG has merged, and what it left for approvals (Manual steps), reviews (Checks) and tool calls (`tools_used`). CL-06 needs it.

## Part 1: the words

In `design/prompts/cs-series/CONNECTIVITY.md`:
- Add the series README's "Words this series changes" table to the terms, with a line saying they replace the old ones.
- Change the Result row as the README's last line says.
- Add a short subsection "Classification", saying:
  - every label says what it describes (Made with, Result, To rebuild) and where it came from;
  - missing is never no;
  - the four states (Not recorded, Unknown, Not applicable, Not shared).

Change no screen yet.

## Part 2: the states

Write `src/lib/classify/states.ts`:
- `ANSWER_STATES`: `not_recorded`, `unknown`, `not_applicable`, `not_shared`;
- their labels in `STATES_COPY`;
- `stateOf(raw)`, which reads the audits' spellings (`not_stated`, `stated`) and today's values that meant a missing answer (`cost-not-stated`).

If the WD series already exported these states, reuse its constant and words instead, and say so.

A test checks:
- the four labels match the step windows' words;
- `stateOf("not_stated")` is `not_recorded`.

## Part 3: the walk

- Copy `design/reference/classification/source/frames.spec.ts.txt` to `e2e/classification/frames.spec.ts`.
- Mark it `test.skip` unless `CL_FRAMES=1`.
- Put the overlay scripts it reads beside it, from the same folder.

## Checks

`npm test`, lint, typecheck.
