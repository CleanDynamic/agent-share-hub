# MC-11 before: bundles and the first two session readers

Branch `claude/inspiring-euler-hyhusx` (the session's branch stands in for `mc-11-session-readers`). Written against main at `cffacfd` (MC-10 merged on top of the prompts' `0d1c38e1f`).

## Assumptions

| The prompt says | Found |
| --- | --- |
| `_shared/intake` readers take a string | Yes. `IntakeFile` is `{ text, name? }` (`reader.ts`); `ReaderRegistry.detect/route/read` and `routeImport` in `mcp/index.ts` take one `IntakeFile` |
| Readers return three outcomes and a 0 to 1 confidence | Yes: `READ_OUTCOME` (`session`, `source_only`, `unrecognised`); `detection()` clamps to 0..1. There is no `known_losses` and no separate lines for recognition, missing references or grouping doubts: only `envelope.warnings` |
| Redaction runs on decoded string values | Not on the server. `append_chunk` redacts each chunk as text (MC-02) and `finish_import` redacts the assembled text as text (two finish paths: the MC-02 atomic one at about line 2477 and the older one at about line 3192). The plugin (MC-10) already redacts on decoded values before sending |
| A bundle reaches the server | Not yet. MC-10's plugin sends only the session log through `begin_import`, `append_chunk`, `finish_import`; companions travel with `upload_files` only to a composed draft. There is no bundle transport. Nothing in the prompt names one |
| Claude Code and Codex readers | Neither exists. `claude.ts` reads the Claude.ai account export (a JSON array), not Claude Code's JSONL. A Claude Code or Codex log lands today as a transcript |
| `command` and `text` node types (the tile rule) | Not in the registry: TR has not run, and `build_nodes.type` references `node_types(key)` (`20260823120000_build_record_core_schema.sql`). A proposal node of either kind would fail that foreign key at `materialiseProposal`. The series README allows a reader to produce them before the rows are live |
| `made_by` names the step's node id | At proposal time no node id exists, and `materialiseProposal` (not to be changed) maps no local id inside a payload. It ties a node to an event by `source_ref.index` (`coveringEventId`): the event with the greatest turn index at or below the node's |
| A later edit of the same path links to the earlier version | `codeVersions.ts` follows `payload.based_on` (a node id). Same problem as `made_by`: only local ids exist in a proposal |
| `code` payload | Registry fields `language` (enum: ts, tsx, js, jsx, python, sql, json, yaml, bash, html, css, other), `source` (required), `filename`, `entrypoint` |
| Clients `codex`, `gemini-cli` | `KNOWN_CLIENTS` and the `import_sessions_client_check` constraint hold six values; adding two needs a migration. MC-11 is marked "no migration" |

### Baseline

- Deno is not installed in this container, so the readers are tested with vitest from `src/test/` (as `src/test/intake.test.ts` already imports `_shared/intake`). The Deno suites under `supabase/functions/` are not run here.

## Plan

- Part 1: `_shared/intake/bundle.ts` (`SourceBundle`, entries with name, bytes, media type and hash, selected entries, acquisition; the `openbuilds-bundle` v1 document a raw send may carry; bounded unpacking: entry count, total size, nesting, no traversal; lookup by name inside the bundle only); `IntakeFile.bundle`, with a one-entry bundle for today's readers; `ReaderResult.reading` (known losses, recognition, missing references, grouping doubts); `_shared/redact/structured.ts` (redaction on decoded JSON and JSONL string values, keys and ids kept); `finish_import` unpacks, redacts decoded, holds pieces whose kind the registry lacks, and stores the reading beside the proposal -> verified by: `src/test/intakeBundle.test.ts`, `src/test/redactStructured.test.ts`.
- Part 2: `readers/claude-code.ts`, two profiles (saved transcript, `stream-json`) -> verified by: `src/test/claudeCodeReader.test.ts`.
- Part 3: `readers/codex.ts`, the tagged rollout union -> verified by: `src/test/codexReader.test.ts`.
- Part 4: `readers/pieces.ts`: commands, plans and code inside their step, by the tile rule -> verified by: the two reader tests (no command, plan or edited file becomes a step).
- Part 5: synthetic fixtures per producer version under `readers/fixtures/`, each with producer version and expected losses; the plugin sends the bundle document when it fits -> verified by: the reader tests and `src/test/openbuildsPlugin.test.ts`.

## After the work

### Done

- **Bundles** (`_shared/intake/bundle.ts`): `SourceBundle` with entries (name, bytes, media type, our own SHA-256), selected entries and acquisition (method, exported at, producer version). A raw send may carry an `openbuilds-bundle` v1 document; `readBundleDocument` refuses it whole, before any reader runs, past 64 entries, 8 MiB, 6 folders deep, a name that is not a plain relative path, a repeated name, nothing selected, or a document that names the format and does not decode. A refusal carries a code and a limit, never a name or text. A reader finds a companion only with `entryNamed`, inside the bundle.
- **Today's readers unchanged**: `IntakeFile.text` is still the selected entry's text; `bundleOf` makes a one-entry bundle of a string. A test reads the same file both ways and gets the same envelope.
- **`ReaderResult.reading`**: `known_losses` (code and count) and separate lines for recognition, missing references and grouping doubts, in the reader's words. Stored on the proposal beside `provenance`.
- **Redaction on decoded values** (`_shared/redact/structured.ts`): JSON Lines line by line and JSON whole, each string read with its key, JSON inside a string decoded too; a line with nothing found stays byte for byte; a secret in a key falls back to text redaction. `finish_import` (both paths) now runs `prepareSend`: unpack, redact every entry, store the redacted document, route the selected entry with its bundle beside it. Text that is not JSON is redacted exactly as before.
- **The Claude Code reader** (`readers/claude-code.ts`), two profiles: saved transcript and `stream-json`. Calls and results paired by id; a tool result, a meta record, a compaction summary, a local command's output, an interruption notice and a non-person `origin` are never prompts; subagent logs (`subagents/agent-<id>.jsonl`) become part of the step whose `Task` named them, only when the bundle holds them; a spilled output is read only from the bundle's `tool-results/`; model, folder, branch, version and permission mode are session events at their turn; blocks saved as several records, records repeated by a resume and partial stream events are read once; no token or cost field is summed.
- **The Codex reader** (`readers/codex.ts`): the tagged union (`session_meta`, `turn_context`, `response_item`, `event_msg`, `compacted`; anything else counted); steps from `user_message` events (the user-role response item, which also carries injected context, is used only when a rollout has none); `turn_context` makes session events (model, effort, approval, sandbox, folder), never a step; calls and outputs joined by `call_id`, with `exec_command_end` for exit code and time; a compaction kept; an incomplete message kept as missing; the earlier unwrapped form as its own profile.
- **Where each record lands** (`readers/pieces.ts`): one step per message the person sent; inside it, by the log's order, `command` (with `order`, output, exit code or interrupted, duration when recorded, `where` never a full path, secrets removed counted in `completeness`), `text` with `variant: "plan"` (`TodoWrite`, `ExitPlanMode`, a write to `~/.claude/plans/`, Codex `update_plan`; items and states in the log's words, `states_from`, `states_at`, a later plan linked), `code` (Write, Edit, MultiEdit, NotebookEdit, `apply_patch`; a later edit of a path linked to the earlier one). An output the log cut records `cut_by_source`. Anything before the first prompt sits on the session (index 0, which covers no event) and is said as "Producing step not recorded".
- **Kinds not live yet**: `finish_import` reads `node_types` for `command` and `text`; until those rows exist (the TR series' migration), `holdUnregistered` keeps those nodes out of the proposal, counted as `piece_kind_not_live`; they stay in the kept source.
- **The plugin** now sends the whole bundle as one `openbuilds-bundle` document when it fits one import (`carries: "bundle"` in `manifest.json`), else the log alone as before.
- **Fixtures** per producer version (Claude Code 2.1.353 saved and stream-json, Codex 0.163.0, Codex's earlier form), listed in `readers/fixtures/README.md` with producer version and expected losses; the one secret is built at run time.

### Differences from the prompt

- Branch `claude/inspiring-euler-hyhusx`, not `mc-11-session-readers`.
- **`made_by`, `based_on`, `plan.revision_of`.** The tile rule stores node ids there, and a proposal has none yet; `materialiseProposal` may not change. So a piece is tied to its step by `source_ref.index` (the step's turn: `materialiseProposal` already sets `event_id` from it), and links between pieces are to local ids under `based_on_local` and `plan.revision_of_local`. Question below.
- **Code whose result is unknown.** The registry requires `source`. Where the log records the file before an edit and the edit applies exactly, `source` is the whole file after it. Otherwise `source` holds the change's new text (or the patch), `change` or `patch` holds the change, and `completeness.unknown` is true.
- **A successful Claude Code command** has `end: not_recorded`: Claude Code writes "Exit code N" only on failure, and nothing is inferred.
- **The assistant's prose** is the step's `response_summary`, cut at 240 characters as the transcript and Lovable readers cut it; it is not a piece.
- **Subagent pieces** carry `payload.subagent` (the agent id) beside the tile rule's keys.
- **Session events** go on the envelope as `session_events` (additive; nothing reads it yet).
- **`client` stays six values.** Codex has no `KNOWN_CLIENTS` value: adding `codex` and `gemini-cli` needs the `import_sessions_client_check` constraint changed, and MC-11 writes no migration. The Sources hub still names the tool, from the reader (`sources.ts`, `READER_TOOL` gains Claude Code and Codex).
- **Tests are vitest** (`src/test/sessionReaders.test.ts`), not Deno: Deno is not installed here. The Deno suites were updated where they name the reader list (`claude.test.ts`) but not run.

### Questions

- `materialiseProposal` maps no local id inside a payload, so `based_on_local` and `plan.revision_of_local` arrive as written. Should the BP or TR series map them to the ids it writes (and set `made_by` from the covering event's prompt), or should a later MC prompt name that change to `src/lib/build/intake.ts`?
- Add `codex` (and, for MC-12, `gemini-cli`) to `KNOWN_CLIENTS` and its CHECK in a later migration?
- The plugin sends at most one bundle per import (400,000 characters). A larger session sends its log alone; the companions go with a composed draft. Is a bundle split across imports wanted?

### Dead code seen

- None.

### Migrations written

- None.

### Checks run

- `npx vitest run src/test/sessionReaders.test.ts`: 31 passed (bundles, bounds, structured redaction, both readers on every fixture, the tile rule, held kinds, fixtures listed and secret-free).
- `npx vitest run src/test/openbuildsPlugin.test.ts`: 86 passed (the plugin's bundle document read back by the server and routed to the Claude Code reader).
- `npx vitest run` (whole suite): 23 failed, 15,056 passed. The same 23 fail on main before this change (copy rules, compose UI, gallery, sitemap, UX-10 migration and others), none touched here.
- `tsc --strict --noUnusedLocals` over `_shared/intake` (readers and bundle modules): clean.
- Not run: the Deno suites (`deno` is not installed here), including `mcp/index.test.ts`, which covers the two `finish_import` paths this changes.

### Pictures

- None: MC-11 changes no page.
