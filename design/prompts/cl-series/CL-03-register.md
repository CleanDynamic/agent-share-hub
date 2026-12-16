# CL-03: the register

Branch `cl-03-register`. Pull request title: **CL-03 one register for every list**.

Decisions 1 to 7 and 12. After this prompt, every label, search term and heading comes from one generated module.

## Part 0

Plan file. Record:
- **The register's columns:** `list`, `id`, `label`, `parent`, `search_terms`, `change`, `old_ids`, `shown`, `assigned`, `rule`, `source`, `note`.
- **Its counts by list and by `shown`** (`register/README.md` gives them).
- **Every reader of `synonyms`:** search, suggestions, the filter search.
- **Every list the register names that the code doesn't have yet.** Those lists are only data in this prompt; CL-04 adds them to the record.

## Part 1: the generated module

- Copy `design/reference/classification/register/register.csv`, `migration.csv` and `bridges.csv` to `src/lib/classify/data/`.
- Write `scripts/classify/build-register.ts`. It reads the three CSVs and writes `src/lib/classify/data/register.generated.ts`, a typed array, so the app never parses CSV at run time.
- Run the script and commit its output.
- A test fails if the generated file differs from what the script writes from the CSVs.

Every row has:
- **`shown`:** one of `first`, `more`, `specialist`, `detail`, `legacy`, `left out`. A `left out` row is never loaded. A `legacy` row labels old builds only.
- **`assigned`:** `builder` (chosen by the builder, suggestions only) or `both` (worked out from steps, and correctable).

## Part 2: lists read from the register

`taxonomy.ts` stops holding values as text. Each existing list (Field, Task, Setting, What was built, Techniques, Modality, Build method, Autonomy, Tools, Data, Oversight, Age, Skill, Cost) is built from the register's rows with the same list key.

For each list:
- **Labels:** a value whose `change` is `renamed` shows its new label. Its old label becomes a search term.
- **New values** get the register's id.
- **Headings** (rows whose `note` says "A heading") are never chosen.
- **Moved values** keep their id and take the new parent (CL-01).
- **Legacy values** stay in `valueOf` for old builds, and are left out of every picker, suggestion and filter.
- **Tools:** the register's 25 headings replace today's eight. Every tool keeps its id (Decision 6). The two tools the register adds from the registry (Postgres, Microsoft 365) appear as they do today. `stackValues` keeps adding registry tools the register lacks, under the heading its group maps to.

The frozen-ids test from CL-01 must stay green.

## Part 3: search terms

- Remove the five-synonym cap and its test (`taxonomy.test.ts`, "at most five synonyms").
- `search_terms` replaces `synonyms` as the field read by search and suggestions. Keep `synonyms` as an alias, so old readers work.
- A search term never repeats its value's label.

## Part 4: bridges

`bridges.csv` holds 20 searches. Each has one of four relationships:
- **Exact terminology:** the query finds the value it names.
- **Related entry point:** the query finds the values listed, under a heading "Related".
- **Composite query:** the query sets two filters at once. "Supabase auth" sets Tools: Supabase and Tool role: Authentication.
- **Disambiguation:** the query shows a short choice before filtering. "LoRA" offers "Training an adapter", "Applying an adapter" and "The adapter file". "Open-source model" offers "Downloadable weights" and "Licence".

Write `src/lib/classify/bridges.ts` from the CSV. Nothing draws it yet; CL-08 does. Each bridge's `warning` column is its test: a test per row checks the bridge never sets what the warning forbids.

## Part 5: suggestions that need context

Subject and Task are the builder's (Decision 12). Change `suggest.ts`:
- **Single words from prompts:** a one-word match from the prompts counts only if it also matches in the title or summary, or appears in two or more prompts.
- **Numbers:** a match right after a number or a `%` is skipped. That is a quantity, as in "36% charity rate".
- **`TASK_FROM_DERIVED`:**
  - a Web app or Script result no longer suggests Write code, because it is how it was made;
  - media results still suggest their Create task;
  - Classification and Extraction move to the AI function list and suggest Classify and route, and Extract data.
- **The inheritance tax build's suggestions** become Tax and Personal finance for Subject, and Analyse numbers and statistics for Task, with Write text as an option. Its `e2e` fixture is the test.

## Checks

- **Unit tests:**
  - the generated module matches the CSVs;
  - every frozen id resolves;
  - no `left out` row loads;
  - legacy rows are never offered;
  - each bridge's warning holds;
  - the inheritance tax suggestions are as Part 5 says;
  - "36% charity rate" suggests nothing.
- `npm test`, lint, typecheck.
