# CL-00: before

Read against main at `7363da9` (18 December 2026). The series was written against `359d41508`; where the code differs it is listed under Differences.

## Assumptions

### `src/lib/classify/taxonomy.ts`

- **`parse`** (line 86): reads an indented text block, two spaces a level. A line's id is `${parent.id}.${segment}` (a root is just `segment`), where `segment` is the `#slug` after the label if given, otherwise `slugOf(label)` (line 69: lower case, `&` to "and", every run of other characters to `-`). So an id is its whole parent path: moving a value or renaming a parent changes its id. Confirmed, as the README says.
- **`stackValues`** (line 879): parses `STACK_BASE`, then adds every registry tool (`TOOLS` from `@/lib/tools/registry`) not already listed, as `${group}.${tool.id}` under `GROUP_OF_TOOL[tool.group] ?? "applications"`.
- **`GROUP_OF_TOOL`** (line 857): chat, coding, builders, agents, image, video, audio, notes, design → `ai-applications`; automation, other, services → `applications`; the four `runtime-*` groups → `ai-frameworks`.
- **`DECLARED_FACETS`** (line 957): field, task, setting, data, age, stack.
- **`DERIVED_FACETS`** (line 959): built, role, technique, modality, method, autonomy, stack, oversight, skill, cost. (`stack` is in both.)
- **`DISPUTABLE_FACETS`** (line 961): oversight, skill, cost, built.
- **`FACET_LABEL`** (line 51): Field, Task, Setting, What was built, Role of AI, Techniques, Modality, Build method, Autonomy, Tools and stack, Data handled, Human oversight, Age suitability, Skill needed, Cost to use.
- **Counts** (all values, headings included; counted with a one-off test, not committed):

  | List | Values | Selectable |
  | --- | --- | --- |
  | field | 377 | 377 |
  | task | 44 | 37 |
  | setting | 25 | 20 |
  | built | 23 | 23 |
  | role | 3 | 3 |
  | technique | 24 | 24 |
  | modality | 10 | 10 |
  | method | 8 | 8 |
  | autonomy | 4 | 4 |
  | stack | 162 | 154 |
  | data | 7 | 7 |
  | oversight | 4 | 4 |
  | age | 3 | 3 |
  | skill | 3 | 3 |
  | cost | 6 | 6 |
  | **total** | **703** | |

  703 matches `register/migration.csv`, and each list's count matches its rows there.
- `TAXONOMY_VERSION` is 1 (line 14).

### `src/lib/classify/derive.ts`: the README's rules, today's lines

| Rule | README | Today |
| --- | --- | --- |
| A live link (or a linked result) makes Web app | 281 | 281 (`hasDeployed`, from `live_url` or any result with a link) |
| Two or more agents, or a team, make Multi-agent system | 303 to 304 | 303 to 304 |
| One agent makes Autonomous agent | 305 | 305 |
| Any Decision makes AI feature in a product | 306 | 306 |
| An MCP tool plus a created repository makes MCP server | 311 | 311 |
| Deployed with an agent, any Decision or any schedule: Runs on AI | 325 to 331 | 325 to 331 (`runsOnAi` at 326, added at 331; "both" when a result came from a prompt) |
| The least guarded agent sets Autonomy, Fully autonomous | 432 to 440 | 431 to 440 (`autonomyFromApprovals` in `src/lib/build/agentFields.ts:198` picks the least guarded; scheduled agents without approval wording are Fully autonomous at 440) |
| Fully autonomous means No review | 451 | 451 |
| A repository link means Writing code; nothing means No coding | 460 to 466 | 460 (writing code, `hasRepoUrl` included) and 466 (no-coding with no evidence) |

Also seen: line 480 adds `cost-not-stated` when there is no paid tool and no estimate. Nothing derives "Free plans are enough"; it is only ever chosen by a dispute.

### `src/lib/classify/suggest.ts`

- `COMMON` (line 14): single words never scored alone (data, code, app, web, free, model, …).
- `TASK_FROM_DERIVED` (line 17): derived value → Task. Includes `built:web-app → create.code` and `built:script-or-tool → create.code`, which is the "Task: Code because it is a web app" case.
- `DATA_HINTS` (line 33): five regexes → health, student or child, financial, confidential business, public data.
- `scoreText` (line 64): every 1- to 4-word n-gram matched against labels (×2) and synonyms (×1), times its length; single words under 3 letters or in `COMMON` skipped. No context check, so a single label word ("charity") scores.

### `src/lib/classify/facets.ts`

- `computeFacets` (line 92): `<facet>:<id>` keys. Field, Task, Setting and Stack declared entries bring their ancestors (`addWithAncestors`, line 96); data and age do not; every derived facet's shown values bring their ancestors. Custom entries never appear.
- `addWithAncestors` (line 96): the value plus `ancestorsOf(id, facet)`, each only if `isKnown`.
- `regulatedArea` (line 107): a declared Field under `medicine`, `law`, `finance` or `quant-finance` (`REGULATED_FIELD_ROOTS`, taxonomy line 1060), or declared data `health-data`, `student-or-child-data` or `financial-data` (`REGULATED_DATA`, line 1063).
- `shownValues` (line 70): a dispute with values replaces the derived values (provenance "stated"); otherwise derived ("derived"), or "none".

### `types.ts`, `storage.ts`, the migration

- Stored shape (`Classification`): `version`, `declared` (field, task, setting, data, stack as `Entry[]`; `age` a string or null), `derived` (per facet `{ values, from }`), `disputes` (per facet `{ values, reason, at }`), `questions_dismissed`. `version` is written as `TAXONOMY_VERSION` (1).
- A missing column: `isMissingColumn` reads only the error code (42703 or PGRST204). A read returns `NOT_LIVE` (`live: false`); a write returns `{ written: false, missing: true }` and no more writes are tried this session. Nothing throws for a missing column.
- `classification_facets(thresholds jsonb)` in `supabase/migrations/20261022120000_ca16_classification.sql` (line 31): SQL, STABLE, SECURITY INVOKER, `search_path = public`; counts each value of `unnest(facets)` over published or gallery builds passing the shape's completeness threshold; returns `[{ value, count }]` ordered by count then value.

### `src/lib/classify/lines.ts`

- `classificationLines` (line 50): line 1 is the first two stack labels joined " + ", then the first built, role and skill values (at most four); line 2 is the first Field, the primary Task and the first Setting; `regulated` from `regulatedArea`.
- `REGULATED_TAG` = "Regulated area"; `REGULATED_NOTICE` = "This build works in a regulated area. Check the rules that apply to you before using it."
- Readers of the two:
  - `src/components/classify/ClassificationBits.tsx:7, 56` (the tag);
  - `src/components/build/ClassificationSection.tsx:11, 139, 189` (the notice) and its test (93 to 94);
  - `src/pages/site/builds/classificationModel.ts:17, 103` (the tag in a card's subtitle);
  - the vision fixture `src/dev/fixtures/vision/builds-classification.ts:11, 114` (the tag).
  - Also: `src/components/gallery/FeedPost.tsx:326` reads `lines.regulated` for its `RegulatedTag`.

### The screens

- `src/pages/site/compose/SandboxCard.tsx` (529 lines): the "Classification" sheet. Rows: Summary, Field, Task, Setting, Tools and stack, Data handled, Age suitability, Read from your build (disputes), Build details. Suggestions from `suggestFor` for field, task, setting, data and stack.
- `src/pages/site/compose/CardPreview.tsx`: the card preview from `classificationLines`.
- `src/pages/site/builds/BuildsFiltersDialog.tsx`: the one Filters dialog frame (BF-06).
- `src/pages/site/builds/BuildsFiltersView.tsx`: `FILTER_GROUPS` = Classification, Rebuilds and likes, Structure, OpenBuilds (line 36).
- `src/pages/site/builds/BuildsFiltersPhone.tsx`: the same groups as sheets.
- `src/pages/site/builds/buildsModel.ts`: `SCALE_FACETS` = autonomy, age, skill, cost (line 53); `PANEL_FACETS` (line 59) = every facet but stack, with stack inserted after the ninth (autonomy) and named "Harness" (`HARNESS_LABEL`, line 56); autonomy is drawn as a scale; Model joins the Classification group. `panelSections` at line 160.
- `src/pages/site/builds/BuildsClassificationView.tsx` and `classificationModel.ts`: one card per build, a row per chosen facet (`DEFAULT_FACETS`: field, task, built, technique, autonomy, stack, data, cost), labels from `FACET_LABEL`, "Regulated area" in the subtitle.
- Table column groups (`COLUMN_GROUPS`, `buildsModel.ts:563`): Identity, Classification (built, field, works, cost, task, setting, role, technique, modality, method, autonomy, data, oversight, age, skill), Rebuilds and likes, Structure, OpenBuilds; `GROUP_ORDER` in `BuildsTableView.tsx:584`.
- `src/components/build/ClassificationSection.tsx`: the build page's section: lines, label and value rows, the Regulated notice.
- `src/components/gallery/FeedPost.tsx`: does not draw `line1`/`line2`. It draws the facts line (`classificationFacts`: What was built · Role of AI · Skill needed, line 121) and the Regulated tag (`lines.regulated`, line 326).

### The query (`src/lib/build/gallery.ts`)

- Search: each term is mapped through the lists (`classificationKeysFor`) and adds `facets.ov.{…}` to the `or` (line 859).
- Filters: `facetGroups` groups keys by facet; each facet is an `overlaps("facets", keys)` (OR within a facet, AND across facets); Tools and stack uses `stackClause` (line 1068): `facets.ov.{…}` or `made_with.ov.{…}` with the tools' spellings (line 1148 to 1149).

### What AG left in place

- **AG has not run.** Only the AG prompts and reference merged (PR #623, `aac052b`); no AG-00 to AG-09 commit is on main. So CL-06 must stop at its Part 0 until AG-09 merges (series README, "When it runs").
- Today: Manual steps exist (`kind === "manual"`), and an Approval step is a manual tile with `payload.gate` (`derive.ts:425`). Checks are read in `derive.ts` (`checks`, spot checks at 450). Tool calls are `payload.tools_used` on an MCP tool (`src/lib/build/graph.ts:3738`, written in `src/lib/build/setup.ts:520`).

### The states (for Part 2)

- WD already exports the four states: `DATASET_STATES` and `DATASET_STATE_LABEL` in `src/lib/build/sourceTiles.ts:83 to 85` (and the same four as `CODE_STATES` in `codeFields.ts:18`). Part 2 reuses `DATASET_STATES` and `DATASET_STATE_LABEL` rather than writing new ones.

## Plan

- Part 0: this file -> verified by: reading the code (no test).
- Part 1: CONNECTIVITY.md: the series' word table, the Result row, a "Classification" subsection; no screen -> verified by: reading the diff.
- Part 2: `src/lib/classify/states.ts`, reusing WD's states, with `stateOf` -> verified by: `src/lib/classify/states.test.ts`.
- Part 3: `e2e/classification/frames.spec.ts` and its overlay scripts, skipped unless `CL_FRAMES=1` -> verified by: typecheck, and `npx playwright test e2e/classification --list` showing it skipped.

## Differences

- **Branch.** This session must work on `claude/modest-planck-jyuy0c`, not `cl-00-foundation`.
- **Base.** main is at `7363da9`, past `359d41508`. Between them only `buildsModel.ts` changed in these files: CM renamed "Still open" to "Requests for help". No classification logic changed.
- **Line numbers.** The Autonomy rule starts at 431, not 432.
- **FeedPost's two lines** are the facts line and the Regulated tag, not `line1`/`line2`.
