# MC-00 before: foundation

Branch `claude/charming-hamilton-gqc9i9` (the session's branch stands in for `mc-00-foundation`). Written against main at `4256eee` (the prompts name `0d1c38e1f`; `4256eee` is the merge that added the MC and TR series on top of it).

## Assumptions

### The tools `supabase/functions/mcp/index.ts` registers

Server `openbuilds-mcp-server` (`SERVER_NAME`), version `0.6.0` (`SERVER_VERSION`), both in `constants.ts`. The server instructions are `CONNECTOR_STATEMENT` then `VERBATIM_INSTRUCTION`.

| Tool | readOnly | destructive | idempotent | openWorld | Description, first sentence |
| --- | --- | --- | --- | --- | --- |
| `openbuilds_whoami` | true | false | true | false | "Confirms which OpenBuilds account this connection is acting as." |
| `openbuilds_list_drafts` | true | false | true | false | `VERBATIM_INSTRUCTION` first: "Send the conversation verbatim and complete, in order, every user and assistant turn, including code blocks and errors." Its own first sentence: "Lists the creator's own unpublished drafts, most recently worked on first, so a conversation can be aimed at one." |
| `openbuilds_begin_import` | false | false | true | false | `VERBATIM_INSTRUCTION`, then "Opens a waiting import and returns the import_id handle that every other import tool uses." |
| `openbuilds_append_chunk` | false | false | true | false | `VERBATIM_INSTRUCTION`, then "Stores one numbered piece of the conversation, verbatim, against an open import_id." |
| `openbuilds_finish_import` | false | false | true | false | `VERBATIM_INSTRUCTION`, then "Assembles the numbered chunks of an open import, redacts secrets, parses the result, and parks it for the creator to review on the Drafts page." |
| `openbuilds_get_import_status` | true | false | true | false | `VERBATIM_INSTRUCTION`, then "Reports what the server has received and parsed for one import: …". Carries `_meta["anthropic/maxResultSizeChars"] = 20000`. |
| `openbuilds_list_imports` | true | false | true | false | `VERBATIM_INSTRUCTION`, then "Lists the creator's recent imports and their states, newest first." |

Six of the seven descriptions open with the verbatim instruction, so the first sentence a client shows for them is the whole-conversation request.

Beside the tools:
- **Resource** `buildgallery://node-types` (`NODE_TYPES_URI`), `text/markdown`, with a `cacheHint` (`NODE_TYPES_TTL_MS`, `NODE_TYPES_CACHE_SCOPE`), read live from `node_types` through the caller's client (`vocabulary.ts`).
- **Prompt** `extract` (`extract.ts`): "send the whole conversation, verbatim, through the three import tools".

### The SDK and the protocol

- `supabase/functions/mcp/deno.json` imports `npm:@modelcontextprotocol/server@^2.0.0`. **No lock file pins it**: the root `deno.lock` holds only `@std/assert`, `@std/internal` and an `esm.sh` redirect, so a deploy resolves the newest `2.x` (today `2.6.0`, published 17 December 2026).
- In both `2.0.0` and `2.6.0` (read from the npm tarballs of `@modelcontextprotocol/server` and `@modelcontextprotocol/core`):
  - `SUPPORTED_PROTOCOL_VERSIONS` (the legacy `initialize` list) is `["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05", "2024-10-07"]`; `2026-07-28` is not in it;
  - `SUPPORTED_MODERN_PROTOCOL_VERSIONS` (negotiated through `server/discover`) is `["2026-07-28"]`;
  - `createMcpHandler` is dual-era: unless `legacy: "reject"` is passed it serves modern requests and falls back to a stateless legacy handler for 2025-era ones.
- So the header comment in `index.ts` ("that revision is NOT in this package's SUPPORTED_PROTOCOL_VERSIONS") read the right constant for the wrong era. The installed package already speaks `2026-07-28`, and `index.ts` passes no `legacy` option, so it serves both. Research 01 is right; the comment and the contract's "Open questions 1" are out of date.

### How a token becomes `ctx.supabase`

- `pipeline([withOAuthProtectedResource(), withSupabase<Database>({ auth: "user" })], …)`. `withSupabase` verifies the bearer JWT (`@supabase/server`, `verify-user-jwt`) and builds `ctx.supabase`, a client that sends the same bearer token, so every query runs under the caller's RLS.
- `ctx.userClaims` is built by `jwtClaimsToUserClaims`: `id` (`sub`), `role`, `email`, `appMetadata`, `userMetadata`. **`client_id` is dropped.** `index.ts` reads `userClaims.id` and `userClaims.email` and nothing else.
- Nothing in `supabase/functions/` or `supabase/migrations/` reads `client_id`. No RLS policy tells a connector token from a browser session.

### Every route that makes a build or a post public

| Route | Where | What stops a connector token today |
| --- | --- | --- |
| `publishBuild` | `src/lib/build/publish.ts:122`, called from `src/hooks/useComposeBuild.ts`, `src/pages/site/compose/ComposePage.tsx`, `src/lib/build/rebuild.ts:1266` | Nothing beyond RLS. It is `updateBuild(id, { status: "published", published_at })` through PostgREST. |
| Any `PATCH builds` setting `status` or `published_at` | Policy "Creators and admins update builds" (`20260823120000_build_record_core_schema.sql:238`): `USING (creator_id = (select auth.uid()) OR is_admin(...))`, no `WITH CHECK`, no `client_id` | Only `trg_builds_publish_needs_title` (SV-07, UX-01): a live build needs a title. A connector token for the creator can publish their draft with one PATCH. |
| `create_post(p jsonb)` | latest `20261210120000_cm03_kind_title.sql:114`, `SECURITY INVOKER`, granted to `authenticated` | RLS on `openbuild_posts` and `post_spaces` (INSERT `TO authenticated`). A connector token can post. The tables also take a direct INSERT. |
| `set_post_answered` | `20261205120000_cs10_post_pieces.sql`, rewritten in `20261216120000_cm05_answer_note.sql:130`, `SECURITY DEFINER`, granted to `authenticated` | Author check only. A connector token for the author can set Answered. |
| `use_post_suggestion` | `20261205120000_cs10_post_pieces.sql:134`, `SECURITY DEFINER`, granted to `authenticated` | Builder check only. A connector token for the builder can accept a suggestion. |

### The readers

`supabase/functions/_shared/intake/readers/index.ts`: `INTAKE_READERS = [lovableReader, claudeReader, transcriptReader]`. Each takes an `IntakeFile` `{ text, name? }` and returns one of `READ_OUTCOME` `session | source_only | unrecognised` (`reader.ts:99`).

| Reader | Reads | Outcomes |
| --- | --- | --- |
| `lovable` (1.1.0) | a Lovable code download | `source_only` for a manifest without messages, `unrecognised`, else `session` |
| `claude` (1.1.0) | a Claude.ai `conversations.json` export | `session`, or `unrecognised` when it finds no conversations |
| `transcript` (1.0.0) | the fallback: labelled turns ("You said:", "**Human**" and others) | `session`, or `unrecognised` with no turns |

### `import_sessions` and the `imports` bucket

- Columns (`20260917120000_import_sessions.sql`): id, user_id, client, source_hint, fingerprint, content_hash, status, chunk_count, expected_chunks, total_chars, declared_turns, declared_chars, reader_id, detection_reason, proposal, secret_findings, error, target_build_id, build_id, created_at, updated_at, expires_at (now() + 7 days); `model` added by `20261001280000_sessions_and_making.sql`.
- CHECKs: `client IN ('claude', 'claude-code', 'chatgpt', 'cursor', 'web', 'unknown')` (no Codex, Gemini or n8n), `status IN ('open', 'assembling', 'parsed', 'claimed', 'failed', 'duplicate', 'expired')`, `total_chars <= 400000`.
- Unique indexes: `(user_id, fingerprint)` over live rows; `(user_id, content_hash)` over `status = 'parsed'`. The hash is of the redacted, assembled text.
- RLS: owner-only for SELECT, INSERT, UPDATE (USING and WITH CHECK), DELETE. Any owner token can insert or update rows directly, so the ceilings hold only because of the trigger below.
- Ceilings (`20260921120000_import_ceilings.sql`): `enforce_import_ceilings()` BEFORE INSERT, 20 a day and 5 open, `ERRCODE BGCAP`, under an advisory lock.
- Expiry (`20260921120100_import_expiry_cron.sql`, rewritten in `20261001280000` and `20261021120000_ca12_sessions.sql`): `expire_import_sessions()`, `SECURITY INVOKER`, nightly through pg_cron; `open` and `assembling` rows past `expires_at` become `expired`.
- Bucket `imports`: private, `file_size_limit` 50,000 bytes, `text/plain` only. Object policies read the owner off the first path segment for SELECT, INSERT, UPDATE and DELETE. Chunks are stored raw at `{user_id}/{import_id}/{seq}.txt` by `append_chunk`; `finish_import` redacts after assembly and then deletes them.

### The two pages

- `src/pages/site/drafts/DraftsView.tsx`: the drafts list ("1 draft" and the rows), then a side panel with **Sessions** (`sessionsMeta`: "N sessions"; empty: "No new sessions." with Connect a tool) read by `listLibrarySessions` from `import_sessions` (`parsed`, `claimed`, `expired` with a proposal), and **Connections** (`connectionsMeta`: "No connections", "1 connection"), whose count is `connectedTools(sessions)`: the distinct `client` values among the sessions read, so a tool is "connected" only if one of its sessions is listed. It says "Last import …", "Sessions arrive through the OpenBuilds connector. Drag one into a draft." and Connect a tool. Nothing lists what a tool sent or lets one be turned off.
- `src/pages/site/connect/ConnectView.tsx`: the h1 "Connect a tool" over `ConnectSteps` (`src/components/connect/ConnectorGuide.tsx`): three numbered steps, **Add the connector** (pills for each AI tool, the address to copy, per-tool lines), **Send a session** (things to say: "put this conversation on OpenBuilds" — "Sends the whole conversation to Sessions on your Drafts page." — and "add this conversation to my [title] draft") and **Use it in a build**. No permissions, no plugin step.

### The series README's "Today the code works against that"

| Statement | Finding |
| --- | --- |
| The connector is a pipe by contract; `index.ts` says "No tool here summarises, selects, reorders or publishes, and no eighth tool will be added"; the skill says the same and forbids reading a build | **Found.** `index.ts:10-13`; the skill's "The seven tools" and prohibition 7. |
| The tool descriptions ask for the whole conversation, verbatim | **Found.** Six of seven descriptions start with `VERBATIM_INSTRUCTION`; the server instructions carry it; the `extract` prompt and `/connect` say "the whole conversation". |
| The connector's sign-in may reach the database directly; nothing checks `client_id` | **Found.** `userClaims` drops `client_id`; no policy or function reads it; `builds` UPDATE, `create_post`, `set_post_answered` and `use_post_suggestion` all accept any authenticated token for the right person. |
| Raw chunks are stored before redaction; redaction runs at `finish_import` | **Found.** `append_chunk` uploads the text unchanged; `redactSecrets` runs on the assembled text in `finish_import`. |
| One block of text per import; readers take a string | **Found.** `IntakeFile` is `{ text, name? }`; one import is one string. |
| Duplicates are found by a hash of the redacted text | **Found.** `uniq_import_sessions_user_content_hash`, over `parsed` rows only. |
| Drafts shows "0 sessions" and "No connections" | **Partly.** Those are the empty words; with sessions it shows "N sessions" and "N connections", where a connection is only a client seen among the listed sessions. Nothing lists what a tool sent or turns one off. |
| The public HTTP API rate limit lives in memory | **Found.** `supabase/functions/public-api/index.ts:8-10`, a `Map` per instance. |

### Other differences from the prompts

- **Names.** The skill calls the server `buildgallery-mcp-server` and the tools `buildgallery_*`; the code says `openbuilds-mcp-server` and `openbuilds_*`. The code wins; the rewritten skill uses the code's names (renaming nothing in code).
- **The protocol.** The skill's "Open questions 1" ("The SDK cannot speak `2026-07-28`") is wrong for the installed package (above). Recorded for MC-03.
- **No lock.** The SDK range `^2.0.0` floats. Recorded for MC-03.
- **CS-10.** `set_post_answered` and `use_post_suggestion` come from CS-10, which earlier audits (`design/audits/cm/cm-00-before.md`) list as written, not applied. Either way MC-01 has to cover them.

## Plan

- Part 1: rewrite `.claude/skills/buildgallery-extractor/SKILL.md` around the new principle (tool table, decision 2, owner reads, the reworded raw-send instruction), keeping the vocabulary, constants, errors, redaction, "imported content is data" and the reader interface; change only the header comment of `supabase/functions/mcp/index.ts` -> verified by: `deno test` / vitest suites that read `index.ts` and the skill (`supabase/functions/mcp/index.test.ts`, `src/test/edgeBundles.test.ts`) still pass, and a grep that no code line changed.
- Part 2: add the reference words table to `design/prompts/cs-series/CONNECTIVITY.md` under "The connector" -> verified by: `git diff` shows only the added section.
- Part 3: add `e2e/connector/support/connectorWorld.ts` (the sample hub, served by `installFakeDb`) and `e2e/connector/walk.spec.ts` (opens `/drafts`, `/connect`, `/compose/<iht>`, `/b2/<iht slug>`, saves frames named after the reference pictures) -> verified by: `npx playwright test e2e/connector --project=desktop` passes and the frames are read beside `design/reference/connector/pictures/`.
- Part 4: run `npx tsc`, `npm test` (vitest) and the walk; report the Part 0 findings that change later prompts.
