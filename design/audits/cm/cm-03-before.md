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

## After (report)

### Done

- **Migration, written and not applied:** `supabase/migrations/20261210120000_cm03_kind_title.sql`. `kind` (four values or null) and `title` (at most 140) on `openbuild_posts`, a check that a reply has neither, `posts_need_body_or_attachment` counting a title as words, `posts_guard_update` refusing a change to title or kind by anyone but the author (a separate check put before the existing one, so it applies with or without CM-01), `create_post` writing both, `get_build_feed` patched so `post_body` is the title, a new line and the body (exact text, counted, stops with a message if the live text differs), and a backfill: the first line of a root post's body becomes its title and is taken out of the body, and the kind is Ask for help where `still_open` was true and Discuss where it was not. Read as text by `src/test/security/cm03Migration.test.ts`.
- **Works with the migration off.** `src/lib/openbuilds/postColumns.ts` asks every post read for `kind, title`; a missing column (42703 or PGRST204, by code) is remembered, the read is asked again without them, and nothing fails. Before they are known to be there, `createPost` keeps the title as the body's first line, exactly as before, and sends no field the database might not know. After a read has found them, it sends `title` and `kind` and the body is the rest. Every reader of a heading (`toCardData`, the post page, SEO, the reply draft's name, the build page, Home, the profile, shared topics in messages) goes through `headingOf` or `splitPost`, which read the column or the first line.
- **Start a post** (`NewPostWindow.tsx`), in the WD recipe (`ModalShell`, `ModalForm`, a sheet on a phone): eyebrow "OpenBuilds", title "Start a post", place "Posting in <space>". What would you like to do? (four rows, nothing chosen unless the window was opened with a draft that says so); Your post (a required title up to 140 characters, then the kind's questions, optional ones marked, "It's fine if you don't know where to start." under What have you tried?); Work · n (Attach work, Add a file, wells, the draft-scope line for a step from a draft); Where (one home space, from the space it was opened in); About this work (Tools and Model from the attached work marked "From attached work", else "Not recorded"; Explain terms; Tags); Related posts; the CM-02 reminder; footer "Checked for keys before anyone sees it" and Post.
- **Rules:** Ask for feedback cannot be posted without work; Discuss is never still open, so it never offers Answered, and the other three set `still_open` so the Still open filter keeps working until CM-04; Post waits (a disabled button, the footer naming what is missing) until the kind has a title and its first answer. A draft of words only (a failed run, a build's Start a post) opens with its first line as the title and the rest as the first answer, and as Ask for help when it marked a step still open.
- **Related posts** (`related.ts`, pure matching plus one read): up to three earlier root posts, never hidden ones, that share an exact error line, two title words, or a tool and a title word. Each says what it matched on; "My question is different" closes the list.
- **Cards and the post page:** a root post with a kind shows it above the title at 13/500 `--text2`; on the post's own page the line reads "<kind> · <space>" over the title as the page's h1.
- **Tests:** `kinds.test.ts`, `related.test.ts`, `cm03Migration.test.ts`, `NewPostWindow.test.tsx` (rewritten), CM-03 cases in `posts.test.ts` and `PostCard.test.tsx`; `ux08.p2.test.tsx` updated for the window. Playwright: `e2e/community/start-a-post.spec.ts` at 1440 and 390; `checked.spec.ts`, `tier3/openbuilds-spaces.spec.ts` and the a11y behaviour test updated for the new window.

### Differences from the prompt

- **Branch:** work is on `claude/awesome-newton-w2v2bp`, as the session said, not `cm-03-kinds-and-titles`.
- **"Add a step" is not offered** in Work: it belongs to CM-06, which is not in the code. Attach work and Add a file are.
- **Tags stay free text.** CL-03's register is not in the code, so there is nothing to pick from.
- **Explain terms** has no column and the series says never to invent one, so it is one plain line at the end of the post, "Please explain any technical terms.", which people replying read where they read the rest.
- **Related posts do not show Answered.** CM-04 (`answered_at`) has not run, so there is no state to show; each row says kind, age and what it matched.
- **A tool alone does not make a post related** (it needs one shared title word as well), and one title word alone does not either. A tool is in half the posts on the site; that would show noise. Say if you want it looser.
- **Empty send:** the old window answered an empty Post with "Write something or attach work." Post now waits, as other WD windows do, and the footer names what is missing. The a11y "sent empty" check was replaced by one that says Post waits.
- **The kind of an old post** is Discuss when it was not still open and Ask for help when it was, as the migration says; before the migration is applied no post has a kind, so no kind line is drawn.
- **Home's feed rows** (`get_build_feed`) do not carry the kind, only the title in `post_body`; the kind line appears on the card once the second read brings the post whole.

### Questions

- Apply the migration when you want it. It works before or after CM-01: it adds its guard check ahead of the existing one and leaves the text CM-01 patches untouched. One catch: CM-01's file replaces `create_post` with a version that has no kind or title, so if CM-01 is applied after this file, step 4 of this file must be run again. Apply CM-01 first and there is nothing to remember. (A first version expected CM-01's text and stopped on a database where CM-01 was not applied; fixed.)
- Should a post be able to change its kind after it is sent? Nothing edits `kind` or `title` yet (`editPost` still edits the body); the guard already keeps anyone but the author from changing them.
- The backfill updates every root post's body, which moves `updated_at` where a trigger keeps that column. Is that a problem for "edited" marks?

### Dead code seen

- `PublishFrame` (`compose/PublishChecklist.tsx`) is no longer used by the post window; it may still be used by other windows, not checked. `EMPTY_SEND` and the `+ Add` rows (Still open, Tags) are gone with the old window; `NewPostDraft.added` is still kept for a failed run's draft and can go when `failedRunDraft` is moved to a kind.
- `PostingWindows.tsx` and the build page's opener still hand the window a draft with `added`/`stillOpen`/`openNodeId`; they work, but are the old shape.

### Migrations written

- `supabase/migrations/20261210120000_cm03_kind_title.sql`. Not applied.

### Checks run

- `npx tsc -p tsconfig.app.json --noEmit`: clean.
- `npx eslint --quiet` on every file this prompt changed or added: 0 errors. (The wider folders hold older errors in `src/lib/messaging/*` that this prompt does not touch.)
- `npx vitest run`: 14,363 pass, 22 fail. The 22 are the same 22 that fail on the tree before CM-02 (gallery, sitemap, wordsOut, CompletenessPanel, Inspector, RebuildSection, sessionNumbers, readRpcs, typeSize, windowShell, ux10Migration, ux15Export, readerSessions, TileOptions, wholeTile); none is in a file this prompt touches except `typeSize`, where my window's old allowed line is removed and the remaining findings are in `BuildSteps`, `PhoneBuild` and `needIcon`. The look rules (`lookRules.test.ts`) and copy rules (`copyRules.test.ts`) pass: two allow-list lines were added for the shared radio group and checkbox, and the stale "No spaces to post in" line was removed.
- Playwright (desktop project, a Vite on 127.0.0.1:5173): `community/start-a-post.spec.ts`, `community/checked.spec.ts`, `community/nothing-ranks.spec.ts` and `tier3/openbuilds-spaces.spec.ts`, 14 pass at 1440 and 390. The a11y behaviour check for the window was updated and not run (it needs the a11y project).

### Pictures

- `test-results/community/cm03-start-a-post-empty-1440.png`, `-filled-1440.png`, and the same at 390, from `e2e/community/start-a-post.spec.ts`, to read beside `design/reference/community/02-proposed-start-a-post.jpg`.
