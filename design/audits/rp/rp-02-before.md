# RP-02 plan

Written against the branch after RP-01. Five migrations, one edge function and the data layer. **None of it is applied**, and nothing on the site changes: no page reads any of it until RP-03, and `repostsLive()` stays false until the last file is in.

## Assumptions

1. **The first file stands alone, the last one switches it on.** The app asks `get_repost_state`, which `_rp02_feed` makes, so a half-applied series still reads "not live".
2. **A step's copy is made by an edge function.** `forkRules.methodOf` is some fifteen rules over a dozen kinds of tile. In SQL it would be a second copy that drifts, and the prompt says to use a function that shares the module instead. The rules moved to `supabase/functions/_shared/steps/method.ts`; `forkRules.ts` re-exports them. `copy-step` leaves the copy in the database with a stamp of what the step held. The database takes it only while the stamp still matches.
3. **The browser never names the original.** `create_repost` is told what was pressed and works out the earlier post and the original itself.
4. **A later post of a thread, reposted with words, is its own original.** The thread's original stays with its first post.
5. **"Replies from others" includes replies to replies.** A later post with only its writer's own replies under it goes whole, and those with it.
6. **A deleted post keeps its place only when someone else's words are under it.** Its attachments go too, so words further back than it are no longer reached from a post above it. The original always is: each post carries its own.
7. **When the newest repost comes within a day of the original**, the original's own card carries the line for good. The reference says "less than a day old", which would make a second card appear the next day. Measured against the repost's time, nothing moves later.
8. **One thing, one card, includes the original.** Once a repost has moved a build or a post up, Following doesn't also list it at its old place. Undoing the repost puts it back.
9. **A session that is no longer in its build is worked out when read**, not stored: a session's key can leave `making` for a moment while its builder edits.
10. **A plain repost tells nobody.** The reference README leaves Activity out of the series. A repost with words tells the work's builder, as a post with their work does today, in its own words: "reposted your step".
11. **`builds.is_hidden`** (a moderator's) refuses a repost as a draft does.
12. **A thread holds 20 pieces of the writer's own work in all.** One check for keys reads the whole thread, and `check-post` takes 20 pieces in a call. The database still allows 20 on each post.
13. **The person sees the database's own words only for a plain refusal** (`P0001`), as posts do today. "Not yours" and "signed out" are `42501` and get the site's words.
14. **A builder's own later removal stays put.** `removed = 'builder'` is not overwritten when the work is deleted afterwards.

## Decided on the pull request

1. **Hiding a step.** A site admin's hide reaches that step in every repost with words, stops plain reposts of it showing, and stops it being reposted. Only a site admin undoes it, and undoing brings the reposts back. A space moderator's hide reaches nothing in a repost. The build isn't touched by either. Someone who is both a site admin and a moderator hides as a site admin.
2. **"Used in" doesn't count reposts.** A step someone attaches as their own work still counts.
3. **A deleted post with replies from others keeps its place in the ten.** Readers see "Post removed" there, so ten places are ten rows. With no replies from others it goes, and frees its place.
4. **The step count stored with a reposted session comes from the browser.** It only decides whether "5 steps now" shows; the number shown is the live count. RP-09 uses one function for both, and shows no line when no count was stored.

## Plan

| Part | What changes | Verified by |
|---|---|---|
| 1 | `20270115120000_rp02_reposts.sql` | `supabase/tests/rp02-reposts.sql` |
| 2 | `20270115120100_rp02_posts.sql` | `supabase/tests/rp02-posts.sql` |
| 3 | `20270115120200_rp02_attachments.sql`, `copy-step`, `_shared/steps/` | `supabase/tests/rp02-attachments.sql`, `supabase/tests/rp02-hiding.sql`, `src/test/copyStep.test.ts` |
| 4 | `20270115120300_rp02_comment_work.sql` | `supabase/tests/rp02-comment-work.sql` |
| 5 | `20270115120400_rp02_feed.sql` | `supabase/tests/rp02-feed.sql`; the same rows as today's function when there are no reposts |
| 6 | `src/lib/reposts/`, `attachmentPayload`, the fixture, the export | `src/lib/reposts/*.test.ts` |

Every file is run twice, and over a database holding half of each, on a local copy with the applied migrations replayed.
