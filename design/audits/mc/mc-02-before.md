# MC-02 before: imports that hold

Branch `claude/great-hopper-tadyyg` (the session's branch stands in for `mc-02-imports-that-hold`). Written against main at `c93c1df` (MC-01 merged on top of the prompts' `0d1c38e1f`).

## Assumptions

### How the three import tools count, check and write today (`supabase/functions/mcp/index.ts`)

**`openbuilds_begin_import`** (line 1644), five separate requests:

1. `expireOverdueImports` (line 469): one `UPDATE import_sessions SET status='expired'` for the caller's overdue `open`/`assembling` rows, then storage `list` and `remove` for each.
2. When `target_build_id` is given, a `SELECT id, status FROM builds` (owner and `status = 'draft'` checked in TypeScript).
3. When `fingerprint` is given, `findLiveImport` (line 866): a `SELECT` for a row with that fingerprint in `open`/`assembling`/`parsed`.
4. `INSERT INTO import_sessions`. The ceilings are the `BEFORE INSERT` trigger `enforce_import_ceilings` (`20260921120000_import_ceilings.sql`): an advisory lock per user, then `count(*)` of today's rows and of `open`/`assembling` rows. Inside one statement, so the count and the insert are atomic **with each other**.
5. On `23505` (the partial unique index on `(user_id, fingerprint)`), `findLiveImport` again.

Races and holes:
- The target is checked in request 2 and bound in request 4. It can be published in between.
- **The daily allowance can be reset.** `import_sessions` grants `DELETE` to its owner, and the trigger counts surviving rows. Deleting today's rows (through the Data API, with the same token) gives the allowance back. Cancel and retry are free.
- **Any column can be written directly.** The owner `UPDATE` policy covers every column, so a token can set `status = 'open'` on a parsed row, reset `chunk_count`, or put any `proposal` in place. Nothing outside the tools' own code holds the state machine.
- Overdue `open` rows are only expired by this call or the nightly job, so a builder with 5 abandoned imports and no new begin stays at the ceiling until the job runs (by design, kept).

**`openbuilds_append_chunk`** (line 1764), five requests:

1. Measure `text.length` against `MAX_CHUNK_CHARS`.
2. `SELECT id, status` (must be `open`).
3. Storage `list` of the import's folder, sum of object sizes **in bytes**, compared with `MAX_TOTAL_CHARS` (a character limit).
4. Storage `upload` with `upsert: true` at `{user}/{import}/{seq}.txt`.
5. Storage `list` again, then `UPDATE import_sessions SET chunk_count, total_chars`.

Races and holes:
- **Count then insert, in separate calls.** Two appends of different chunks can both pass step 3 and together cross the ceiling.
- **A retried chunk with different bytes silently replaces the first** (`upsert: true`). There is no conflict.
- **An append can land while finish is reading.** `finish` sets `assembling`, but step 2 of an append that started earlier has already passed, so its upload lands after `finish` listed the chunks. It is either ignored (left in the bucket) or, if it replaced an object finish has not downloaded yet, read in place of what was counted.
- The bucket's `file_size_limit` is **50,000 bytes** (`20260917120000_import_sessions.sql`). A 40,000-character chunk of non-ASCII text is up to 120,000 bytes, passes the character check and then fails at upload with "not stored" and no limit named.
- **The raw chunk is stored before redaction.** Secrets sit unredacted in the private bucket until finish, up to 7 days for an abandoned import.

**`openbuilds_finish_import`** (line 1852):

1. `SELECT FINISH_COLUMNS`. `parsed` repeats the summary; `assembling` is "being assembled"; anything but `open` is refused.
2. **The claim:** `UPDATE ... SET status='assembling' WHERE status='open'`. Two finishes cannot both pass. Good.
3. List, download, join, redact, hash, `findWaitingTwin` (a `SELECT`), route, `UPDATE ... status='parsed', proposal`. A unique index on `(user_id, content_hash) WHERE status='parsed'` catches a twin landing between the lookup and the write.
4. Failure writes `failed` through `settle`. If `settle` itself fails, the row **stays `assembling` for ever**: there is no lease, so no later call can take it over (the monitor reports it as `stuck`; nothing recovers it but the nightly job, 7 days on).
5. A missing chunk puts the row **back to `open`**, which is the "unseal" the prompt's `waiting_for_chunks` names.

Races and holes: no seal against appends (above); no lease, so an isolate killed by the 2-second CPU limit mid-parse leaves `assembling` behind; every failure is `failed`, final, even a storage blip.

### Duplicates

`content_hash` is SHA-256 of the redacted assembled text, compared against the caller's `parsed` rows. Two different sessions that redact to the same text collide; a later version of one session is never seen as the same session. **No reader exposes a source session id today.** The Claude.ai export carries a `uuid` per conversation that `claude.ts` does not read; `lovable.ts` and `transcript.ts` have none.

### Limits

| Limit | Where today |
| --- | --- |
| Request bytes before JSON parsing | none. `createMcpHandler` reads the whole body |
| Chunk characters 40,000; total 400,000 | TypeScript; the total also as a `CHECK` on `total_chars` |
| Chunk bytes | only the bucket's 50,000-byte `file_size_limit`, reported as a storage failure |
| Chunk count | none (`seq` only has `min(1)`) |
| Metadata length | Zod: `client` 64, `model` 64 (and a `CHECK`), `source_hint` 200, `fingerprint` 200 |
| Per-account storage | none |
| Burst, per user and client | none in `mcp`. `_shared/rateLimit.ts` has a durable per-IP limit, but its store (`rateLimitStore.ts`) uses the **service role**, which the contract forbids in `mcp` |
| `public-api` | an in-memory `Map` per isolate keyed on `x-forwarded-for` (a header the caller writes), 60 a minute |

### Logs and tracing

- `monitor.ts` is already an allow-list: no Sentry SDK, an envelope built field by field, values shape-checked. So "switch off MCP input and output capture" has nothing to switch off. What it lacks is a test that keeps it that way, a single exported list of log fields, and a fresh trace when the caller's `traceparent` is invalid (it currently sends no trace at all then).
- `logFailure` in `index.ts` and `onerror` in `serveCaller` write free-form `console.error` lines (static text plus a code). No content, but not on the allow-list.

### The prompt against the code

| The prompt says | Found |
| --- | --- |
| "unique `(import_id, seq)`" | Chunks are storage objects; the path is the only key. A manifest table is needed to compare bytes and freeze a list |
| "invoker where possible" | All three are invoker. The state machine is held by a guard trigger that lets direct writes do only what the browser does (`parsed` to `claimed` or `expired`, overdue to `expired`, `model`), and the daily count holds because direct `DELETE` is refused. The burst counter (`edge_rate_limits`, service role only) needs one small definer function, exempted by name in MC-01's catalogue test with the reason |
| States `open` ... `quarantined` | Today's CHECK admits `open, assembling, parsed, claimed, failed, duplicate, expired`. The CHECK is widened (expand); the old names stay readable and `assembling` is still read as "being processed" |
| "source harness, source session id" | No reader has one. The reader result gains an optional `source_session_id`; the Claude.ai reader sets it when an export holds exactly one conversation with a `uuid`. The harness is the reader's id |
| "`_shared/rateLimitStore.ts` if it already does this atomically" | It is atomic (one upsert) but service-role. `public-api` may use it (it is not `mcp`); `mcp` uses its own definer function on the same table |
| "switch off MCP input and output capture" | There is no SDK capturing anything; a test fails if one is imported |
| Baseline | `deno test` in `supabase/functions/mcp/`: 180 pass, 1 fails before any change (EX-P19, as MC-01 recorded); `_shared/`: 134 pass |

## Plan

- Part 1: migration `20261225120000_mc02_imports_that_hold.sql`: new columns on `import_sessions` (`total_bytes`, `sealed_at`, `lease_token`, `lease_until`, `attempts`, `source_session_id`, `source_revision`, `revision_of`, `duplicate_of`), the widened status CHECK, `import_chunks` (the manifest), invoker `import_begin`, `import_append`, `import_seal`, `import_complete`, the guard triggers, the expiry sweep taught the new states. `index.ts` uses them when they are there and the current path when they are not -> verified by: `supabase/tests/mc02-imports.sql` on the local replay (races in two sessions, same and different bytes, seal, lease, retry, direct writes refused) and Deno tests with a fake `rpc`.
- Part 2: request bytes capped before JSON parsing; chunk bytes, chunk count and the per-account held bytes in the database; `import_rate_hit` per user and client; `public-api` on the database store with the in-memory map kept as load shedding -> verified by: the SQL test, Deno tests for the 413 and the burst refusal, a vitest for `public-api`'s rule.
- Part 3: duplicates by `(user_id, reader_id, source_session_id)`, a later version a new revision, the redacted hash only without one -> verified by: the SQL test and a Deno test with a reader that names its session.
- Part 4: `LOG_FIELDS` in `monitor.ts`, every log line built from it; a fresh trace for an invalid `traceparent`; a test that no Sentry SDK is imported; the canary (a fake key and a marker through begin, append and finish on both paths) -> verified by: `monitor.test.ts` and `index.test.ts`.
- Part 5: a benchmark of redact and route at 400,000 characters on the worst fixtures, CPU recorded in the report; the lease and attempts make a killed finish resumable -> verified by: `deno bench`, and the SQL test's lapsed lease.
