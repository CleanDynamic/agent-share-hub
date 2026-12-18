# MC-05: sources

Branch `mc-05-sources`. Pull request title: **MC-05 every send kept as a source**.

Research 02, sections 1 and 12, and research 06, section 10, are the brief. Decision 5 in the reference README sets retention.

## Part 0: plan

Record what happens to an import's text after it is parsed today (`proposal` on `import_sessions`, chunk objects deleted) and how the expiry cron removes rows.

## Part 1: the source record

Add `public.import_sources`, owner-only under RLS:
- `id`, `user_id`, `client_id` (from the token, never the caller's say-so), `tool` (the harness or app name the client maps to), `source_kind`, `source_session_id`, `revision`, `title`, `project_hints` (repo remote, folder name, file hashes; no file contents), `entries` (manifest: name, media type, size, hash), `secret_findings` (counts by kind), `known_losses`, `redacted_path` (in the `imports` bucket), `raw_expires_at`, `created_at`, `deleted_at`.
- `import_sessions` gains `source_id`. A finished raw send writes the redacted copy to storage and a source row in the same step as the proposal.
- Raw bytes keep the 7-day expiry. Redacted copies stay until the builder deletes the source.

## Part 2: deleting

A source can be deleted by its owner: row marked, redacted object removed, any group membership removed, drafts that cite it keep their text and show "Source deleted". The expiry job deletes raw bytes on time and alerts (through `monitor.ts`, counts only) if it falls behind.

## Part 3: Drafts shows sources

The Sessions column in `DraftsView.tsx` becomes a count of sources with the latest few, each with its tool, title, how it arrived and when. The full hub is MC-07; this part makes the data real.

## Part 4: tests

A raw send produces exactly one source; a resend of the same session is a new revision of it; delete removes the object and keeps citing drafts readable; RLS keeps B out of A's sources by every route.

Migration: written, not applied.
