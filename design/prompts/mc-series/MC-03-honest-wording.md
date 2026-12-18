# MC-03: honest wording and the current protocol

Branch `mc-03-honest-wording`. Pull request title: **MC-03 selected sources, coverage and the 2026-07-28 protocol**.

Research 01, sections 1, 5, 6 and 7, is the brief.

## Part 0: plan

Record the installed SDK version and whether `createMcpHandler` already serves `2026-07-28` (`server/discover`, `resultType`, cache fields). Record every tool description and the server instructions in full.

## Part 1: the protocol

- Pin `@modelcontextprotocol/server` to an exact tested version that supports `2026-07-28` alongside 2025 clients (the official v2 dual-era handler). No fork, no hand-written protocol.
- List results and the format resource carry `ttlMs` and `cacheScope` (`private` for anything per user, `public` only for the format guide). Tools stay in a fixed order.
- Every result returns a short text receipt beside `structuredContent`.
- Keep dynamic client registration; add client ID metadata documents if the Supabase OAuth server supports them, and say in the report if it doesn't.

## Part 2: the wording

Rewrite the server instructions and every description so none asks for the whole conversation or for chat history. The raw-send instruction becomes the reference README's: send what the builder selected, exactly as it appears; if a file or export is available, send that; never rebuild a conversation from memory. Descriptions stay under 1,500 characters, most important sentence first.

## Part 3: what a send says about itself

- `begin_import` gains `source_kind` (`export_file`, `session_log`, `paste`, `model_supplied`) and optional `declared_coverage` (`whole`, `part`, `unknown`).
- The proposal records `transport_complete` (all declared chunks arrived) separately from `source_coverage`, and `known_losses` as codes.
- The review page (`IntakeProposal.tsx`) shows one plain line: "Sent by Claude from what it was given · coverage not known" or "From a session file". Not a score.

## Part 4: tests

Conformance with the official framework for `2025-11-25` and `2026-07-28` (`npx @modelcontextprotocol/conformance` pinned). The OAuth manual check for Claude, Claude Code, ChatGPT and Cursor goes in the report as a table to fill.
