# RT-10, before: imports from more harnesses

Read at `85730b7` on 22 December 2026.

## What is there today

| Thing | Where | Today |
| --- | --- | --- |
| `KNOWN_CLIENTS` | `supabase/functions/mcp/index.ts` | `claude`, `claude-code`, `chatgpt`, `cursor`, `web`, `unknown` |
| `normaliseClient` | the same | Nothing said is null; a name outside the six is `unknown`, and the real name is lost |
| The CHECK | `import_sessions_client_check`, in `20260917120000_import_sessions.sql` | The same six. No later migration changes it |
| A jsonb column on the row | `import_sessions.proposal` | There at finish only. Between begin and finish `source_hint` carries facts in a packed head (MC-03) |
| `parse-transcript` inputs | `supabase/functions/parse-transcript/index.ts` | `raw_text` (400,000 characters), `build_id`, `source_hint`. It calls the plain transcript parser alone: no reader registry, and **no redaction** |
| A pasted transcript | `ComposeNew.tsx` at `/compose/start` | A draft is made, the proposal is reviewed, then `materialiseProposal` writes the prompts as `build_events` and the pieces to the tray of the older workspace |
| A connector's session | `addSession.ts` | Each prompt becomes a step of a session in the new composer, with its files |

What an import keeps:

| | Reader | Draft |
| --- | --- | --- |
| Tool calls | Commands, files and plans as pieces. Every other call is counted ("other tool calls stay in the source"); its name is lost | No tool, no route |
| Model names | Each change, with its turn, in `session_events` | One model for the whole session, from the import row |
| Subagents | A node with its model and messages (Claude Code only) | Dropped when a session is added; loose in the tray from a file |

Readers already there: Lovable, Claude, ChatGPT, Claude Code JSONL (with subagents), Codex, Gemini CLI's own session file, notebooks, n8n workflows, ComfyUI,
and the plain transcript as the fallback.

## Assumptions

- The schemas are read from each tool's published package where there is one: `@google/gemini-cli` 0.74.1 (`historyExportUtils`), `@opencode-ai/sdk`
  1.19.6 (`types.gen.d.ts`), `@github/copilot-sdk` 1.0.34 (`session-events.d.ts`), `harbor` 0.31.0 (the ATIF models, to v1.8), `aider-chat` (`io.py`).
- Amp, Goose, Kiro and Claude Code's `/export` publish no schema. Their docs describe the file, not its keys. Those readers take the shape they know, and
  list what they could not read.
- "Beside `parse-transcript`" is `supabase/functions/_shared/intake/readers/`, where every reader has lived since MC-11, so the site and the connector read
  a file the same way.
- A step is something the person sent (the tile rule). n8n's execution is the one exception the prompt asks for: each node that ran is a Tool step.
- A tool goes on a step's route when it is outside the harness: an MCP server, or a tool the harness doesn't ship. The harness's own calls (Read, Grep) are
  kept by name with the step's source, and are not drawn.
- Readers know names, never the registry. Matching a name to a tool happens in the browser, where the registry is.
- A session's file lands as a session in the new composer. A plain transcript, a repository and a Build File go where they went.
- The connector's contract keeps a stored value bounded in the database, not only in the function (MC-02's note on metadata). So the CHECK is widened, not
  dropped.

## Plan

- Part 1: `_shared/clients.ts` written from the registry; the widened CHECK as a migration, not applied; `unknown` with the real id in the proposal's
  provenance until then -> verified by: `importClients.test.ts`, `mcp/index.test.ts`, `mcp/pipe.test.ts`.
- Part 2: the readers, each step's tool calls by name, capture and version; the browser's half, `importRun.ts`, which writes routes, models, switches and
  subagents -> verified by: `exportReaders.test.ts`, `importRun.test.ts`, `addSession` tests.
- Part 3: `parse-transcript` and `parse-lovable` redact before they read -> verified by: `importSecrets.test.ts`.
- Part 4: the connector takes the new ids and its descriptions say so -> verified by: `mcp/index.test.ts`, `openbuildsPlugin.test.ts`.
- Checks: a fixture per format; Playwright imports a Claude Code session with a subagent file -> verified by: `e2e/routes/imports.spec.ts`.
