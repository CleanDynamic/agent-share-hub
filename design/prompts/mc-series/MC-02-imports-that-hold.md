# MC-02: imports that hold

Branch `mc-02-imports-that-hold`. Pull request title: **MC-02 atomic imports, conflicts, limits and logs without content**.

Research 06, sections 6 to 8 and 13, is the brief.

## Part 0: plan

Record how `begin_import`, `append_chunk` and `finish_import` count, check and write today, line by line, and where a race could slip through (count then insert in separate calls; finish reading while an append lands; two finishes).

## Part 1: begin, append, finish in one transaction each

Move each into a database function (invoker where possible) so check and change happen together:
- **begin:** reserve the open slot and the daily allowance, bind the target draft to the caller, fix creator and expiry.
- **append:** unique `(import_id, seq)`; same bytes is success, different bytes is a conflict error naming the sequence number; totals rise only for new data; ceilings checked in the same transaction.
- **finish:** seal (no more appends), freeze the chunk list, take a processing lease once, write one result; a retry returns it.

States a client can read: `open`, `waiting_for_chunks`, `sealed`, `processing`, `parsed`, `failed_retryable`, `failed`, `expired`, `quarantined`. Keep today's state names readable for old rows.

## Part 2: extra limits

Before parsing JSON: request bytes. Then decoded UTF-8 bytes, chunk count, metadata length. Add a per-account storage ceiling and a short-window burst limit per user and client, kept in the database (or `_shared/rateLimitStore.ts` if it already does this atomically). Replace the in-memory limiter in `public-api` with the same store; keep the in-memory one only as load shedding.

## Part 3: duplicates by source

Duplicates are found by `(user_id, source harness, source session id)` when the source has one, and by the redacted hash only when it doesn't. A later version of the same session is a new revision, not a duplicate.

## Part 4: logs and tracing without content

- One allowlist of log fields (research 06, 13.1). Nothing else is logged.
- Any Sentry or tracing in `monitor.ts` records no tool arguments or results: switch off MCP input and output capture explicitly.
- `traceparent` is validated; an invalid one is replaced; it is never authority.
- Add a canary test: an import carrying a fake secret and a marker string; assert neither appears in logs, errors, receipts or `monitor.ts` payloads.

## Part 5: the 400,000-character case

Benchmark finish at the ceiling with the worst fixtures (deep JSON, long lines, many matches) and record CPU in the report. If it exceeds the platform limit, finish returns `processing` and a lease-based retry completes it; never `waitUntil` as a queue.

Migration: written, not applied. The current functions keep working until it is applied.
