# Migrations deliberately not applied

Recorded 18 December 2026. None of these is marked as applied in the migration history, and none should be applied as written.

## Stale: written before CM-01, CM-03, CM-10 and CM-11

- `20261207120100_cs14_drop_data.sql`
- `20261208120000_cs14b_readers.sql`
- `20261208120100_cs14b_drop.sql`

Why:

- `cs14_drop_data` replaces `create_post` in full, which would remove the `kind` and `title` writes (CM-03) and the CM-01 and CM-11 changes. It also names `public.openbuild_spaces`; the table is `public.spaces`, so its last statement fails and the whole file rolls back.
- `cs14b_readers` replaces `get_build_feed`, `get_profile_side` and `has_open_ask` in full from their 8 December text, which would undo CM-03's title in the feed, CM-11's `still_open` patch and CM-11's runner standing.

Whether to drop the XP, badge, streak, challenge, reproduction and bounty data is decided separately, with fresh migrations written against the current function definitions.

## Refused by the project's permissions

- `20261222120000_cm11_drop_retired.sql`: tried on 18 December 2026 and refused before running, because the project does not allow changes that remove columns or tables. Optional; the app works without it.

## Replaced by a version that can be applied

- `20261127120000_security_findings.sql`: refused on 18 December 2026 before running, because it holds its own `BEGIN` and `COMMIT` and the migration tool manages the transaction. It also names six tables that don't exist on the live database. Apply `20261225120000_security_findings_live.sql` instead: the same text without `BEGIN`/`COMMIT`, without the policies on the six missing tables, and without section 5 (XP, retired by CS-14).
