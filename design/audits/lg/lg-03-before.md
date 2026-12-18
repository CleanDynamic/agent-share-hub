# LG-03 before: the classification lists and the old picker draw logos

## Assumptions (each checked)

- LG-02 is in (this branch): every tool-list row of `logos.csv` marked "add" has its logo in `tools/registry.ts`.
- The stack facet is `STACK_VALUES` in `src/lib/classify/taxonomy.ts`: the base list (`STACK_BASE`, 88 values under 8 headings)
  plus one value per registry tool not already listed (`stackValues()`, ids `<group>.<tool id>`).
- Every one of the 88 base labels has a row in `logos.csv`: 84 with a key, four missing (SQL, pgvector, Stata, Raspberry Pi).
  Claude and Gemini each appear under AI applications and Models with the same key, so a table keyed by label is enough.
- `markFor` (`lib/models/marks.ts`) takes `tool`, `model`, `lab`; taxonomy does not import it, so adding a `stack` query makes no
  import cycle (marks -> taxonomy -> tools/registry).
- None of the four places draws a logo today, so there is no existing size for a tool's logo in them. The inline size used
  beside 12-13px text elsewhere (`ModelTag`, `MadeWithLine`, `tileRecipes`) is 14, so 14 is used.
  - Builds filters: `OptionRow` in `BuildsFiltersView.tsx` (the stack filter is named Harness), and the active-filter chips
    (`ActiveFilterChip`, `PhoneActiveFilters`).
  - Classification chips: `ChosenValue` in `compose/classificationPieces.tsx` (chosen values and the read-only "from the
    build" values on the Classification card).
  - The composer's classification picker: the typeahead rows in `ClassificationPicker.tsx`.
  - The build's classification block: `ClassificationSection.tsx`.
- `WorksWithPicker` is imported only by `pages/Upload.tsx`'s blueprint path; checked below.

## Plan

- Part 1: a `logo` on every stack value (tool's for registry-built values, `logos.csv`'s for the base list); `markFor({ stack })`
  by id or label -> verified by: `lg03.stack.test.ts` (by id, by label, a missing row has none, the csv agrees).
- Part 2: the logo before the name, size 14, in the four places -> verified by: render tests on each place.
- Part 3: `WorksWithPicker` asks `markFor` by name -> verified by: a test that its names resolve.
