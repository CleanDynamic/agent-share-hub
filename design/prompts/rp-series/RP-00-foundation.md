# RP-00: foundation

Branch `rp-00-foundation`. Pull request title: **RP-00 reposts audit, words, sample community and walk**.

## Part 0: plan

Write `design/audits/rp/rp-00-before.md`. For each, file and line, and what it does today:

1. **Rebuild's icon and button.** Every place `rebuild` is drawn from `glyphs.ts` or `mobileIcons.ts`, and every place it is an action: `EngagementRow`, `FeedPost`, `GalleryCard`, `RebuildPost`, `PieceMenu`, `StepReach`, `ForkControl`, both step viewers, both picture viewers.
2. **Posts.** `create_post`, `check_post_attachment` (its newest version is in `20261205120000_cs10_post_pieces.sql`), `posts_set_root`, `posts_guard_update`, `sync_reply_count`, the reply notification triggers, the follow trigger, and the check that a post has words or an attachment.
3. **Everything that means "a reply" by `parent_id IS NOT NULL`**, in SQL and in `src/`. RP-02 and RP-06 change each one.
4. **The feed.** `get_build_feed` (`20261208120000_cs14b_readers.sql`), `getBuildFeed.ts`, `followingFeed.ts`, `cardReasons.ts`, `HomeView.tsx`, `PhoneHome.tsx`, `get_profile_feed`, `ProfileFeed.tsx`.
5. **Attach work.** `AttachWorkMenu.tsx`, `attachable.ts`, `attach.ts`, `sendReply.ts`, `checkBeforeSending` and the `check-post` function.
6. **Build comments' work columns** (`20261203120000_cs07_comment_work.sql`): one piece a comment, from that build only.
7. **Deleting.** No signed-in person can delete a post today. Confirm it.
8. **The step viewer:** its item list, its frame, where its layers sit (`LAYER`), and what keeps the feed's place when it closes.
9. **The old reblog code:** list what is still reachable from `App.tsx`. Leave it.

List every difference from the reference README, and the prompt that handles it.

## Part 1: words

Add the reference README's Words to CONNECTIVITY.md section 3, "Repost" to its actions, and its Out list to "Words that are out". Add **Repost** to section 4's piece menu, after Copy link, for posted pieces only.

## Part 2: the sample community

A fixture, `src/dev/fixtures/reposts/`, from the reference README's Sample data: the people, the build, a request for help, a rebuild, Kit's two drafts and one posted build, and the reposts and threads the pictures show. It answers the same data layer RP-02 writes, so later prompts render it with no database.

## Part 3: dev states and the walk

- Dev page states for every picture, at 390 and 1440, both themes. Each later prompt fills its own.
- `e2e/reposts/walk.spec.ts`, with an empty step per later prompt and a contact sheet beside `design/reference/reposts/pictures/`.

No change a reader sees.

## Checks

`npm test`, lint, types. The audit's list in item 3 is complete: `grep` for `parent_id` in `supabase/migrations/` and `parentId` in `src/`, and account for every hit.
