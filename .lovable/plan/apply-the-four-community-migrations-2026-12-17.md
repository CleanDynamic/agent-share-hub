# Apply the four community migrations

## Confirmed choices
- Wait for the user to merge the PR containing the fixed CM-01 file. Re-read the file once that merge reaches this project; do not use or repair the old copy.
- Use suntzu as the runner of all four starting spaces. The live profile query confirms id `a1d32f43-b788-4505-9251-17d94037cfb0` belongs to suntzu.
- Keep the scope to these migrations and their generated types. No UI changes or unrelated cleanup.

## Application order
1. `supabase/migrations/20261209120000_cm01_drop_rewards.sql`
2. `supabase/migrations/20261219120000_cm10_spaces.sql`
3. `supabase/migrations/20261220120000_cm11_still_open.sql`
4. `supabase/migrations/20261221120000_cm11_runner_standing.sql`

Apply each separately, exactly as supplied, except for the explicitly requested `_runner_id` substitution in CM-10. Stop at the first failure and paste the error verbatim. Earlier successful migrations remain applied; do not attempt the later files or rewrite a failing file.

## Before applying
- Confirm the merged CM-01 preserves CM-03's title and kind writes in `create_post`.
- Recheck the live prerequisites, function text patches, dependent policies, and rows affected by the requested drops.
- Review the merged CM-10 for PostgreSQL validity. The currently read copy contains subqueries inside the `spaces_purpose_examples_check` and `space_proposals_two_examples` CHECK constraints, which PostgreSQL does not permit. If the merged copy retains them, report this blocker rather than silently changing the SQL.
- Set only CM-10's `_runner_id` to the confirmed suntzu profile id.
- Use the migration tool for all schema changes. Honor any approval or backward-compatibility refusal; do not bypass it.

## Verification after each successful migration
- CM-01: confirm the requested reward fields and reactions objects are retired as the file specifies, and that title/kind writes and function permissions remain correct.
- CM-10: confirm new columns, tables, indexes, grants, access policies, runner constraints and triggers; verify all four seeded spaces are run by suntzu. Run the two header EXPLAIN checks with real values when available, preserving errors or plans verbatim. Do not claim a particular query plan on empty tables.
- CM-11 still-open: confirm the column is removed, no public function still references it as a column, and the open-request count uses kind plus unanswered status.
- CM-11 runner standing: confirm `get_profile_side` returns runner standing and orders runners first.
- Check generated types are refreshed by the migration tool; regenerate explicitly only if its refresh fails. Read the resulting build check and report anything not exercised through the app.

## Completion
In build mode, maintain the task list, commit only this request's changes, and report each migration's applied or blocked status. Nothing is applied in plan mode. Execution waits for plan approval and the fixed PR files reaching this project.
