# CM-03 before: kinds and titles

Written against `claude/awesome-newton-w2v2bp` after CM-02.

## Assumptions

### `NewPostWindow.tsx` (in `src/pages/site/openbuilds/`)

- "Post to": a menu of checkboxes over `listPostableSpaces`, several spaces allowed; a post opened from a space is prefilled once (`picked` ref).
- One box (`new-post-box`, 6 rows). Its first line is the heading: nothing in the window says so.
- Under it: `AttachPicker` (Attach work), "Add image or file" (`addFile`: `fileKindFor`, 25 MB, the text-file key scan, `uploadEntryMedia`), pictures with Remove, each attached piece through `AttachmentView` with Remove, "Click a step to mark it still open" on a build, the rows added from "+ Add" (Still open, Tags), then "+ Add".
- Cancel and Post; Post closes the window and `sendPost` writes ahead of the answer; a refusal reopens it with the draft. On a phone it is a `PhoneBottomSheet`; otherwise `PublishFrame` at 560.
- Frame: `PublishFrame` (`compose/PublishChecklist`), not the WD shell (`ModalShell` and `WindowHeader`, which have an eyebrow, a title, a place line and previous/next/close squares, a body and `WindowFooter`).

### `sendPost.ts` and `createPost`

- `NewPostDraft`: `body`, `spaceIds`, `attachments`, `added`, `stillOpen`, `openNodeId`, `tags`, `checkNotes`. `hasContent` is words or one attachment.
- `createPost` (`posts.ts`) takes `body`, `spaceIds`, `attachments`, `aboutBuildId`, `aboutNodeId`, `stillOpen`, `tags`, `mentionIds`, `fileNames`, and calls `create_post` through `write()` (CM-02's check first).
- `create_post` (latest text `20261209120000_cm01_drop_rewards.sql`) inserts `body`, `about_*`, `still_open`, `tags`. It has no `kind` or `title`.

### How the feed and the post page read the heading from `body`

- `splitBody(body)` (`postCardModel.ts`): the first non-empty line is the heading, the rest is the text. Called by `toCardData`, `PostPage` (share label, crumb), `openBuildsSeo`, `postModel.replyDraftTitle`, `BuildPage` (discussed posts), `profileEntries`, `homeModel`, `messaging/topics.ts`.
- Two readers get the body from the feed function (`get_build_feed`: `left(pr.body, 1000) AS post_body`) and not from the table: `getBuildFeed.ts` (Home, profile). Moving the heading out of `body` would blank their headings, so the migration patches that one line to put the title back in front for them (exact text, counted, stops with a message if the live text is not what it expects, as CM-01 does).
- The window's old body rule is "first line is the heading"; `PostCard` draws `card.heading` as the h1 on the page and a link in a feed.

### `tags` on posts, and what fills them

- `openbuild_posts.tags text[]`, checked by `posts_tags_ok`. Filled only by the window's "Tags" row (free text split on spaces and commas, lower-cased, at most 10, `tagsOf` in `sendPost.ts`). Cards show them as `#tag`.
- CL-03 (the register, `src/lib/classify/register`) is **not** in the code: `src/lib/classify/` has the older `taxonomy.ts`. So tags stay free text, as the prompt says.

### Other facts the prompt depends on

- `posts_need_body_or_attachment` (constraint trigger, after insert or update of body) refuses an empty body with no attachment. Removing a title-only post's one line from `body` would trip it, so the migration redefines it to accept a title.
- `posts_guard_update` returns early when there is no signed-in user, so a backfill run as the migration role is not refused.
- `answered_at` (CS-10) is read defensively in `pieceState.ts`. Related posts show "Answered" only when it is live.
- `still_open` stays (CM-04 replaces it). New posts of the three answerable kinds set it, so the existing Still open filter and pill keep working until then.
- "Explain terms" has no column and the prompt names none to add (the series rule is never to invent one). It is written as one plain line of the post, "Please explain any technical terms.", which is also what people replying are meant to see.

## Plan

- Part 1: `20261210120000_cm03_kind_title.sql` (written, never applied): `kind` with a check, `title` with a length check, the need-words trigger accepting a title, backfill (title from the first line and that line removed; kind from `still_open`), `create_post` writing both, the feed function patched. Code: `kinds.ts` (kinds, words, `headingOf`, `splitPost`), `Post.kind` and `Post.title`, every post read asks for the columns and remembers when they are missing (`postColumns.ts`), `createPost` writes them when live and otherwise joins the title and body as before -> verified by: `cm03Migration.test.ts`, `kinds.test.ts`, `posts.test.ts` (a missing column is remembered, a write before the migration keeps the title in the body).
- Part 2: `NewPostWindow` as a WD window: `ModalShell`, header eyebrow "OpenBuilds", title "Start a post", place "Posting in <space>"; What would you like to do?; Your post (title and the kind's questions); Work · n; Where; About this work; Related posts; the reminder; footer note and Post. Single home space. No "+ Add", no Still open row -> verified by: `NewPostWindow.test.tsx`, `startPost.test.ts` (body from answers, Ask for feedback needs work, Discuss has no Answered), `relatedPosts.test.ts`.
- Part 3: cards and the post page show the kind above the title (13/500 `--text2`), the page's eyebrow reads "<kind> · <space>" -> verified by: `PostCard.test.tsx`, `PostView.test.tsx`.
- Playwright: Start a post at 1440 and 390 beside `02-proposed-start-a-post.jpg`.
- Checks: unit tests, lint, typecheck.
