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
