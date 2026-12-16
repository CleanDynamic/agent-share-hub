# RT-10: import from more harnesses

Branch `rt-10-imports`. Pull request title: **RT-10 imports from more harnesses**.

Decision 10. Builds on RT-03, RT-05 and RT-06. Read `buildgallery-extractor` (the connector's skill) before touching `supabase/functions/mcp/`.

## Part 0

Plan file. Record:
- `KNOWN_CLIENTS` and `normaliseClient`;
- the `import_sessions` CHECK;
- `parse-transcript`'s inputs;
- how a pasted transcript reaches Drafts;
- which of these an import keeps today: tool calls, model names, subagents.

## Part 1: the client list

- Write a migration (do not apply it) that widens the `import_sessions` client CHECK to the registry's harness ids, or drops the CHECK in favour of the app's own check. Choose the one the connector's skill allows, and say which.
- `KNOWN_CLIENTS` reads the harness surfaces with job 1 from the registry. A shared list is generated if the function can't import the registry.
- Until the migration is applied, a new client still stores as `unknown` with its real id in the row's metadata, if the table has a jsonb column for it. If it has none, say so.

## Part 2: file imports

Each format below gets a parser beside `parse-transcript`. Each one keeps:
- prompts and responses;
- the harness;
- the model or models;
- tool calls by name (matched to registry tools, or kept as custom entries);
- subagents;
- model switches.

Each one stores how the session was captured and the export's version (Decision 10). Formats, from `research/exports.csv`:

| Harness | Format |
| --- | --- |
| Claude Code | `/export` text, and the session JSONL, with `agent-<id>.jsonl` subagent files |
| Gemini CLI | `/chat share` JSON and Markdown |
| OpenCode | `opencode session export` JSON |
| Amp | thread JSON, with Markdown as a fallback |
| Kiro IDE 1.0 | the exported ZIP: `session.json`, `messages.jsonl`, `sub-executions/*.jsonl` |
| Goose | session JSON |
| Devin CLI | the `--export` ATIF JSON |
| GitHub Copilot CLI | `events.jsonl` |
| Aider | `.aider.chat.history.md` |
| ChatGPT | the data export's conversations JSON |
| n8n | an execution's JSON (`includeData=true`) as a session of steps, and a workflow JSON as a recipe with no turns |

A format the parser can't fully read imports what it can and lists what it left out in the import's note. That note is for the maker only, never a grade on the build.

## Part 3: secrets

Every import passes the redaction before it is stored. Add tests with a key in an `env` block, a bearer header, and a token in a tool argument.

## Part 4: the connector

- The MCP connector's `send` tools accept the new client ids.
- Update the connector's tool descriptions where they name the four clients.

## Checks

- **Unit tests:** one fixture file per format, trimmed and with made-up content, parsed to the expected steps, route, models and subagents.
- `deno test` for the function, if the repo runs it.
- **Playwright:** importing the Claude Code fixture with a subagent file shows the subagent card.
