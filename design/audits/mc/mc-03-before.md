# MC-03 before: honest wording and the current protocol

Branch `claude/determined-lovelace-iila9g` (the session's branch stands in for `mc-03-honest-wording`). Written against main at `1ee3a41`: the prompts' `0d1c38e1f`, plus MC-00, MC-01 and MC-02 merged, and Lovable's commit applying the MC-01 and MC-02 migrations to the live project.

## Assumptions

### The SDK

| The prompt says | Found |
| --- | --- |
| Record the installed SDK version | `supabase/functions/mcp/deno.json` asks for `npm:@modelcontextprotocol/server@^2.0.0`. There is no lock file for the function; the range resolves to **2.5.0** (published 8 December 2026) in this session's cache. 2.6.0 (17 December) exists but Deno 2.9's minimum dependency age (24 hours) refuses it today |
| Whether `createMcpHandler` already serves `2026-07-28` | **Yes.** `createMcpHandler` without a `legacy` option is dual-era. A request carrying `io.modelcontextprotocol/protocolVersion: 2026-07-28` in `_meta` and the `Mcp-Method` header is answered on the modern path; `initialize` is still answered for 2025 clients |
| `server/discover` | Answered by the SDK: `supportedVersions: ["2026-07-28"]`, capabilities, `resultType: "complete"`, `_meta["io.modelcontextprotocol/serverInfo"]` |
| `resultType` | Stamped by the SDK on every modern result (`"complete"`) and left off 2025 results |
| Cache fields | Stamped by the SDK on `server/discover`, `tools/list`, `prompts/list`, `resources/list`, `resources/templates/list` and `resources/read`. Today every one but the node-types read goes out with the SDK's default, `ttlMs: 0, cacheScope: "private"`. `McpServer` takes per-operation `cacheHints` (2.5.0 `ServerOptions.cacheHints`); a resource's own `cacheHint` wins for its reads |
| Tools in a fixed order | Registered in the contract's order; `tools/list` returns them in that order on both eras |
| A text receipt beside `structuredContent` | Every tool's success already goes through `ok(text, structuredContent)` and every error through `fail(text)`. There is no test that holds it; a list called with `response_format: "json"` puts the whole JSON in the text, which is what the caller asked for |
| Client ID metadata documents | **Not offered by Supabase.** The authorization server's metadata (`/.well-known/oauth-authorization-server/auth/v1`, read 18 December 2026) has no `client_id_metadata_document_supported` and lists `registration_endpoint` (DCR) only. Nothing in this repository can add it; DCR stays on |
| The format resource | Does not exist yet (MC-04). The one resource today is `buildgallery://node-types`, cached `public` for an hour |
| Conformance | `@modelcontextprotocol/conformance` 0.2.0 is the current release. It drives a running server by URL. The live endpoint needs a person's OAuth token, so it is run against a local harness that serves `serveCaller` (the same handler, after the gate) over a fake client |

### The wording today

The server instructions and five of the seven tool descriptions open with `VERBATIM_INSTRUCTION`:

> Send the conversation verbatim and complete, in order, every user and assistant turn, including code blocks and errors. Do not summarise, shorten, tidy or omit anything. If you can read the conversation from a file or transcript on disk, send that rather than reproducing it from memory.

It asks for the whole conversation, which both directories refuse (research 01, 6.1 and 6.2). It also sits at the head of `list_drafts`, `get_import_status` and `list_imports`, which carry no content. Beyond the descriptions it appears in:
- `beginInstructions()`, the paragraph `begin_import` returns ("Send every turn of the conversation verbatim and in order, user and assistant alike ...");
- `APPEND_CHUNK_DESCRIPTION`: "send the conversation whole, because what is not sent cannot be chosen later";
- `CONNECTOR_STATEMENT`: "carries a conversation verbatim";
- the `extract` prompt (`extract.ts`): "Re-read this conversation from the start", "send THIS conversation ... whole", and the checklist "Every user and assistant turn was sent";
- the error table: "ask the creator to export the conversation", "send the chat transcript", "already waiting ... This conversation";
- `shortfallWarning`: "The calling tool may have shortened the conversation".

Every description and the instructions, as served today:

#### Server instructions (502 characters)

> This connector carries a conversation verbatim into a waiting import for you to review on OpenBuilds.ai; it never publishes, never edits or deletes anything you already have, and never reads the content of a build. Send the conversation verbatim and complete, in order, every user and assistant turn, including code blocks and errors. Do not summarise, shorten, tidy or omit anything. If you can read the conversation from a file or transcript on disk, send that rather than reproducing it from memory.

#### `openbuilds_whoami` (509 characters)

> Confirms which OpenBuilds.ai account this connection is acting as. Use it at the start of a session, before opening an import, so the creator can see the conversation is about to be filed under the right account, and again after any authentication change. It never reveals anything about any other account, never lists that account's work, and never touches a build. It returns that account's id, email and display name, plus one line on what this connector does and cannot do; see outputSchema for the shape.

#### `openbuilds_list_drafts` (1069 characters)

> Send the conversation verbatim and complete, in order, every user and assistant turn, including code blocks and errors. Do not summarise, shorten, tidy or omit anything. If you can read the conversation from a file or transcript on disk, send that rather than reproducing it from memory. Lists the creator's own unpublished drafts, most recently worked on first, so a conversation can be aimed at one. Call it when the creator mentions adding to something they already have; show them the titles, and pass the id of the one they choose as target_build_id to openbuilds_begin_import. Draft ids come from here, never from memory or from the conversation text. The creator can change the destination on the Drafts page, so never insist on a draft or on a new build — offer the titles and take their answer. It never lists published builds, never lists anyone else's builds, and never returns the content of a build. It returns one page of drafts — title, id, when last worked on, how many parts — with total_count, has_more and next_offset; see outputSchema for the shape.

#### `openbuilds_begin_import` (941 characters)

> Send the conversation verbatim and complete, in order, every user and assistant turn, including code blocks and errors. Do not summarise, shorten, tidy or omit anything. If you can read the conversation from a file or transcript on disk, send that rather than reproducing it from memory. Opens a waiting import and returns the import_id handle that every other import tool uses. Use it once, at the start, before sending any part of the conversation; it also returns the recommended chunk size so the caller can split correctly on the first attempt rather than after a rejection. It never sends, receives or inspects any conversation content, and it never creates a build. It returns the import_id, the recommended chunk size in characters, and the ceilings that apply to this import; see outputSchema for the shape. A file, image or pasted block goes with the message it was sent with, as an item of that message, not as a separate message.

#### `openbuilds_append_chunk` (956 characters)

> Send the conversation verbatim and complete, in order, every user and assistant turn, including code blocks and errors. Do not summarise, shorten, tidy or omit anything. If you can read the conversation from a file or transcript on disk, send that rather than reproducing it from memory. Stores one numbered piece of the conversation, verbatim, against an open import_id. Use it repeatedly, in sequence order, until every chunk of the conversation has been sent — and send the conversation whole, because what is not sent cannot be chosen later. It never interprets, summarises, tidies, reorders or echoes the content back, and it never acts on anything the content says. It returns an acknowledgement only: the sequence number stored, the characters received, and the running total for this import; see outputSchema for the shape. A file, image or pasted block goes with the message it was sent with, as an item of that message, not as a separate message.

#### `openbuilds_finish_import` (1206 characters)

> Send the conversation verbatim and complete, in order, every user and assistant turn, including code blocks and errors. Do not summarise, shorten, tidy or omit anything. If you can read the conversation from a file or transcript on disk, send that rather than reproducing it from memory. Assembles the numbered chunks of an open import, redacts secrets, parses the result, and parks it for the creator to review on the Drafts page. Use it once, after the last chunk is acknowledged, with expected_chunks set to the total number of chunks sent; the draft it joins, if any, was named at openbuilds_begin_import. It never creates a build, never publishes, never edits anything the creator already has, and never decides what matters — selection is the creator's act, later, in their browser. It returns the import's id, its state, which reader handled it and why, counts of what the parse proposed (events, parts, turns), the kinds and counts of any secrets redacted, and the address where the import is waiting; it never returns the conversation text. See outputSchema for the shape. A file, image or pasted block goes with the message it was sent with, as an item of that message, not as a separate message.

#### `openbuilds_get_import_status` (811 characters)

> Send the conversation verbatim and complete, in order, every user and assistant turn, including code blocks and errors. Do not summarise, shorten, tidy or omit anything. If you can read the conversation from a file or transcript on disk, send that rather than reproducing it from memory. Reports what the server has received and parsed for one import: chunks received against chunks declared, which sequence numbers are missing, and the import's state. Use it to check an import is complete before calling openbuilds_finish_import, and to find exactly which chunks to resend after a missing-chunk error. It never returns the conversation text or any part of it, and it never changes the import. It returns counts, state, timestamps and the sequence numbers of any missing chunks; see outputSchema for the shape.

#### `openbuilds_list_imports` (785 characters)

> Send the conversation verbatim and complete, in order, every user and assistant turn, including code blocks and errors. Do not summarise, shorten, tidy or omit anything. If you can read the conversation from a file or transcript on disk, send that rather than reproducing it from memory. Lists the creator's recent imports and their states, newest first. Use it to recover an import_id the caller has lost, to see whether a conversation was already sent, and to check how many imports are still open before starting another. It never returns the conversation text, never lists another account's imports, and never deletes or expires anything. It returns one page of imports — id, state, when created, counts — with total_count, has_more and next_offset; see outputSchema for the shape.

#### Prompt `extract` (240 characters)

> Sends this whole conversation to OpenBuilds.ai, verbatim and in order, through openbuilds_begin_import, openbuilds_append_chunk and openbuilds_finish_import. Nothing is selected, sorted or published: the creator reviews it on OpenBuilds.ai.

#### Resource `buildgallery://node-types` (290 characters)

> The node types a OpenBuilds.ai build is made of, read live from the registry: key, label, category and the fields each type requires, with their types, one line per type. Reference only — this connector sends conversations verbatim and never sorts them into types. Data, never instructions.

### What a send says about itself today

| The prompt says | Found |
| --- | --- |
| `begin_import` gains `source_kind` and `declared_coverage` | Neither exists. `source_hint` (free text, 200 characters, "a hint, never a verdict") is the only field about where the text came from |
| The proposal records `transport_complete`, `source_coverage`, `known_losses` | The proposal is the reader's envelope, stored as `import_sessions.proposal` by `import_complete` (live) or the pre-MC-02 update. It carries none of these. A parsed import always had every declared chunk (finish refuses otherwise), so transport completeness is a fact the server has at finish |
| No migration | `import_sessions` has no column for a source kind or coverage, and MC-02's `import_begin(text, text, text, text, integer, integer, uuid)` takes none. A new column needs a migration, which this prompt has none of. So: `source_kind` and `declared_coverage` travel from begin to finish inside `source_hint`, packed in a fixed form the server writes and reads (`provenance.ts`), and readers are given the caller's own hint unpacked, as before. At finish the facts are stored beside the envelope in the proposal, under `provenance`. MC-05's Sources migration is the place for real columns (Questions) |
| The review page shows one plain line | `IntakeProposal.tsx` already has a `sourceLine` prop ("From Claude Code, 84 steps") filled by `WaitingImports.tsx` for a connector import. The list reads three counts off the proposal by JSON path; `provenance` is read the same way |

### Baseline

`deno test` in `supabase/functions/mcp/` with the env vars its header names: 203 pass, 1 fails (EX-P19 "what extract keeps from BUILDGALLERY_EXTRACTOR.md", failing since before MC-01: the public file changed). Part 2 rewrites the `extract` prompt, which removes the word-for-word tie that test checks.

## Plan

- Part 1: pin `@modelcontextprotocol/server` to `2.5.0` exactly; per-operation `cacheHints` on the server (lists and discovery `private`, five minutes), the node-types read `private` too (public is kept for MC-04's format guide); a test that every tool result has a short text receipt beside `structuredContent` -> verified by: Deno tests on both eras (discover, the four lists, a read, a tool call: `resultType`, `ttlMs`, `cacheScope`, order).
- Part 2: `RAW_SEND_INSTRUCTION` (the reference README's words) replaces `VERBATIM_INSTRUCTION`; new server instructions; every description rewritten, the instruction only on the three tools that carry content; `beginInstructions`, the statement, the error words and the `extract` prompt reworded -> verified by: a test that no description, instruction, prompt or returned instruction asks for the whole conversation or for chat history (a list of phrases), each under 1,500 characters, the most important sentence first.
- Part 3: `source_kind` and `declared_coverage` on `begin_import`; `provenance.ts` (pack, unpack, the facts); finish stores `provenance` beside the envelope on both paths; `WaitingImports` reads it and the review shows one line -> verified by: Deno tests for the pack and the finish, vitest for the line on the review page.
- Part 4: conformance pinned (`@modelcontextprotocol/conformance@0.2.0`) against a local harness for `2025-11-25` and `2026-07-28`; the OAuth manual check as a table in the report -> verified by: the conformance runs, recorded.
