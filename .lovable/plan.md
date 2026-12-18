# Apply the outstanding database migrations

## Step 0 results (read-only, nothing changed)

Migrations table (`supabase_migrations.schema_migrations`, version >= 20261207000000): **no rows**. This project records applied migrations in its own history instead (77 entries, the newest is FX-02), so that table cannot show what is applied.

What the database actually has:

| Check | Now |
| --- | --- |
| cm05_applied | false |
| cm09_applied | false |
| cm06_applied | true |
| fx02_applied | true |
| cm11_runner_applied | true |
| cm11_still_open_applied | true |
| create_post_writes_title | true |
| cs14_xp_triggers_still_there | true |

This matches what you expected, with two additions: FX-02 and both CM-11 files (still_open, runner standing) are already applied.

## What will be skipped as already done

- Step 1 (`create_post` fix): it already writes title and kind.
- Step 2 (FX-02): applied; the database accepts the "private" reason.
- Step 5 (CM-06): applied. Its check will still be run and reported (expected 0; there are 0 attachments today).
- Step 7 (both CM-11 files): applied.

## What will be applied, in this order

Each file is applied unchanged, in its own transaction. I stop at the first error, paste it word for word, and wait.

1. Step 3: `20261207120000_cs14_stop_writing.sql`
2. Step 4: `20261216120000_cm05_answer_note.sql`
3. Step 6: `20261218120000_cm09_follow.sql`, then report the `post_follows` row count (expected 0: there are no posts yet)
4. Step 8: `20261222120000_cm11_drop_retired.sql`

After each one I compare the saved copy with the source file to confirm they are identical, and check the database for what the file adds or removes.

## Things you should know before approving

- **Step 3 matches your description.** It removes 10 triggers and 16 named functions, no table, column or row. I checked the live database: the only functions that call the removed ones are themselves on the removal list, and the app code calls none of them (only two test files mention the names). One trigger in the file, `trg_rc_badge_*`, is already gone, which the file allows for.
- **Step 4 and Step 6 name none of the retired columns**, so applying them after CM-11 does not undo it. CM-09 also removes the "someone liked your post" notification trigger, as its own notes say.
- **Step 8 will probably be refused.** The last two times a file removed a column, this project's setting "Execute backward incompatible database migrations" was "Never allow" and the change was blocked before running. I will try once. If it is refused or asks for your approval, I skip it as you said and tell you. Your earlier instruction to keep this file unapplied is replaced by this request.
- **The three stale CS-14 files stay unapplied.** There is no "skipped" state in the migration history, and marking them applied is what you ruled out. I will record the decision in a short note file, `supabase/migrations/SKIPPED.md`, naming the three files and your reasons. Nothing reads that file. Say so if you would rather have no file.
- **Reports cannot be filed by an anonymous visitor.** Only signed-in people may file one, by design. As an anonymous visitor I can confirm the report choice is offered and leads to sign-in; I can confirm separately that the database accepts the "private" reason. Filing a real one needs a signed-in account.

## Tables you asked about (all still exist)

| Table | Rows |
| --- | --- |
| xp_events | 109 |
| user_badges | 0 |
| streak_days | 0 |
| daily_challenges | 0 |
| challenge_history | 0 |
| site_challenges | 1 |
| solver_leaderboard_cache | 0 |
| build_reproductions | 0 |
| bounties | 3 |
| user_progress | 10 |

None of these is touched by this plan. I will re-count them at the end.

## Final checks (Step 9)

1. Re-run the Step 0 queries and show before and after side by side.
2. Regenerate the database types file.
3. As an anonymous visitor: call `get_build_feed(now(), 5, false)`, then open Home, a post page and a profile page with spaces in the preview and confirm they load without errors. There are 0 posts today, so "a post page with replies" can only be checked as an empty or not-found page unless you want a test post created.
4. No other code changes. If the preview check reports an error caused by the new types, I stop and tell you rather than fix it silently.

## Technical details

- Files are applied through the migration tool by path, so the SQL is byte-for-byte the repo's.
- CM-05 replaces `set_post_answered(uuid, boolean)` and adds a four-argument form, adds `openbuild_posts.answer_note`, the `post_answer_history` table with row-level security, and rewrites `notification_pref_key`.
- CM-09 adds `post_follows` with four own-row policies, three follow triggers, rewrites the reply and mention notifiers, adds suggestion, suggestion-used and answered notifiers, and rewrites `notification_pref_key` from CM-05's text.
- Step 8's own guard refuses unless no function in `public` names `still_open`, `pr.reward_gbp`, `rewards_allowed` or `post_reactions`; it uses no CASCADE. `post_reactions` has 0 rows.
