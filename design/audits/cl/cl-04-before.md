# CL-04: before

Read against main at `5b6dcd9` (19 December 2026). The series was written against `359d41508`; where the code differs it is listed under Differences. CL-01, CL-02 and CL-03 have merged (`d209dba`, `4b6ddff` and `9ff510b` are on main).

## Assumptions

### `Classification` and `Declared` in `types.ts`

- `Classification` is `{ version: number; declared; derived; disputes; questions_dismissed }`. Confirmed.
- `Declared` is `{ field, task, setting, data: Entry[]; age: string | null; stack: Entry[] }`. `Entry` is `{ id } | { custom }`, with `primary: true` on the first Task.
- `derived` is `Partial<Record<Facet, { values: string[]; from: string[] }>>`, one entry per list. A name the lists don't know is `custom:<text>`.
- `disputes` is `Partial<Record<Facet, { values; reason; at }>>`.
- The version written is `TAXONOMY_VERSION` (1), from `emptyClassification`, `applyDraft` (`classificationCardModel.ts`) and the derived write in `useClassificationCard.ts`. There is no record version of its own.

### `readClassification` and version 1

- In `facets.ts`. It reads anything that is not an object as an empty classification and drops malformed entries. It reads `version` as stored, and does nothing different for any version: there is only version 1 today.
- It is called by `getClassification` (`storage.ts`) and by `NOT_LIVE`. Nothing writes a classification except `writeClassification`, called from the builder's Save (`applyDraft`) and from the derived-values write when the tiles change (`useClassificationCard.ts`).
- `applyDraft` rebuilds `declared` from the draft's six keys only. Any other key in `declared` would be lost on Save.

### `computeFacets` and the key format

- Keys are `<facet>:<id>`, sorted. Field, Task, Setting and Tools and stack bring every ancestor (walked with `ancestorsOf`, never from the id). Data and Age bring the value alone. The derived lists (`DERIVED_FACETS`) go through `shownValues`, so a dispute replaces the derived value.
- Custom entries and unknown ids are never written (`isKnown`). Legacy register values are written today: `isKnown` is true for them.
- The derived lists are `built`, `role`, `technique`, `modality`, `method`, `autonomy`, `stack`, `oversight`, `skill`, `cost`. `DISPUTABLE_FACETS` is `oversight`, `skill`, `cost`, `built`, read by `ReadFromBuild.tsx` to offer "Correct this".

### `classification_facets` (CA-16 migration, `20261022120000_ca16_classification.sql`)

- `SELECT facet, count(*) FROM builds b, unnest(b.facets) facet WHERE <gallery predicate> GROUP BY facet`. It counts a key once per build that holds it: a group counts each build once because `computeFacets` writes the group key once.
- It reads keys as text: a new list's keys (`use-context:work`) are counted with no change to the function.
- The view `classification_custom_entries` walks every array under `declared` for `{ custom }`. New declared lists that are arrays of entries are read by it with no change.

### The register's new lists

- 35 lists in `register.generated.ts` that `taxonomy.ts` does not have. Each row is flat (no parents) in the lists this prompt records, except `information`, which is also flat.
- `migration.csv` names a successor list `execution` (`method:local-models` -> `execution:on-your-device`). The register's list is `where-it-ran`.
- `migration.csv` gives one successor to no Setting, Data or Age value: all 25 Setting rows say "copy where one successor; builder review otherwise" with no `new_ids`, Data says "recompute", Age says "never offered". So none is upgraded today; the code does it whenever the CSV gives one.

### Moved and regrouped values (for the migration)

- 139 rows say `regrouped` (all Tools and stack) and 3 say `moved` (Field). Each keeps its id, and its parent changes in CL-03. Stored `facets` carry the old ancestor (`stack:models`), not the new one (`stack:model-families`).
- 4 more rows say `moved to ...` another list (`technique:classification`, `technique:extraction`, `technique:single-agent`, `method:local-models`). Their action is `recompute`, and a value in another list is not an ancestor.

### The states

- `states.ts` (CL-00) has `ANSWER_STATES` and `STATES_COPY`, the step windows' four.

### Who reads the lists

- `FACETS` (the 15 lists) is read by the Builds classification table's column picker (`classificationModel.ts`), `findAcross` (the Builds search), `oldIds.test.ts`, `frozenIds.test.ts` and `taxonomy.test.ts`. `FROZEN_IDS` is typed `Record<Facet, ...>`.

## Plan

- Part 0: this file -> verified by: reading the code and the CSVs (no test).
- Part 1: `CLASSIFICATION_VERSION = 2`; the record's new lists join the taxonomy beside `FACETS` (`RECORD_LISTS`, `List`), read from the register; `Declared` gains the 25 answers and `states`; `readClassification` upgrades version 1 in memory (one-successor moves, a `scope` on every derived list, `used` on every derived tool); `shownValues` and disputes work on any list; `DISPUTABLE_FACETS` goes; `applyDraft` keeps the answers the Card does not edit -> verified by: `facets.test.ts`, `record.test.ts`, `classificationCardModel` tests.
- Part 2: `declared.stack` entries carry `role`, `relation` and `pinned` (two at most); derived tools carry `relations` (`used` from steps) -> verified by: `record.test.ts`, `derive.test.ts`.
- Part 3: `cost_estimates` read and checked; `gbpBandOf` works the band out for display only -> verified by: `cost.test.ts`.
- Part 4: `computeFacets` writes the new lists and `tool-role:<id>`, never a state, a custom entry, a legacy value or a `mentioned` tool; the migration `<timestamp>_cl04_facets_moved_values.sql`, written by `scripts/classify/build-cl04-migration.ts` from `migration.csv` -> verified by: `facets.test.ts`, `movedFacets.test.ts` (the file's `VALUES` match `migration.csv`).
- Checks: `npm test`, lint, typecheck.

## Differences

- **Branch.** The prompt asks for `cl-04-record`; this session must work on `claude/jolly-cray-0naz06`.
