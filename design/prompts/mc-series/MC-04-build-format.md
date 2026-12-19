# MC-04: the build format

Branch `mc-04-build-format`. Pull request title: **MC-04 openbuilds-build v1, the guide, examples and check_build**.

The reference README's outline is the starting point. Pieces follow the tile rule in `design/reference/tile-rule/README.md`: a step is an instruction or something the builder did, and everything it sent or made sits inside it. Research 05, sections 5 and 6, says why the model writes and the server checks.

## Part 0: plan

Map every field of the outline to where it lives today: `builds`, `build_nodes` and their payload keys per tile kind (`src/lib/build/tileSections.ts`), sessions, parts, events, classification facts (`src/lib/classify/derive.ts`). List any outline field with no home, and any stored field the outline lacks. Map the tile rule's stored shapes (`command`, `text` with the Plan variant, a File's `workflow`, a Check's `tried_with`, `completeness`) the same way, and say which are live.

## Part 1: the schema

- `supabase/functions/_shared/format/` holds `schema.json` (JSON Schema 2020-12, `openbuilds-build` v1), `guide.md` (plain language: what each piece is, which sections matter, how links work, what each source value means), `style.md` (the house rules in the series README, as instructions to a model), and `examples/` with two complete builds: the iht build from the fixture, and a small n8n workflow build.
- Steps hold `pieces`: each with its kind, `role` (`sent` or `came_back`), `order` (or null for Order not recorded) and its content. The kinds include `command`, `text` (with `variant: "plan"`, its items and recorded states in the source's own words) and a file with `workflow`. A Check carries `tried_with`, a list of piece keys. A piece with no step in its source goes on the session with `producing_step: "not_recorded"`.
- The build carries `links` (repeats, parallel, each, waits, combines) in the shape of `design/reference/loops/README.md`, each with its `source` and `intent` (set up or recorded). The checker reports a link to a missing part as an error and a group with no join as a gap.
- `guide.md` states the rule in six questions, the way the tile rule README does, with one example each, and says what never becomes a step: code or files a prompt made, commands the harness ran, plans.
- Pure TypeScript, no Deno or browser APIs, importable by the edge function and by `src/` through the existing shared path (check how `_shared/redact` is shared; if it is not, copy the pattern MC-00 found).

## Part 2: the checker

`checkBuild(doc)` returns `{ errors, gaps, counts, secrets, size }`:
- errors: schema failures, unknown tile kinds, links to missing pieces, required sections missing, an output written as a step of its own, a command run by the harness written as a step, an input that copies a piece instead of linking to it;
- gaps: commands with no recorded order, pieces with no producing step, no result link, a step with no prompt, a setup with nothing in it, and every `gaps` entry the document declares;
- counts: values by source (`quoted`, `read_from_file`, `from_conversation`, `ai_written`, `rebuilt`);
- secrets: counts by kind from `_shared/redact`;
- size against the reference README's limits.

## Part 3: the tools and prompts

- `openbuilds_get_build_format` returns the schema, guide, style and examples inside the tool result (clients that ignore resources still get them). Also registered as a resource. Read-only.
- `openbuilds_check_build` runs `checkBuild`. Stores nothing.
- Five MCP prompts, OpenBuilds-written: Find builds in my work, Compose a build, Curate my sessions, Improve my draft, Send this raw. Each tells the model to call `get_build_format` first, to quote prompts from sources, and to list gaps.
- The same files are served publicly at `/format/openbuilds-build/v1/` so any AI can read them.

## Part 4: tests

Both examples pass the checker; the iht example holds a plan, code and three commands inside one step, and the n8n example a Workflow inside the step it came back with. A document with a missing link, a rebuilt prompt, an unknown kind and a fake key fails with the expected codes. The checker never echoes a matched secret.
