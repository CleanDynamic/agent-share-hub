# CM-09 before: Your threads, waiting for a first reply, and notifications

Written against `claude/gifted-sagan-3u378d` after CM-08 (`f2db5ba`), main `556aa1f`.

## Assumptions

### What is stored today

- **`post_view_log`** (`20260503112534`): `post_id` references the old `content_items`, not `openbuild_posts`; it stores a viewer, a
  time, a referrer, a user agent and a bot flag, and only the item's maker or an admin can read it (`recordPostView.ts` writes it).
  It cannot say where a reader stopped in an OpenBuilds post: `last_read_at` is a new column of `post_follows`.
- **`post_mentions`** (`20261107130000_ux04_posts.sql`): `(post_id, user_id)`, written with the post by its author; readable when its
  post is. `trg_rc_notify_post_mention` tells the person mentioned.
- **Notifications about posts** (`20261107160000_ux04_notifications.sql`, all through `rc_notify`, last redefined in
  `20261206120000_cs11_notifications.sql` with an optional `meta`):
  - `post_reply` to the parent's author, and `post_thread` to the root's author when that is someone else (`rc_notify_post_reply`);
  - `post_mention` to the person mentioned, unless they already heard of the reply as its parent's or root's author;
  - `post_like` to the post's author (`rc_notify_post_like`);
  - `post_started` to the maker of the work a root post attaches; `post_pinned` to a pinned post's author;
  - `reply_helped` (CM-05) to a reply's author when the starter says it helped.
  Answered, a suggestion in a reply and a used suggestion in a reply tell nobody today. `notification_pref_key` was last redefined
  in `20261216120000_cm05_answer_note.sql`.
- **Activity** (`src/pages/site/activity/`): a row has a "why" line (`whyLineOf`: "Your post" for `post_reply` and `post_thread`),
  read from the kind alone.
- **The landing page** (`OpenBuildsFeedView.tsx`): `HomeColumns` with `right={null}` ("the right panel is empty until CM-09").
- **Home's open-work panel** (`HomeView.tsx`, `RequestsSection` in `Room`): "Still open", the requests in the reader's spaces.
- **The post page** reads the thread once (`getPost`); the query client refetches on focus, so a reply that arrived can appear
  under the reader. Nothing listens for new replies.

## Plan

- Part 1: `supabase/migrations/20261218120000_cm09_follow.sql` (written, not applied): `post_follows` (one row per person per root
  post: `level`, `suggestions`, `reason`, `last_read_at`, `created_at`), own-rows RLS, rows written on posting, replying and
  mentioning, backfilled for starters and repliers; the routing table of Part 3 in the triggers; `openbuild_posts` in the realtime
  publication for Part 4. `src/lib/openbuilds/follows.ts` reads it defensively: a missing table means off, and nothing is drawn ->
  verified by: `follows.test.ts`, `cm09Migration.test.ts`.
- Part 2: `yourThreads.ts` (pure): the reader's threads by the latest event they would hear about, with the unseen count and the first
  unseen reply; Waiting for a first reply (the three answerable kinds in the reader's spaces with no reply but the starter's, oldest
  first). `YourThreads.tsx` draws both panels in the landing page's right column with Notifications as a text link; Home's open-work
  panel becomes Your threads once follows are live -> verified by: `yourThreads.test.ts`, `YourThreads.test.tsx`.
- Part 3: the post page's side panel gains "Notifications": All replies, Replies to me and mentions, Muted as radio rows and
  Suggestions for my work as a checkbox under them; opening the post sets `last_read_at`; Activity says why ("You started this",
  "You replied") -> verified by: `notifyModel.test.ts` (who hears what, the defaults, deduplication, muted hears nothing),
  `PostView` test, `activityModel` test.
- Part 4: the post no longer refetches under the reader; a reply that arrives shows "New replies" above the box, and clicking it shows
  them -> verified by: `PostPage` test.
- Checks: unit tests, lint, typecheck; a walk `e2e/community/threads.spec.ts` of the right column and the control beside
  `01-proposed-landing.jpg` and `03-proposed-post.jpg`.
