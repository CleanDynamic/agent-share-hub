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

Found while doing the work:

- **The new lists sit beside `FACETS`, not in it.** `Facet` stays the 15 lists, so the Builds table's column picker, the Builds search (`findAcross`) and `FROZEN_IDS` are unchanged. The record's 35 lists are `RECORD_LISTS`; `List` is either kind, and `LISTS` and `LIST_LABEL` hold both. `valueOf`, `isKnown`, `ancestorsOf`, `findValues` and the rest take any `List`.
- **States live in `declared.states`,** one per answer key, not inside the answer's array. An answer with values drops its state on read. This keeps every `Entry[]` reader as it is, and a state can never reach `facets` or `classification_custom_entries`.
- **`scope` is per list,** as `derived` is list by list, from one table (`SCOPE_OF` in `record.ts`) that the reader and `deriveClassification` share. It is optional in the type and always set by both, so a version 1 build whose tiles have not changed is not written again by the derived-values write.
- **Derived tools are all `used` today.** No rule reads a tool from a prompt's words, and nothing yet marks the route a reader takes (CL-05), so `mentioned` and `required` are written only by the builder for now.
- **No Setting, Data or Age value is upgraded.** `migration.csv` gives none of them one successor. The upgrade is written generally, so a successor added to the CSV is picked up.
- **`execution` and `where-it-ran`.** `migration.csv` names `execution:on-your-device` as `method:local-models`' successor; the register's list is `where-it-ran`. Its action is `recompute`, so nothing reads it here.
- **Legacy values.** "Legacy" is the register's `legacy` flag. A legacy value writes no key of its own; its headings that are still offered are written, so an old build is still found under them (the moved "Lesson planning" keeps `field:education`). The fixture snapshot in `frozenIds.test.ts` loses exactly five keys: `technique:classification` (three builds) and `technique:single-agent`, which the rules still derive but which moved to other lists, and `field:education.primary-teaching.lesson-planning`. Setting, Data and Age are not register lists: their keys are still written while the Card still offers them (until CL-07).
- **The three moved Field values are legacy in the register,** so the migration has no rows for them. Its 141 rows are all Tools and stack (139 values; two have a second heading).
- **Every derived row in "From the build" now offers Dispute,** as `DISPUTABLE_FACETS` went (Decision 10). This is the one visible change.
- **`TAXONOMY_VERSION` is 2,** as its comment asks when the lists grow. The record's own version is the new `CLASSIFICATION_VERSION` (2), which `emptyClassification`, `applyDraft` and the derived-values write now use.
- **`applyDraft` keeps the answers the Card doesn't edit.** It rebuilt `declared` from six keys, which would have dropped every version 2 answer on Save.
- **The migration** is `20261231120000_cl04_facets_moved_values.sql` (the latest existing one is `20261230120000`). It is written by `scripts/classify/build-cl04-migration.ts`. It turns `trg_builds_updated_at` off for its one statement, so no build looks edited (which would also renew SV-21 request claims). It was run against an empty Postgres 16 with a stand-in `builds` table: it parses, adds the new heading, removes nothing, leaves `updated_at` alone and changes nothing on a second run.
- **The GBP band** counts `quantity` (three seats at £6 a month is £18), and a range whose ends fall in different bands has none.
