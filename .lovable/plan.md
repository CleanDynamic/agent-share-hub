# Apply CN-09, CN-10 and CN-12

## What I found (read-only checks, nothing changed)

- None of the three files is applied. The last applied migration is CN-08 (`drizzle/migrations/0101_cn08_topic_follows.sql`).
- **CN-09 cannot apply as things stand.** Its header says it runs after `20270102120000_cn00_relations_reads_watches.sql`, and that file has never been applied here: the tables `watches` and `thread_reads` do not exist, and `builds`, `openbuild_posts` and `notifications` have no `group_id` column. CN-09 would fail at line 151 (`CREATE INDEX ... ON public.watches`) and roll back.
- CN-12 runs after CN-09 (it uses `cn_hears`), so it is blocked by the same thing.
- CN-10 has no blocker: `profile_reader_view(text)` and `idx_build_nodes_source_node` both exist.
- Everything else the four files rely on is in place: CS-07 comment columns, CS-11 `build_mutes`, CM-09 `post_follows.last_read_at`, CM-10 `post_attachments.hidden_by`, MC-06 `composed_drafts`, `rc_notify` (8 arguments), `is_blocked_between`, `connector_blocked`.
- None of the four files has its own `BEGIN`/`COMMIT`, writes to `storage.buckets`, or drops a table or column. CN-00 has three `DROP CONSTRAINT IF EXISTS` lines, each on a table it has just created and each followed by re-adding the constraint.

## Steps

Each file is applied exactly as written (by file path, no edits), in its own transaction. I stop at the first error and paste it word for word, with no fix of my own.

1. `20270102120000_cn00_relations_reads_watches.sql` — the missing prerequisite. Adds the `piece_relations` view, `group_id` on three tables, `thread_reads`, `watches`, and their triggers.
2. `20270109120000_cn09_attention.sql`
3. `20270110120000_cn10_profile_reuse.sql`
4. `20270111120000_cn12_no_dead_ends.sql`

After each one: confirm the saved copy under `drizzle/migrations/` is byte-identical to the file.

## Checks after all four

- `watches`, `thread_reads`, `follow_notices`, `removed_steps`, `weekly_emails` exist with row level security on; `weekly_emails` is unreachable by signed-in and signed-out roles.
- `cn_hears`, `cn_comment_thread`, `get_most_used_step`, `credit_composed_rebuild`, `claim_weekly_watched` exist with the grants each file states.
- The new triggers on `follows`, `thread_reads`, `post_follows`, `build_nodes` and `build_comments` are listed.
- `build_comments` is in the live-updates publication.
- Signed-out reads of builds and posts still return 200, and `get_most_used_step` answers for a real username.
- Regenerate the database types and read the build result.
- Commit.

## What changes for people once applied

- "New build" notices to followers stop until a follower presses the bell on a profile (`follow_notices` starts empty; 80 follows exist today). This is what CN-09 is written to do.
- Comment notices also go to people watching a thread or build, once each.

## Not included

- `20261231120000_cl04_facets_moved_values.sql` is also unapplied; you did not ask for it and these four do not need it.
- No edge function is deployed (including `weekly-email`), and no app code is changed.
- `SKIPPED.md` and the files it lists stay as they are.
