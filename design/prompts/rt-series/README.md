# Series RT-00 to RT-11: routes and custom tools

This series makes every real way people work with AI recordable in the build editor, and shows it on the build page.

Today the editor can't record many common setups. Some examples:
- Higgsfield over MCP in Claude Code;
- Seedance reached through Krea;
- Opus planning with Haiku subagents;
- a result hosted on Lovable;
- a Midjourney session;
- Codex with your own key;
- an MCP server the registry has never heard of.

The causes are in the code:
- **Two exclusive lists.** `lists` in `src/lib/tools/registry.ts` puts each tool in either the AI list or the app list, and only six tools are in both. Add a tool, an agent's tools and the Result's application offer apps only, and refuse an AI tool with `OTHER_LIST_COPY.isAiTool`.
- **Too few places a tool can be named.** `steps` leaves image, video, audio, design and automation tools out of session harnesses.
- **One model per prompt.** A prompt stores one `model: string`, and nothing represents a subagent.
- **No route.** A model reached through a tool or intermediary can't be credited.
- **Bare typed names.** A typed name is just a name of up to 40 characters, with no connection, link or jobs.
- **Four import sources.** Imports come only from the clients the `import_sessions` CHECK admits.

The reference is `design/reference/routes/`. Its pictures are the target for every screen. Its README holds the measures and the words. Its `research/` tables are where registry facts come from.

This file is `design/prompts/rt-series/README.md`. Every prompt sits beside it as `RT-nn-<name>.md`.

Every prompt reads these first:
- this file;
- `design/reference/routes/README.md`;
- `design/prompts/cs-series/CONNECTIVITY.md`;
- `design/prompts/lg-series/README.md`.

## When it runs

After LG-04 has merged: the new products draw their logos through LG's files and `markFor`. RT-08 draws on the composer and build page as they are when it runs. If VW-01 has merged, the details panel keeps VW's measures.

## The AG series

The AG series (`design/prompts/ag-series/`) runs after RT-08. It builds on RT's route, subagents and custom entries. It changes how a connection is stored (AG-06), and records an agent's setup separately from its runs (AG-01). RT-04 and RT-06 leave room for both.

## How every prompt works

- **One Claude Code session** on `CleanDynamic/agent-share-hub`, default branch. Pull main first: Lovable commits straight to main.
- **Branches and pull requests:** branch `rt-nn-<name>`, a commit at the end of every part, and one pull request titled as the prompt says.
- **Plan first.** Part 0 of every prompt writes `design/audits/rt/rt-nn-before.md` with two lists:
  - `Assumptions`: each fact the prompt states about the code, checked, and what you found;
  - `Plan`: one line per part, `Part n: what changes -> verified by: which test`.
- **The file on disk wins.** These prompts were written against main at `a296b728a` (16 December 2026). Where a name or behaviour differs, follow the code, do the nearest correct thing, and list the difference. Never invent a table, a column, a function or a token.
- **Surgical.** Every changed line traces to the prompt. Dead code you did not create goes under `Dead code seen`.
- **Questions.** Miles is not watching. Take the safer reading, carry on, and put the question in the report.
- **Never apply a migration to the live database.** Write it under `supabase/migrations/` for Miles to apply, and say so in the report. Code that needs it must work, with the feature off, until it is applied.
- **Pictures.** Take the frames in one walk and read them as contact sheets beside the reference pictures they match.
- **The report** goes at the end of the pull request description, under these headings:
  - `Done`;
  - `Differences from the prompt`;
  - `Questions`;
  - `Dead code seen`;
  - `Migrations written`;
  - `Checks run`;
  - `Pictures`.

## House rules

- **Reuse the site's own parts:**
  - the progression window and its rows and choices (`ProgressionWindow`, `ChoiceGrid`, `SegmentedField`, `Row`);
  - `ToolPicker` and `ModelPicker`;
  - the nested card used for "Part of Step n";
  - `DetailsPanel` sections and rows;
  - `ModelMark` and `markFor` for every logo;
  - the page's fills and lines.

  No new colour, radius or shadow, and no hex. Measures live in one `ROUTE` group beside the existing recipe for the tile they belong to.
- **No new dependencies.** Config parsing and import parsing use what the repo has.
- **Copy:**
  - Sentence case, no em dashes, British English.
  - Every string in a `*_COPY` object.
  - CONNECTIVITY.md's words: a harness is never an "app".
  - No screen repeats a label.
- **Secrets are never saved.** Anything pasted or imported passes the redaction in `supabase/functions/_shared/redact/` (or its client twin, if one exists) before it is stored or shown. Keys, tokens, header values and environment values are dropped, and the screen says which were dropped, by name only.
- **Facts come from sources.** A job, a model list or a status in the registry carries its source and the date it was read (`source`, `checked`, or a per-job equivalent). `U` in the research tables stays unknown: never write it as "no".
- **Old builds keep working.**
  - A payload without the new fields reads as it does today.
  - Retired tools and models still label old builds and can still be picked, marked with their date, but are never suggested.
- **Scope:**
  - A build records how it was made. It is not an execution log.
  - Add only the events a reader needs: a subagent, a model switch, a hand-off between harnesses, a fork or rewind.
  - No queue, poll, retry or timeout events.
  - No grade of how complete an import was, shown to readers.
- **Tests:** run `npm test` after every part. Before the pull request, run `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit` and the walks the prompt names.

## Order

| Prompt | What it does | Migration |
| --- | --- | --- |
| RT-00 | Foundation: audit, the words, the real-cases list, the walk | no |
| RT-01 | Jobs in the registry: what each product can do, surfaces, historical names | no |
| RT-02 | Pickers suggest, never refuse | no |
| RT-03 | Custom entries: servers, pasted configs, tools and models that aren't listed | yes (saved entries) |
| RT-04 | Add a tool names its server and the models it ran | no |
| RT-05 | The route on a step | no |
| RT-06 | More than one model, subagents, model switches | maybe (see Decision 6) |
| RT-07 | The model picker follows the route | no |
| RT-08 | Drawing the route: composer, details panel, session head, build page, phone | no |
| RT-09 | Registry content from the research | no |
| RT-10 | Import from more harnesses | yes (client CHECK) |
| RT-11 | Every real case, the review list, cleanup and the walk against the reference | maybe (review view) |

RT-02 and RT-03 can run on separate branches once RT-01 has merged. RT-09 can run any time after RT-01. RT-10 needs RT-03.

## Decisions

1. **Jobs, not lists.** Each product lists the jobs it really does, using the reference's nine. Each job is backed by a source. `lists` and `steps` stay, but are worked out from the jobs, so existing callers keep working until RT-02 moves them.
2. **Suggest, never refuse.** A job orders a picker (the products that do it first). It never hides a product. Any product can be used in any job when the maker says so. `OTHER_LIST_COPY`'s refusal goes.
3. **A product can be several entries.** A product family has surfaces whose jobs differ: Antigravity's app, CLI and SDK; Codex local and cloud; Kiro IDE, CLI and Crew; ChatGPT's cloud browser, desktop browser and Chrome extension. Each surface is its own entry under one family name. A renamed product keeps its old name as a historical name (Windsurf is Devin Desktop from 2 June 2026). It is never a second current entry.
4. **A route is an ordered list of any length.** It runs harness, then tools, then the model, and a harness can sit inside another: Goose using Claude Code as its provider, Conductor running Codex, Claude Code reaching Codex through OpenAI's plugin. Each link records:
   - what it is;
   - how it was connected (`ToolConnection`, and `runs_at` for MCP);
   - its server or endpoint when known.

   A step with no route reads as its session's harness and its model, as today.
5. **Record the model that ran.** When the model asked for and the model that ran differ (Gemini 4 Argon requests now go to Gemini 4 Carbon), keep both, plus who served it (OpenRouter, Bedrock, Together) when known. Unknown stays unknown.
6. **Subagents are steps inside the step.** A subagent has its own model, tools and conversation, so it is a nested node, numbered like "6.3", not a model role. Reuse the agent node (`AGENT_TYPE`) nested under the prompt where the code allows it, marked as a subagent. Only if a new node type is unavoidable, write its `node_types` row as a migration. Model roles stay for a planner and an executor sharing one conversation (`DEFAULT_ROLES`), and workflows get component roles: generator, encoder, adapter, upscaler.
7. **Anything can be custom, anywhere on the route.** This covers a harness, a tool, an MCP server, a model or a host. A custom entry records:
   - its name;
   - its link (repo, npm package or URL);
   - for a server, where it ran and who made it;
   - for a model, its kind (hosted, checkpoint, fine-tune, LoRA), what it was built on and where it ran.

   It draws its initials with the connection mark. It is saved to the maker's account for reuse. Names many makers type go to a review list for the registry.
8. **MCP is two jobs.** A product that connects to MCP servers is not the same as one that is a server. Official, docs-only and experimental servers are told apart. A docs-only server (Twilio Docs, Canva Dev) never counts as operating the product.
9. **Running work is not hosting a result.** A sandbox, browser or GPU endpoint runs work (job 7). Only a deployed app, agent or endpoint hosts a result (job 8). The Result's application is offered from job 8 first.
10. **Imports say where they came from.** An imported session stores how it was captured (native export, raw log, share page, typed in) and which version of the export it read. That helps the importer. It is never shown as a grade.

## Words this series adds

Add them to CONNECTIVITY.md's terms in RT-00, before any screen uses them.

| Word | Means |
| --- | --- |
| Route | The chain a step went through: harness, then tools with how each was connected, then the model |
| Through | A tool on the route, in the details panel ("Through: GitHub · MCP · Remote") |
| Subagent | An agent a step started, with its own model and conversation, drawn as a part of the step |
| Another model, another MCP server | The entries a maker adds when the registry doesn't list it |
