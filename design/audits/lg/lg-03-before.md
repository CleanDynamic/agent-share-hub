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

## Result

- Part 1: `TaxonomyValue.logo` (stack only). The base list reads `STACK_LOGOS` (88 labels, from `logos.csv`); a value built
  from the tool list takes `tool.logo`. `markFor` takes `stack` (id, else label through `stackFor`) and `name` (tool, then
  stack, then `NAME_MARKS`: 42 names only the old picker holds, from `logos.csv`). Order: tool, model, lab, stack, name.
  `ModelMark` passes `stack` and `name` through, so no place imports a logo.
- Part 2: the logo before the name, through `ModelMark`:
  - Builds filters: the Harness/Tools and stack checklist (`WordOption.stack`, set by `facetOptions`), 14 on desktop, 16 on
    the phone sheet (its text is 15).
  - Classification chips: `ChosenValue` (`stack` prop), the chosen values and the "from the build" values, 14.
  - The composer's classification picker: each typeahead row of the stack facet, 14.
  - The build's classification block: each stack value, 14.
- Part 3: `/upload/blueprint` is still reached: remixing a remixable post on `/content/:id` navigates there
  (`ContentDetail.tsx`), and a draft of the wrong type is redirected there. So the old picker was polished: its grid and
  chosen pills ask `markFor({ name })`.

## Differences from the prompt

- **"The size each place already uses for a tool's logo."** None of the four places drew a logo before, so 14 (the inline size
  used beside 12-13px text) was taken; 16 on the phone filter sheet.
- **The active-filter chips above the Builds table** were not changed: the prompt lists the filters and the classification
  chips, and the chips on Builds are a separate piece (`ActiveFilterChip`).
- **The dev fixture** for the Builds filters (`vision/builds-table.ts`) gives its Tools and stack options their value, plus
  three more (Python, Supabase, SQL), so the picture shows the logos and a missing row.

## Questions

- **The build's classification block overflows on desktop** when a build has many stack values: `Row`'s value is
  `flex-shrink: 0`, so a long value line never wraps, and the logos add width (see `pictures/lg03-classification-1440.png`,
  six values). This was true of long plain text before LG-03. Should the value wrap? (Answered below: yes.)

## Answers (follow-up)

- **The classification row wraps.** `Row`'s value now shrinks and wraps (right-aligned) and the label keeps its width, so a row
  is never wider than its column; this covers long plain text too, in every `Row`. In the classification block each logo and its
  name are one `nowrap` unit, so the units wrap and never break inside (`pictures/lg03-classification-wraps-1440.png`).
- **Codeium and Windsurf.** `logos.csv` was right: Windsurf became Devin Desktop on 2 June 2026, so Windsurf takes `devin-color`
  and Codeium the `windsurf` mark. The reference README now says so.
