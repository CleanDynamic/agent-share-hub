# MC-05 before: sources

Branch `claude/laughing-bohr-qwtked` (the session's branch stands in for `mc-05-sources`). Written against main at `980928f` (MC-04 merged on top of the prompts' `0d1c38e1f`).

## Assumptions

### What happens to an import's text after it is parsed today

Two paths, chosen by whether MC-02's functions answer (`rateHit` is the probe).

**MC-02 path (`finishThroughPipe`, `supabase/functions/mcp/index.ts`).**
1. Each chunk is redacted on arrival (`appendThroughPipe`) and stored, secrets removed, at `{user}/{import}/{seq}.txt` in the private `imports` bucket. `import_chunks` holds its hashes and sizes, never text.
2. Finish seals, takes the lease, downloads every chunk, checks each against `stored_sha256`, joins them (`joinRedacted`), redacts the whole again, hashes it, routes it to a reader.
3. `import_complete` writes the reader's envelope into `import_sessions.proposal` (with MC-03's `provenance`), plus counts, findings, hash, reader and `source_session_id` / `source_revision` / `revision_of`.
4. **The joined, redacted text is then thrown away.** `removeChunks` deletes every chunk object, on `parsed` and on `duplicate`. What survives is the proposal: the reader's nodes and events, which hold the text the reader kept, not the source.

**Pre-MC-02 path (migration not applied).** Chunks are stored **unredacted**, joined and redacted at finish, the proposal written by a direct `UPDATE`, chunks removed. Same end state.

So today **no copy of what was sent survives a finish**: confirmed. A source record needs the redacted joined text written somewhere before the chunks go.

### How the expiry removes rows

- `expire_import_sessions()` (nightly pg_cron, `20260921120100`, widened by MC-02): **status only**, flips overdue `open`, `waiting_for_chunks`, `assembling`, `sealed`, `failed_retryable` and lapsed `processing` rows to `expired`. Parsed rows are never swept. It touches no storage, deliberately: deleting an object needs the storage API and a session, and the contract forbids the service-role key in this feature.
- Sweep one is per builder: `begin_import` expires the caller's overdue rows and removes their chunk objects (`expireOverdueImports`, or `import_begin` on the MC-02 path), capped at `EXPIRY_SWEEP_LIMIT` imports per call.
- **No row is ever deleted** (MC-02's guard refuses `DELETE`). "Removes rows" in the prompt is a status change.
- Leftover chunk objects (a `removeChunks` that failed, an abandoned import whose builder never returns) stay in the private bucket until that builder's next begin. Nothing counts them.

### The prompt against the code

| The prompt says | Found |
| --- | --- |
| "Raw bytes keep the 7-day expiry" | On the MC-02 path chunks are already redacted per chunk before they are stored, so the "raw bytes" are the chunk objects (redacted per chunk, not yet joined and redacted whole). On the old path they are truly raw. Either way they are the chunk objects, and they keep `expires_at` (7 days). `raw_expires_at` copies it |
| "writes the redacted copy to storage and a source row in the same step as the proposal" | The proposal is written by `import_complete` (invoker). MC-05 adds `import_complete_source`, which calls `import_complete` and writes the source row **in the same transaction**. The redacted copy is uploaded just before it (an object cannot join a transaction); a copy left by a call that then failed is overwritten by the retry, or removed |
| `redacted_path` "in the `imports` bucket" | The bucket's `file_size_limit` is **50,000 bytes**; a redacted copy is up to 1,200,000 (`MAX_TOTAL_BYTES`). The migration raises the bucket's limit to 1,200,000. Chunks keep their 50,000-byte limit in `import_append` and the code |
| `client_id` "from the token" | `auth.jwt() ->> 'client_id'`, read inside the function, as MC-01's `is_connector()` does. Null for a browser send |
| `tool` "the harness or app name the client maps to" | **Nothing maps an OAuth `client_id` to a name** (no table; `auth.oauth_clients` is not readable by an invoker function, and a definer one would be a new exception). The tool is taken, in order, from the reader that recognised the source when it names a harness (`claude` -> Claude, `lovable` -> Lovable), else from the connected tool the send named at begin (`client`, one of the six the CHECK admits), else null. `client_id` is stored beside it from the token, so MC-07 can name tools by id |
| `source_kind` | MC-03's word, from `provenance.source_kind` (`export_file`, `session_log`, `paste`, `model_supplied`), null when the sender did not say |
| `source_session_id`, `revision` | MC-02 already computes them per import (`(user, reader, source_session_id)`). One source row per source: a later revision updates the same row (`revision`, `redacted_path`, title, entries, findings, losses) and every revision's import points at it with `source_id`. Each revision's copy has its own object, `{user}/sources/{import}.txt`, so a citation into revision 1 is not silently moved |
| `project_hints` (repo remote, folder, file hashes) | No reader produces any of these today (the bundle readers are MC-10 to MC-12). Stored as `{}`; the column and its shape check are ready |
| `entries` manifest | One entry today: the joined text (`name` the sender's hint or `session.txt`, `text/plain`, bytes, sha256). Bundles add more |
| "any group membership removed" | **Groups do not exist yet** (MC-07). Nothing to remove; MC-07's membership table must cascade on a source's deletion, noted in the migration |
| "drafts that cite it keep their text and show 'Source deleted'" | Drafts copy the proposal's text when a session is added (`attachSession`); they never read the source copy, so they keep their text by construction. Composed drafts that cite sources are MC-06. Here: `sourceLabel` returns "Source deleted" for a deleted source, and the Drafts list shows it |
| "The expiry job deletes raw bytes on time" | The nightly job cannot reach storage (above). MC-05 adds `import_raw_overdue()` (invoker): the caller's own chunk objects past their import's expiry, by path. `begin_import` removes them and, when there were any, reports the count through `monitor.ts` (`raw_overdue`, counts only), because finding any means a removal fell behind. A builder who never returns is still not reached: a question below |
| "The Sessions column in `DraftsView.tsx`" | It is the side panel's Sessions section (`SideSection label="Sessions"`), fed by `useLibrarySessions`. Its rows are draggable and carry the + menu, which the hub (MC-07) has not replaced, so they stay. When `import_sources` is live the head reads "14 sources" and the latest few sources are listed above them |

### Baseline

- `deno test` in `supabase/functions/mcp/` and `_shared/`: run before any change, recorded under Checks run.
- `supabase/tests/mc02-imports.sql` on a local replay.

## Plan

- Part 1: migration `20261226120000_mc05_sources.sql`: `import_sources` (owner-only RLS, MC-01's block list, a guard trigger), `import_sessions.source_id` (and the guard taught it), the bucket limit, `import_complete_source`; `finishThroughPipe` uploads the redacted copy and calls it when `import_sources` is live -> verified by: `supabase/tests/mc05-sources.sql` (one source per raw send, a revision, a duplicate) and Deno tests with the fake `rpc`.
- Part 2: deleting: the guard lets the owner's browser set `deleted_at` and then clear `redacted_path`, refuses a connector; `deleteSource` in `src/lib/build/sources.ts` marks the row and removes every revision's object; `import_raw_overdue()` and the begin sweep with the monitor report -> verified by: the SQL test, vitest for `deleteSource`, Deno test for the sweep and the report.
- Part 3: Drafts: `listSources` (count and latest few, `live: false` when the table is missing), the side panel's head "n sources" and the latest rows (tool, title, how it arrived, when) -> verified by: vitest on `draftsModel` and `DraftsView`.
- Part 4: tests: RLS keeps B out of A's sources by select, update, delete, insert, the function with A's import id, and storage -> verified by: the SQL test.
