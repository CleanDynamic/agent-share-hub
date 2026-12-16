# RT-11: every real case, the review list and cleanup

Branch `rt-11-real-cases`. Pull request title: **RT-11 real cases, review list and cleanup**.

## Part 0

Plan file. List every entry in `REAL_CASES` (RT-00). For each, say which prompt made it possible and how to build it in the editor.

## Part 1: a test per case

- For every case, a unit test builds it through the graph functions the editor uses. It then checks that:
  - `routeOf`, the models with roles and any subagents read back as the case says;
  - `routeLabel` gives the expected line.
- A case that can't be built fails, with the reason in its name.
- Add a test that fails when someone adds a case without a source.

## Part 2: the walk

- `e2e/routes/real-cases.spec.ts` builds five cases in the composer by clicking, not by seeding:
  1. Higgsfield over MCP in Claude Code with Seedance 2.5;
  2. Opus with two Haiku subagents;
  3. Blender MCP from a pasted config;
  4. a LoRA on FLUX.2 [klein] 9B in ComfyUI;
  5. a Midjourney session.
- It posts the build and checks the build page draws each route.
- It takes the reference pictures again and lays each beside its reference in a contact sheet under `design/audits/rt/`.

## Part 3: the review list

- Write a migration (do not apply it) for a view `custom_entry_names`. It counts distinct makers per `normalised_name` and kind, for names used by three or more makers. Only the existing admin role may read it.
- If the site has an admin page for reports, add a section listing the view's rows, with a link to search builds by that name. If it has none, leave the view and say so.

## Part 4: cleanup

Remove:
- `OTHER_LIST_COPY`, if RT-02 left it;
- anything else that reads `lists` or `steps` directly instead of the jobs;
- the overrides table in RT-01, wherever RT-09's jobs now give the same answer.

List anything that still needs the old fields.

## Checks

- `npm test`, lint, typecheck, and every walk under `e2e/routes/`.
- In the report, list:
  - every case that passes;
  - every migration written across the series, in the order Miles should apply them.
