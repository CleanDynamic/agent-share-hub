# RP-02: storage

Branch `rp-02-storage`. Pull request title: **RP-02 reposts, threads and attached work: migrations and data layer**.

Reference README, "Stored shapes" and "The feed's rules". This prompt writes every migration in the series. **Apply none of them.**

## Part 1: plain reposts

`<ts>_rp02_reposts.sql`: the `reposts` table as the reference README gives it.

- A check per kind for the columns it needs. `target_key` is generated from them.
- Row security: anyone reads a repost that stands, where they can read its target and neither person has blocked the other. A private profile's reposts follow the profile's own rule (`profile_reader_view`). Only the signed-in person writes their own.
- `toggle_repost(...)`: reposts or takes back, in one call. Refuses a draft, a hidden post, a deleted post, and work whose builder has blocked the caller. Reposting within a day of undoing keeps `first_at`; after a day it starts again. Reposting your own work is allowed.
- Indexes for a person's reposts by time, and for a thing's.

## Part 2: posts

`<ts>_rp02_posts.sql`: the new columns on `openbuild_posts`, with these rules:

- `is_repost` only on a root, only with no title, no kind and no space.
- `thread_position` 2 to 10, only on a child of a root by the same author, unique within the root while not deleted.
- "Words or an attachment" lets a deleted post be empty.
- **Everything RP-00 listed that means "a reply" adds `thread_position IS NULL`:** the reply count, both notification triggers, the follow trigger, the reply legs of `get_build_feed`, the profile's Replies.

`create_repost(p jsonb)` writes the whole thread in one transaction: the first post, its attachments, then each later post and its attachments. It takes a `client_id`; the same one again returns the first post's id and writes nothing. `add_to_thread(...)` adds one post, by the author only, up to 10.

`delete_own_post(id)`, the first way anyone can delete a post:

- A later post of a thread, with no replies from others: the row goes. With replies: its words and attachments go, `deleted_at` is set, the replies stay.
- The first post: the same for every post of the thread the author wrote. Other people's replies are never deleted.
- Only the author. An ordinary post or reply is refused here, so nothing outside this series changes.

## Part 3: what a post carries

`<ts>_rp02_attachments.sql`: the new columns and the kind `post` on `post_attachments`, with their checks. Then `check_post_attachment`, from its newest version:

- On a repost, `allow_as_post_source` is not asked (Decision 10). On every other post it is, as today.
- `role 'own'` must be the author's own work, on a repost, a later post and a reply alike.
- **For `role 'original'` and kind `step`, the database writes `snapshot` from the live step and ignores what was sent.** The copy follows the rules of `forkRules.methodOf`: the method, never the evidence. If those rules can't be kept in SQL without a second copy of them that would drift, stop, write what you found, and use an edge function that shares the module. Don't accept the browser's copy.
- A draft's piece needs a copy, as today.

**Deleting work no longer deletes the attachment.** Today the foreign keys cascade. Before a step or a build goes:

- Posted work: the row stays with `removed` set and its copy cleared.
- A draft's copy: the row and its copy stay, and the ids are cleared. The copy was shared on purpose.

Do this for every post, not only reposts, and make sure the trigger that checks attachments lets these updates through. `removed` is also set to `builder` by `remove_my_work(post_id, position)`, which only the work's owner can call.

## Part 4: pieces in build comments

`<ts>_rp02_comment_work.sql`: `build_comment_work`, with row security that follows the comment, the writer's own work only, a copy for a draft's piece, and the same treatment when the work is deleted. A comment with a piece may have no words. The one-piece columns from CS-07 stay for quotes, suggestions and outputs.

## Part 5: the feed

`<ts>_rp02_feed.sql`: `get_build_feed` gains the kind `repost`, in Following only, by the reference README's rules 1 to 7: one row per thing, its newest standing repost by people the reader follows or the reader, up to three of their names and the count, and the original's facts. Give the return type its new columns at the end; the function has to be dropped and made again, so say so in the header. `get_profile_feed` gains the filter `reposts`, and `all` includes them.

A page is still one ordered page by time. The same thing must not come back on the next page because an older repost of it is there: keep the newest repost only, whichever page asks.

## Part 6: the code

`src/lib/reposts/`: `live.ts`, `types.ts`, `toggleRepost`, `createRepost`, `addToThread`, `deleteOwnPost`, `removeMyWork`, `repostState` (is it on, and the count, for a list of things in one read), and `readRepostCards` (the earlier words and the original for a page of posts, in one read). Then:

- `createRepost` runs `checkBeforeSending` once over the whole thread, every post's words and every draft copy, before anything is written.
- `attachmentPayload` gains the kind `post` and the roles.
- The fixture from RP-00 answers all of it.
- The account export (`export-my-data`) and `delete_account_rows` cover `reposts` and `build_comment_work`.

Regenerate nothing by hand in `integrations/supabase/types.ts` beyond what the repo's convention allows.

## Checks

- Every migration runs twice without error, and against a database that already has part of it.
- Each file's header has its `EXPLAIN` lines, as CN-00's does.
- SQL tests, run locally where the repo can: a blocked person, a private profile, a draft's step refused as an original, a changed copy sent from the browser ignored, the same `client_id` twice, five reposters on one build, undo and repost within a day, a deleted step, a deleted draft whose copy stays.
- With the migrations absent, every reader answers "not live" and nothing on screen changes.

## For Miles

List the files to apply, in order, and what appears on the site when they are.
