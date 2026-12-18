# CL-01: before

Read against main at `3308700` (18 December 2026). The series was written against `359d41508`; where the code differs it is listed under Differences.

## Assumptions

### How `parse` builds ids today

- `parse(facet, block, options)` (`src/lib/classify/taxonomy.ts:86`) reads an indented text block, two spaces a level.
- A line's segment is the `#slug` after its label when given, otherwise `slugOf(label)`.
- Its id is `${parent.id}.${segment}`, or the bare segment for a root. `parent` is the parent's id; `depth` is its indent.
- So an id is its whole parent path: moving a value under another heading, or giving a heading a new slug, changes the id of the value and everything beneath it. Confirmed, as the prompt says.

### How `stackValues` builds tool ids

- `stackValues` (`taxonomy.ts:879`) parses `STACK_BASE` with `parse`, so the base list's ids are paths too (`models.claude`, `languages.python`).
- It then adds every registry tool not already listed as `${GROUP_OF_TOOL[tool.group] ?? "applications"}.${tool.id}`, with `parent` the group's id and depth 1 (`ai-applications.claude-code`, `ai-frameworks.langgraph`).
- Confirmed. CL-01 keeps both forms of id as they are.

### Every place that splits an id on `.` to find its parent or ancestors

Searched `src/` and `supabase/` for `split(".")`, `lastIndexOf(".")` and `` startsWith(`${…}.`) `` in every file that reads the classification lists.

- `isTechnicalField` (`taxonomy.ts:1083`): `TECHNICAL_ROOTS.has(id.split(".")[0])`. Read by `ClassificationPicker.tsx:76` to put "Technical ›" before a Field path.
- `regulatedArea` (`facets.ts:108`): `REGULATED_FIELD_ROOTS.includes(entry.id.split(".")[0])`.
- **Not splits already:**
  - `addWithAncestors` (`facets.ts:96`) calls `ancestorsOf`, which already walks `parent` through `valueOf` (`taxonomy.ts:1006`). It never splits the id. It does not know extra parents.
  - `pathOf` walks `ancestorsOf` too.
  - The filter tree (`buildsModel.ts:62`, `panelValues`) picks values by `depth` (0, or 1 for Tools and stack), not by id.
  - The table (`buildsModel.ts`, `BuildsTableView.tsx`) and the cards (`classificationModel.ts`, `FeedPost.tsx`, `ClassificationSection.tsx`) look values up by `valueOf` / `labelOf` and split only `<facet>:<id>` keys on `:`, never an id on `.`.
  - `ClassificationPicker.tsx:72` and `SandboxCard.tsx:190` split `pathOf`'s label path on " › ", not an id.
  - `stackFor`'s `GROUP_ORDER` sorts by `value.parent`, not by id.
- So two places split ids: `isTechnicalField` and `regulatedArea`. Both become walks up `parent`.

### Other facts the prompt states

- `valueOf` and `BY_KEY` (`taxonomy.ts:965` to `971`): a map of `<facet>:<id>` to value. Confirmed; unchanged.
- `TAXONOMY` holds 703 values in 15 lists (counted in CL-00). `design/reference/classification/register/migration.csv` lists 703 rows, and every `(list, old_id)` pair there is an id in `TAXONOMY` and the reverse: no difference (checked with a one-off dump, not committed).
- `src/dev/fixtures` has fixture builds (`iht.ts`, `ca21.ts`, `ca22.ts`, `ca27.ts`, `connected.ts`, `mapSandbox.ts`, the `vision/` fixtures and others). Only some carry a `Classification`; the `computeFacets` check runs over every exported `Classification` found there, and over the classifications `deriveClassification` makes for the fixture graphs.

### migration.csv, read for Part 3

- 626 rows keep their id (kept 376, regrouped 139, renamed 103, label changes 4, moved 3, added 1).
- 77 rows are split, moved to another list, or kept only to label old builds. Of those, 9 name successors (`new_ids`); a successor in another list carries that list's prefix (`payment:`, `ai-function:`, `execution:`).
- One quirk: `data.business-intelligence.dashboards` is in the code today but marked `added`. Its id is kept either way.

## Differences

- **Branch.** The prompt asks for `cl-01-ids`; this session must work on `claude/gallant-edison-ihzmy4`, so the work is there.
- **`ancestorsOf` already walks `parent`.** The prompt reads as if `addWithAncestors` split ids; it does not. It now also walks `parents`.
- **Paths for display.** `pathOf` walks only the main `parent`, so an extra browse parent never changes a value's path ("Area › Field").

## Plan

- Part 0: this file -> verified by: reading the code (no test).
- Part 1: `src/lib/classify/frozenIds.ts`, every id in `TAXONOMY` today by list, checked in -> verified by: `src/lib/classify/frozenIds.test.ts` (every frozen id resolves in its own list; same set as `migration.csv`).
- Part 2: explicit ids (`Label {id}` in `parse`), optional `parents`, `isTechnicalField` and `regulatedArea` walk `parent` -> verified by: `frozenIds.test.ts` (a value moved under a new heading in a fixture block keeps its id and takes the new ancestors), `computeFacets` unchanged for every fixture build, the existing taxonomy and facets tests.
- Part 3: `src/lib/classify/oldIds.ts` with `successorsOf` and `isLegacy`, from a hand list of `migration.csv`'s 77 changed rows -> verified by: `src/lib/classify/oldIds.test.ts`.
