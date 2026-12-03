# CS-11 · Notifications

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** After CS-10 has merged. Read `CONNECTIVITY.md` section 9. Look at the Activity column and the table in `07-home-activity-library.png`. Pull main. Branch `cs-11-notifications`. Open one pull request titled `CS-11 notifications`. **This prompt writes a migration and does not apply it.**

## Part 0: plan

The README's audit file and plan. Read `rc_notify` and every migration that changes it or the `notifications` checks (`20261031120000_sv20_notifications.sql` finds its check in the catalogue; follow that pattern), `src/lib/notifications/`, and `src/pages/site/activity/`.

## Part 1: the migration (written, not applied)

`supabase/migrations/<timestamp>_cs11_notifications.sql`:

- New kinds beside `comment`, `reply` and `rebuilt`: `suggestion` (a suggestion on your build), `suggestion_used` (your suggestion was used), `piece_used` (a piece of your build was added to someone's draft and posted), `post_reply` (a reply to your OpenBuilds post), using the same mechanism the existing kinds use (a kind column or `target_type` check; follow the code).
- Triggers or calls that create them, from CS-07's and CS-08's columns, `source_ref` on posted nodes, and post replies.
- A `build_mutes (user_id, build_id)` table with RLS for the owner only, and `rc_notify` skipping muted builds.
- Moderation first: a comment with `is_hidden` true never notifies; a report that hides a comment later deletes its unread notification.
- Repeated events on one build within a day group into one row (a `group_key` and a count, or the nearest the table allows).

Pull request starts with "Migration to apply". Until it is applied, Activity shows the kinds it has.

## Part 2: Activity

Each row: who, what, the piece's name, the why-line ("Your build", "You commented on this build", "You saved this build") and Mute on the build's row menu. Every row links to the piece's address (CS-06). Savers hear only that a saved build was edited, as Library's "edited" event does today, never its comments.

Words, from `CONNECTIVITY.md` section 9: "commented on your build", "replied to your comment", "suggested an edit to Step 4 of <build>", "used your suggestion in <build>", "rebuilt your build" with its note, "used Step 4 of your build in <build>", "replied to your post".

A step number in these words is worked out when the row is shown, from the stored `node_id` and the build as it is now (`resolveTarget.ts`), never stored as text: the SW series renumbers steps when it groups them (SW-02). A test: a notification about a step still names the right number after the steps before it are renumbered.

## Part 3: check

Tests for each kind's words and why-line, grouping, Mute. `npm test`, `npm run lint`, `npx tsc --noEmit`.
