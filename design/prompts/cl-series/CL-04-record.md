# CL-04: the record

Branch `cl-04-record`. Pull request title: **CL-04 classification record version 2**.

Decisions 5, 7, 8, 10, 14, 15 and 16. Nothing visible changes except where an old screen reads a renamed list.

## Part 0

Plan file. Record:
- `Classification` and `Declared` in `types.ts`;
- `readClassification` and how it handles version 1;
- `computeFacets` and the facet key format (`<list>:<id>`);
- `classification_facets` in the CA-16 migration, and how it counts keys.

## Part 1: version 2

`Classification.version` becomes 2. `readClassification` upgrades version 1 on read, in memory, and never writes it back until the builder saves.

**`declared` keeps** `field` (shown as Subject) and `task`. It gains:

| Key | List | Notes |
| --- | --- | --- |
| `use_context` | use-context | up to two |
| `audience` | audience | |
| `research_context` | research-context | |
| `organisation_type` | organisation-type | |
| `organisation_size` | free number of people, optional | |
| `app_pattern` | app-pattern | |
| `stage` | stage | one |
| `deployment` | deployment | per deployable result (CL-05) |
| `reuse_terms` | reuse-terms | per file or result |
| `content_notices` | content-notices | |
| `sensitive_use` | sensitive-use | |
| `information` | information | |
| `information_sources` | information-sources | |
| `code_changes` | code-changes | the route a reader takes |
| `setup` | setup | the route a reader takes |
| `payment` | payment | several can apply |
| `cost_estimates` | records | see Part 3 |
| `ai_making` | ai-making | |
| `ai_when_used` | ai-when-used | |
| `where_it_ran` | where-it-ran | |
| `language` | BCP 47 tags | content language, not programming language |
| `based_on` | based-on, plus `target` (a link or name) and `changed` (the builder's words) | no result status |
| `rebuild_time` | rebuild-time | |
| `accessibility` | accessibility | |
| `review` | review | |

- **Every declared answer** can hold a list value, a custom entry, or one of the four states (`states.ts`).
- **`declared.setting`, `age` and `data` stay readable.** They are upgraded where the register's `migration.csv` gives one successor. Otherwise they are left as they are and shown in the builder's window as "Choose again" (CL-07).
- **`derived` stays** list by list. Each derived value gains `scope`: `made_with`, `result` or `to_rebuild` (Decision 8).
- **`disputes`** may now name any derived list (Decision 10). `DISPUTABLE_FACETS` goes.

## Part 2: tools with a role and a relation

`declared.stack` entries gain:
- `role`: a tool-role id;
- `relation`: `mentioned`, `used`, `required`, `optional` or `made_here`.

Derived tools carry `relation` too:
- a tool named only in a prompt's words is `mentioned`, and never counted in `facets`;
- a tool a step used is `used`;
- a tool on the route a reader takes is `required`.

Two tools may be `pinned: true` for the card line (Decision 13).

## Part 3: cost estimates

`cost_estimates` is a list. Each estimate has:

| Field | Holds |
| --- | --- |
| `stage` | `rebuild`, `run` or `use` |
| `amount` | a number, or `{ min, max }` |
| `currency` | ISO code |
| `unit` | per month, per run, per 1M tokens, one-off |
| `quantity` | how many units |
| `workload` | the builder's words |
| `required` | true or false |
| `checked` | date |
| `source` | link or "builder" |
| `excludes` | the builder's words |

- The GBP bands are display only, worked out from a monthly estimate in GBP. They are never stored.
- `cost_monthly` and `cost_setup` on the build keep working for old builds.

## Part 4: facets

`computeFacets`:
- writes keys for every new list a build answers;
- never writes a key for a state, a custom entry, a legacy value or a `mentioned` tool;
- writes a tool's role as `tool-role:<id>`.

Write the migration `supabase/migrations/<timestamp>_cl04_facets_moved_values.sql`. It:
- adds, to stored `facets`, the ancestor keys of values that moved under a new heading in CL-03;
- reads its mapping from `migration.csv` rows whose outcome says moved or regrouped, written into the SQL as a `VALUES` list;
- removes nothing.

Never apply it. Until it is applied, a moved value filters correctly once its build is saved again.

## Checks

- **Unit tests:**
  - a version 1 record upgrades and reads the same values;
  - states are never in `facets`;
  - a `mentioned` tool is never in `facets`;
  - a dispute on any list replaces the derived value in `shownValues`;
  - a cost estimate in USD shows no GBP band.
- `npm test`, lint, typecheck.
- **Migration:** the SQL parses (`supabase db lint` if available, otherwise a dry read). Its `VALUES` rows match `migration.csv`.
