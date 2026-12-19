# CL-03: before

Read against main at `52bda25` (19 December 2026). The series was written against `359d41508`; where the code differs it is listed under Differences. CL-01 and CL-02 have merged (`d209dba` and `4b6ddff` are on main).

## Assumptions

### The register's columns

`design/reference/classification/register/register.csv` has the twelve columns the prompt names, in this order: `list`, `id`, `label`, `parent`, `search_terms`, `change`, `old_ids`, `shown`, `assigned`, `rule`, `source`, `note`. Confirmed.

- `search_terms` is separated by `; ` (never `|`); at most six terms; none repeats its label.
- `rule` holds 133 distinct texts across 1,378 rows.
- `assigned` is empty on 29 rows: the 25 Tools headings (`added`), the 3 moved Field rows (`legacy`) and the left-out row.

### Its counts

1,378 rows. The reference README's counts all hold:

| By `change` | Rows |
| --- | --- |
| added | 742 |
| kept | 376 |
| regrouped | 139 |
| renamed | 107 |
| split | 8 |
| moved | 5 |
| left out | 1 |

| By `shown` | Rows |
| --- | --- |
| more | 579 |
| specialist | 484 |
| first | 288 |
| detail | 23 |
| legacy | 3 |
| left out | 1 |

By list: field 703, stack 229, technique 97, task 62, built 41, ai-function 17, tool-role 17, information 14, sensitive-use 12, app-pattern 12, lifecycle 12, input 11, output 11, method 11, compute 8, use-context 7, review 7, content-notices 7, ai-interaction 7, backbone 7, audience 6, stage 6, autonomy 5, organisation-type 5, payment 5, accessibility 5, based-on 5, research-context 4, setup 4, where-it-ran 4, deployment 4, reuse-terms 4, rebuild-time 4, generative-process 4, ai-when-used 3, information-sources 3, code-changes 3, model-access 3, sequence-structure 3, ai-making 2, information-route 2, parameter-organisation 2.

There is no `register/README.md`; the counts are in `design/reference/classification/README.md`, "Register".

`migration.csv` has the 703 ids of `FROZEN_IDS`. Its outcomes split into 626 that carry on (kept 376, regrouped 139, renamed 104 written as `renamed: <label>`, moved 3, label changes 4, and one row written `added`) and the 77 `oldIds.ts` names (splits, moves to another list, old headings, the old age and cost bands, and the lists CL-04 recomputes).

`bridges.csv` has 20 rows, columns `query`, `destination`, `relationship`, `warning`. `destination` is free text, not ids.

### Every reader of `synonyms`

- **Search:** `findValues` and `findAcross` (`taxonomy.ts`); `findValues` feeds `ClassificationPicker` (the Card's lists); `findAcross` feeds the Builds search (`gallery.ts:822`).
- **Suggestions:** `namesOf` in `suggest.ts`.
- **Tools matching:** `STACK_INDEX` (`stackFor`), which every derived tool goes through; `stackValues` (registry aliases).
- **The filter search:** none of its own. The Builds filter panel (`buildsModel.ts`, `panelValues`) lists values by `depth`, and its search goes through `findAcross`.
- **Tests:** `taxonomy.test.ts` ("at most five synonyms", "gives most values a synonym").

### Lists the register names that the code doesn't have yet

`ai-function`, `tool-role`, `information`, `sensitive-use`, `app-pattern`, `lifecycle`, `input`, `output`, `compute`, `use-context`, `review`, `content-notices`, `ai-interaction`, `backbone`, `audience`, `stage`, `organisation-type`, `payment`, `accessibility`, `based-on`, `research-context`, `setup`, `where-it-ran`, `deployment`, `reuse-terms`, `rebuild-time`, `generative-process`, `ai-when-used`, `information-sources`, `code-changes`, `model-access`, `sequence-structure`, `ai-making`, `information-route`, `parameter-organisation`. In this prompt they are rows in the generated module only; CL-04 adds them to the record.

### Lists the code has that the register doesn't hold

`setting`, `role`, `modality`, `data`, `oversight`, `age`, `skill`, `cost` have no rows under their own key: `migration.csv` splits each into the new lists above. Their values stay as they are until CL-04 gives the record its new lists.

### What else the code reads that the register lacks

- Field's two entry points (`=>` in today's text: Mathematics and data, Engineering and technology).
- Field's branch (general or technical): the register has no column; a root's `source` is `technical` for every technical domain and `general` for every general area.
- Technique group headings: 75 technique rows have a parent (`prompting-and-context`, `retrieval` and five more) with no row of its own; each child's `note` names the group (`Group: Retrieval`).
- Extra browse headings: two Tools rows say `Also under: <heading>` in `note`.

### Suggestions today on the inheritance tax build

`e2e/build-page/build.ts`, title, outcome and the ten prompts, with the build's own derived values:
- Field: Tax, Charities, Planning and memory, Serverless, Fashion, Financial planning.
- Task: Classifying and routing, Testing, Synthetic data, Planning and scheduling.
- Setting: Charity.

"charity" appears in four prompts: twice straight after "36%", once as "charity share", once in a list of chart labels.

## Plan

- Part 0: this file -> verified by: reading the code and the CSVs (no test).
- Part 1: the three CSVs in `src/lib/classify/data/`, `scripts/classify/build-register.ts`, its output `register.generated.ts` -> verified by: `register.test.ts` (the file matches what the script writes; counts; no `left out` row).
- Part 2: `taxonomy.ts` builds Field, Task, What was built, Techniques, Build method, Autonomy and Tools and stack from the register; legacy values readable but never offered; `oldIds.ts` reads the generated migration -> verified by: `frozenIds.test.ts`, `oldIds.test.ts`, `taxonomy.test.ts`, `register.test.ts`.
- Part 3: `searchTerms` replaces `synonyms` (kept as an alias), no cap -> verified by: `taxonomy.test.ts`.
- Part 4: `bridges.ts`, one resolution per CSV row, each warning a test -> verified by: `bridges.test.ts`.
- Part 5: single prompt words need context, quantities are skipped, `TASK_FROM_DERIVED` changes -> verified by: `suggest.test.ts` (the inheritance tax build, "36% charity rate").
- Checks: `npm test`, lint, typecheck.

## Differences

- **Branch.** The prompt asks for `cl-03-register`; this session must work on `claude/magical-mayer-ghw9se`.
- **Lists not in the register** (`setting`, `role`, `modality`, `data`, `oversight`, `age`, `skill`, `cost`) keep their text in `taxonomy.ts` until CL-04. Emptying them would break `FROZEN_IDS` and the Card. Their old values (the age and cost bands among them) are still offered until CL-04 gives their successors; `isLegacy` reports them as the migration says.

Found while doing the work:

- **Search words the register dropped.** 436 of today's values lose some or all of their synonyms in `register.csv` (for example `Postgres` for PostgreSQL, `RAG` for Retrieval, `Anthropic` and `Sonnet` for Claude). Tools matching (`stackFor`), the Builds search and LG-03's logo lookup depend on them. They are kept in `src/lib/classify/data/old-search-terms.csv`, exported once from `taxonomy.ts` at `52bda25` (never retyped), and the generator adds them after the register's own terms.
- **"A heading" on childless tasks.** The register's note says "A heading: never chosen itself." on all 25 top-level tasks, 18 of which have nothing under them (Brainstorm ideas, Plan lessons and the rest). A row is a heading only when its note says so and a value sits under it; the 18 can be chosen.
- **Technique group headings.** Seven technique parents (`retrieval`, `training-and-adaptation` and five more) have no row. Each is a heading that is never chosen, labelled from its children's `Group: <label>` note.
- **Postgres and Microsoft 365.** `register.csv` has no row from the registry (no `source` is `registry`), so the two tools it was meant to add are not in it. `stackValues` treats them as it does today: both are spellings of values already listed, so neither gets an entry of its own.
- **Registry tools the register lacks** keep today's id scheme (`applications.<tool>`, `ai-frameworks.<tool>`, `ai-applications.<tool>`) under the register heading their group maps to, so an id written today stays the same.
- **Field entry points and branch.** The register has neither. Mathematics and statistics still points to Data engineering, Scientific computing and Computer science foundations; Engineering and technology points to every technical root, now 15. A Field's branch is its root's `source`.
- **Legacy count.** `isLegacy` names 79 of today's ids, not 77: in the register's lists the register decides, so the Languages heading carries on (the register keeps that id) and the three moved Field rows are `legacy`.
- **Bridges.** Three relationships in `bridges.csv` are not one of the four words: `entity + role query` reads as composite, `scope disambiguation` as disambiguation, `close mapping` (MVP) as exact.
- **The inheritance tax build.** Its prompts say "charity" in four places: two straight after "36%" (now skipped), plus "charity share" (Step 17) and a chart label (Step 20). The two-prompt rule therefore still offers Charities, second after Tax. No word in the build or the register reaches Personal finance or Analyse numbers and statistics. The test pins what the rules give, and the prompt's target is an `it.todo`.
- **Outside `src/lib/classify`.** The build format's `classification.json` and guide (MC-04) are written from the taxonomy, so they were written again (`UPDATE_FORMAT=1`, `scripts/format-files.mjs`). The Builds filter panel leaves out legacy values; its scale sort also reads an old label.
- **Commits.** Parts 2 and 3 are one commit: they change the same lines.
