# Series MC-00 to MC-15: the connector, OpenBuilds in every AI tool

This series turns the OpenBuilds connector from a one-way import pipe into OpenBuilds inside every AI tool a builder uses. When it is done:
- **Any connected AI understands a build.** The connector serves the build format, a house style, worked examples and ready-made prompts, so a model can write a complete build.
- **Every send is raw, composed, or both.**
  - Raw: records exactly as they are, into the builder's Sources.
  - Composed: a finished draft written by the AI, one click from posted.
  - Both: the draft points back at the raw records it was made from.
- **OpenBuilds is the hub between a builder's tools.** Drafts becomes the place that lists connected tools, every source each one sent, sources grouped into likely builds, and every read. Any connected tool, with the builder's permission, can read the whole picture and compose from it.
- **Coding tools go deeper.** An OpenBuilds plugin for Claude Code, Codex, Cursor and Gemini CLI finds past sessions on the builder's computer, removes secrets there, and sends only what they pick.
- **A person always presses Post.** The connector's sign-in can prepare anything and publish nothing, by any route.

Today the code works against that:
- **The connector is a pipe by contract.** `supabase/functions/mcp/index.ts` says "No tool here summarises, selects, reorders or publishes, and no eighth tool will be added". `.claude/skills/buildgallery-extractor/SKILL.md` says the same, and forbids any tool that reads a build's content.
- **The tool descriptions ask for the whole conversation, verbatim.** The directories of Anthropic and OpenAI reject connectors that ask for or rebuild full chat history (research 01, sections 6.1 and 6.2).
- **The connector's sign-in may reach the database directly.** Supabase OAuth access tokens carry user-level access unless policies check `client_id` (research 06, section 3). "No publish tool" does not stop a direct table write.
- **Raw chunks are stored before redaction.** Redaction runs at `openbuilds_finish_import` (research 02, section 12.1).
- **One block of text per import.** `_shared/intake` readers take a string. Claude Code sessions are a log plus companion files (research 02, section 1).
- **Duplicates are found by a hash of the redacted text,** which merges different sources and cannot see a later version of one session.
- **Drafts shows "0 sessions" and "No connections"** (`src/pages/site/drafts/DraftsView.tsx`). Nothing lists what each tool sent, or lets a tool be turned off.
- **The public HTTP API rate limit lives in memory** (`supabase/functions/public-api/index.ts`), so it does not hold across instances.

The reference is `design/reference/connector/`:
- its pictures are the target, each with today's page beside it;
- its README holds the decisions, the words, the format outline and the sample data the pictures show;
- `research/` holds the six reports behind it (Perplexity, 18 December 2026), numbered in the order they were run.

This file is `design/prompts/mc-series/README.md`. Every prompt sits beside it as `MC-nn-<name>.md`.

Every prompt reads these first:
- this file;
- `design/reference/connector/README.md`;
- `design/prompts/cs-series/CONNECTIVITY.md`;
- `.claude/skills/buildgallery-extractor/SKILL.md`, which MC-00 rewrites.

## When it runs

- **Any time.** MC-00 to MC-12 need nothing from other series.
- **MC-14 (community preparation)** builds on the CM series: run it after CM-06 and CM-09 have merged. If they have not, MC-14 stops at Part 0 and says so.
- **The tile rule (TR series).** A step is an instruction or something the builder did; everything a step sent or made sits inside it (`design/reference/tile-rule/README.md`). MC-04's format, MC-06's composed drafts and the readers in MC-11 and MC-12 write pieces that way, using the `command`, `text` (Plan) and workflow File shapes the TR reference defines. Either series can run first: whichever runs second reads the other's shapes from that README. Until the `command` and `text` registry rows are applied, a reader may still produce them; the page draws them and the composer does not offer them.
- **Loops, parallel sessions and fan-out (LP series).** MC-04's format carries `links` in the shape of `design/reference/loops/README.md`, and MC-11's readers place subagent and teammate work by explicit parent links and remove Codex's repeated parent history. LP-07 and LP-08 own the drawing and the proposals; whichever series runs second adds what is missing.
- **Migrations.** Every prompt marked "written, not applied" below writes its migration for Miles to apply. Part 0 of each later prompt checks whether the tables it reads are live, the way `src/lib/classify/storage.ts` checks for a missing column. Until they are live, the feature stays off and says nothing.
- **Lovable deploys on merge.** A merged edge function is live. So every migration is additive first (expand), and code that needs it works with the feature off until it is applied. Nothing is dropped in this series.

## How every prompt works

As the RT series README says (`design/prompts/rt-series/README.md`, "How every prompt works"), with these differences:
- branches are `mc-nn-<name>`;
- plan files go in `design/audits/mc/`;
- walks go under `e2e/connector/`.

These prompts were written against main at `0d1c38e1f` (18 December 2026). Where the code differs, follow the code and list the difference.

## House rules

As the RT series README says, plus:
- **A person presses Post.** No tool publishes, accepts a suggestion, sets Answered or posts a reply. This is enforced underneath, not only by leaving tools out: every route that makes something public refuses a connector token (MC-01).
- **Raw always survives.** Anything composed points at the raw records it came from. Raw can be sent on its own, and never has to become a build.
- **Every value says where it came from.** In a composed draft each value is `quoted`, `read_from_file`, `from_conversation`, `ai_written` or `rebuilt`. Prompts are quoted from sources wherever a source holds them; a prompt the AI wrote from memory is `rebuilt` and shown as such. Gaps are listed, never smoothed over.
- **Imported and composed text is data.** It is stored, checked and shown. It is never obeyed, never put into a tool description or the server's instructions, and never rendered as HTML.
- **Secrets are removed before anything is kept.** On the builder's machine where the door allows it (the plugin), then on the server on decoded values, then again on the public view before posting. Findings are counts by kind, never values.
- **Nothing ranks or proves.** No scores, completeness grades or "verified". Counts on the hub are facts ("14 sources", "2 reads today").
- **The listed connector never asks an AI to search its own chat history.** Tool descriptions say "send what the builder selected" and "compose from the work the builder points you to". Deep reading of local session logs lives in the plugin (MC-10).
- **Owner-only means owner-only.** A connector reads only its builder's own Sources, drafts and builds, and only with the permission the builder turned on for that tool. Every read is logged where the builder sees it.
- **The site's look.** Every new surface uses the site's own tokens and parts (`--surface`, `--control`, `--text`, `--text2`, `--label`, `--brand-accent`, `--r-card`, `--r-control`, the `Button` variants, `DetailsPanel` sections). Headings are facts ("4 connected tools"). No page repeats a label.
- **The site's words.** A harness is never an "app". "Sources" is the hub's word for anything sent in. "Compose" is what an AI does to write a draft. "Raw" means unchanged.

## Order

| Prompt | What it does | Migration |
| --- | --- | --- |
| MC-00 | Foundation: audit, the new contract, the words, the sample hub, the walk | no |
| MC-01 | The connector cannot publish: client-aware policies, constrained writes, the block list, token checks, Origin | written, not applied |
| MC-02 | Imports that hold: atomic begin, append and finish, sealing, conflicts, limits, logs without content | written, not applied |
| MC-03 | Honest wording and the current protocol: selected sources, coverage, receipts, cache hints | no |
| MC-04 | The build format: schema, guide, examples, `get_build_format`, `check_build`, ready-made prompts; steps hold their pieces | no |
| MC-05 | Sources: every send kept as a source, raw and redacted copies, tool and project, retention | written, not applied |
| MC-06 | Composed drafts: `create_draft`, `update_draft`, `preview_draft`, `upload_files`, the composer's source panel | written, not applied |
| MC-07 | The hub on Drafts: connected tools, groups, sources, reads, Manage, Disconnect, Ask your AI | written, not applied |
| MC-08 | Reading the hub from any tool: `list_my_work`, `list_sources`, `get_source`, `group_sources`, the read log | written, not applied |
| MC-09 | Connect a tool: what it may do, what to say, the plugin step, the consent screen | written, not applied |
| MC-10 | The plugin for coding tools: find sessions, remove secrets locally, send bundles | no |
| MC-11 | Bundles and the first two session readers: Claude Code and Codex; commands, plans and code inside their step | no |
| MC-12 | Readers for ChatGPT exports, Gemini CLI, notebooks, n8n and ComfyUI; workflows as Workflow files | no |
| MC-13 | Reading published work: search, build, piece, setup, export with credit | written, not applied |
| MC-14 | Preparing help posts and replies, and the notifications inbox | written, not applied |
| MC-15 | Words, cleanup, the build page line, the full walk | no |

MC-01 and MC-02 come first because every later tool adds a write or a read that depends on them. MC-04 comes before composing because the model can only write what it understands.

## Out of scope

- Drawing the new kinds and the tile rule on the page: the TR series (`design/prompts/tr-series/`). This series only produces them.
- The Dead end step state and setup items as pieces: waiting for their reports.
- Live recording through harness hooks. The plugin sends finished sessions; recording as you go waits for its own series.
- Handovers between sessions.
- Directory listings. Writing to Anthropic and OpenAI about selected-source imports is Miles's decision; MC-03 makes the wording ready.
- Stored revisions of published builds. MC-13 reads the current version and records a content hash for credit until revisions exist.
