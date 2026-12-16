# RT-01: jobs in the registry

Branch `rt-01-jobs`. Pull request title: **RT-01 jobs, surfaces and historical names**.

Decisions 1, 3, 8 and 9. Nothing visible changes. The pickers still read `lists` and `steps`, now worked out from the jobs.

## Part 0

Plan file. Record every tool's current `lists`, `steps`, `kind`, `models.mode` and `deploys` in a table in the plan file. This is the before picture that Part 3's test compares against.

## Part 1: the jobs field

- Add `jobs` to `Tool`. It holds one entry per job the tool does, using the nine in the reference README. Each entry has:
  - the job;
  - its detail, where the job has one:
    - for job 3 or 4: the server kind (official, docs-only or experimental) and where it runs (remote, local or both);
    - for job 5: which connections (api, cli, plugin, extension, sdk);
    - for job 6: whose models it routes to;
    - for job 7: what it runs (sandbox, browser, container, GPU);
    - for job 8: what it hosts (web app, agent, endpoint);
  - its source URL and the month it was read. Where no source confirmed it, mark it `unverified`.
- Name the type `ToolJob`. Keep the existing `facts` and `deploys` as they are; list in the report any overlap with `deploys`.

## Part 2: fill the jobs from today's fields

Give every existing tool its jobs, worked out from what it already says:
- `steps` with `session` → job 1.
- `models.mode` other than `none` → job 2.
- `lists` with `app` → job 9.
- `deploys` with `host` → job 8.
- `deploys` with `router` → job 6.

Leave every other job off until RT-09 adds it from the research. Each job worked out this way carries the tool's existing `source` and `checked`. Mark it `derived` so RT-09 can replace it.

## Part 3: lists and steps from the jobs

- Write `listsOf(tool)` and `stepsOf(tool)`. They work out today's `lists` and `steps` from the jobs, plus the few overrides the before table shows can't be worked out. Keep those overrides in one small table with a comment saying why.
- `AI_TOOLS`, `APPS` and `toolsForStep` read these functions.
- A test checks every tool gives exactly the `lists` and `steps` it had before.

## Part 4: surfaces and historical names

- Add `family` (the product's shared name) and `surface` (this entry's own name) to `Tool`. Both are optional.
- Add `formerNames`: names the product used to have, each with the date it changed. Lookups by name (`toolFor`, `markFor`) match a former name. Pages show the current name.
- Set these from the research, with sources:
  - Windsurf as a former name of Devin Desktop (changed 2 June 2026);
  - Vertex AI as a former name of Gemini platform, if the registry has it;
  - NotebookLM as a former name of Gemini Notebook (it is an alias today; move it).
- Split no product into surfaces yet. RT-09 does that from the research.

## Part 5: retired with a date

- Add `retired` (the date) beside `status: "retired"` on `Tool`, and the same on `ModelVersion`.
- A retired tool or model:
  - still matches by name;
  - is never suggested;
  - shows "Retired <date>" wherever a picker lists it (RT-07 draws this).

## Checks

- **Unit tests:**
  - every job has a source or is marked `unverified` or `derived`;
  - lists and steps are unchanged for every tool;
  - former names match;
  - retired entries are not suggested.
- `npm test`, lint, typecheck.
