# RE-02 before: the breakdown

Read on main at `b4b2d396`, 28 December 2026.

## Assumptions

| Assumed | Checked | Found |
| --- | --- | --- |
| A private thing a connected tool writes goes through a definer function that refuses a revoked tool first | `20261227120000_mc06_composed_drafts.sql`, `20270102120000_mc14_post_proposals.sql` | Yes: `connector_blocked()`, then signed in, then `connector_may(scope)`, then the arguments. The body names `refuse_connector` in a comment, or MC-01's loop adds it |
| Limits are counted in the database | the same two | Yes, under `pg_advisory_xact_lock` or a row lock, each naming the constant it mirrors |
| A read is written to `source_reads` by `log_source_read` | MC-08, MC-14 | Yes. It takes named kinds, counts sixty an hour for each tool, and removes rows older than 90 days |
| Account deletion clears a new table by itself | `delete_account_rows` | Yes, when it references `auth.users` with `ON DELETE CASCADE`. It handles only the references that would refuse |
| `export-my-data` lists its tables | `export.ts`, `SOURCES` | Yes. A table that isn't there is named under `incomplete`, so before the migration a breakdown would be reported as missing data. The new sources are marked, and a missing table is left out |
| One read returns a whole breakdown | PostgREST returns 1,000 rows at most | No. 5,000 details need a function that returns one JSON value |
| `src/lib/classify/storage.ts` shows how to tell a missing thing | read | Yes: a schema error code, remembered until reload. `isMissingTable` in `compose.ts` does it in the edge function |
| Nothing else sorts after the new migration | `ls supabase/migrations` | The last is `20270115120500_re01_private_source_paths.sql` |

A test already fails on main: `MC-04: a label is accepted and turned into its id, in any letter case` (`_shared/format/check.test.ts:232`). It expects fewer labels to be converted than now are. Not touched.

## States

| What | State | Moves to | When |
| --- | --- | --- | --- |
| Breakdown | `in_progress` | `drafted` | Its draft is stored |
| | `drafted` | `drafted` | The draft is updated. Findings can still be recorded |
| | either | closed to writing | Its build is posted. It can be read and deleted |
| | either | gone | The builder deletes it, or their account; or 90 days pass since it was last worked on |
| Unit | `unread` | `read` | The AI says it read it to the end. Its `sha256` then is kept beside it |
| | `unread`, `read` | `set_aside` | With a reason |
| | `set_aside` | `read` | It is read after all |
| | `read` | `read`, open again | It is listed with a different `sha256` |
| | `read` | `unread` | Never. Listing a project twice must not undo the reading |
| Detail | no home | has a home | A home is recorded. A later one replaces it |
| Question | unanswered | answered | The builder answers, in the browser or through their AI. An answer given in the browser isn't replaced by one from a tool |
| Pass | not made | lent | Someone asks for a pass. For 30 minutes |
| | lent | done | `pass_done`, with every unit read or set aside |
| | lent | offered again | The 30 minutes pass |
| | done | offered again | A unit it covered changes |

Open isn't a state. It is worked out from the above every time.

## Plan

- Part 1: `supabase/functions/_shared/breakdown/` -> verified by: `open.test.ts`, each way of being open alone and the exact check
- Part 2: `20270116120000_re02_breakdowns.sql`, five tables and their functions; `export-my-data`; the limits tables -> verified by: `supabase/tests/re02-breakdowns.sql` on a local database with every migration, applied twice; `src/test/breakdown.test.ts` reads each limit in both places
- Part 3: `src/lib/breakdown/storage.ts` -> verified by: `src/test/breakdown.test.ts`
- Part 4: another person, a revoked tool, a switched-off tool, two writers at once -> verified by: the SQL test and `supabase/tests/local/re02-races.sh`. A secret in a unit's name and in a detail is removed by the server, so its test is with the tool that records (RE-03)
