# CL-08 before: filters

## What is there

- `BuildsFiltersDialog.tsx`: the frame, 820 by 640, centred, with the search and the order control in its header.
- `BuildsFiltersView.tsx`: `FILTER_GROUPS` (Classification, Rebuilds and likes, Structure, OpenBuilds) as a left column with Saved above it, and one group's filters on the right. Sections are `word`, `range` or `scale`.
- `BuildsFiltersPhone.tsx`: the same filters as 52 tall rows that open in place, on a full sheet, with the saved sets on a sheet of their own.
- `buildsModel.ts`: `panelSections` draws the 14 `PANEL_FACETS`, Harness (Tools and stack) and Model. `SCALE_FACETS` keep the taxonomy's order; Autonomy is the one `scale` section, four buttons.
- `gallery.ts`, `applyTableFilters`: `facetGroups` splits the keys by list. Each list is one `overlaps("facets", keys)` (OR within a list), and each is a clause of its own (AND across lists). Tools go through `stackClause`: `facets.ov` or a spelling in `made_with`.
- "Find a filter" matches a filter's name only. "Order values" is Most builds or A to Z.
- Counts come from the `classification_facets` RPC: builds for each key over the whole gallery, not the current results.
- `bridges.ts` (CL-03) has the 20 searches; nothing draws them yet.

## Assumptions

- **The order control goes.** The picture has none, and every list is now "most used first". Lists with an order of their own keep the register's.
- **The search headings of Subject** are the register's first two levels (268 values). The third level is found by "Find a filter".
- **A list under More shows when a build has one of its values, or when one is on.** It offers the values with builds, and the ones that are on.
- **An old filter in a saved link stays usable.** A key of a list that is no longer offered (Setting, Skill needed, Autonomy) shows under More while it is on, so it can be taken off.
- **Search leaves out the eight old lists** that the register's lists replaced.
- **"Used for" holds one role.**

## Differences from the prompt

- The work is on this session's branch, not `cl-08-filters`.
- **Language, Model size and Licence are not drawn.** Nothing stores a key for them: Language is a free tag no window asks for, and the register has no list for the other two. By the rule above they would never show.
- **Model** (the models the steps used) was in Classification and is not in the prompt. It stays, under More.
- **Requests for help** was the only filter of the OpenBuilds group, which the prompt drops. It moves to Rebuilds and likes.
- "Builds must match" (BF-14) is not in the picture. It stays, above "Add a column for each filter".
- Sends nothing comes first, as in the picture.
- "All selected" keeps `made_with` as the second way in, as "Any selected" has: a build made before it was classified is found when `made_with` names every chosen tool.
- `classification_facets` counts a key, not a pair. "Supabase" with "Used for: Authentication" finds builds that use Supabase and have a tool used for sign-in; the array does not say which tool has the role.

## Plan

- Part 3: `isFacetKey`, `toolsAll` in the address, the `cs` clause -> verified by: `buildsTable.test.ts`, `galleryParams.test.ts`, `facets.test.ts`.
- Part 2: `filterLists.ts` and `panelSections` -> verified by: `filterLists.test.ts`, `buildsModel.*.test.ts`.
- Part 4: `findFilters` over every list, with the bridges -> verified by: `filterLists.test.ts`.
- Part 1: the window and the phone's sheet draw one body -> verified by: `BuildsFiltersView.test.tsx`, `BuildsFiltersDialog.test.tsx`, `BuildsPhone.test.tsx`, `BuildsPage.test.tsx`.
- Checks: `npm test`, lint, typecheck, pictures at 1440 and 390 beside `02-proposed-filters.jpg`.
