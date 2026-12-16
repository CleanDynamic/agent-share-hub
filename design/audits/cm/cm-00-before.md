# CM-00 before: foundation

Branch `claude/nice-edison-jfehui` (the session's branch stands in for `cm-00-foundation`). Written against main at `f85ccbf`.

## Assumptions

### The tables (columns as the migrations declare them; code that reads them)

| Table | Columns | Read or written by |
| --- | --- | --- |
| `openbuild_posts` | id, author_id, parent_id, root_id, body, about_build_id, about_node_id, reward_gbp, still_open, tags, closes_at, pinned_by, pinned_at, hidden_by, hidden_reason, created_at, updated_at (`20261107130000`); `like_count` (`ux04_likes_reactions`), `reply_count` (`ux04_reply_count`); `answered_at` (CS-10, not applied) | `src/lib/openbuilds/posts.ts` (`POST_COLUMNS` in `types.ts`: no `reward_gbp`, no `closes_at`), `postPage.ts`, `pieceState.ts` (`answered_at`), `feedTopics.ts` (feed row), `stillOpen.ts`, `src/lib/moderation/*`, `src/lib/messaging/topics.ts`, `src/lib/content-detail/recordPostView.ts` |
| `post_attachments` | post_id, position, kind, build_id, node_id, part_key, session_key, media_path, media_kind, snapshot; `used_at`, `used_by` (CS-10, not applied) | `attach.ts`, `attachable.ts`, `cardWork.ts`, `pieceState.ts`, `posts.ts` |
| `post_spaces` | post_id, space_id | `posts.ts`, `spacesFeed.ts`, `postPage.ts` |
| `post_likes` | post_id, user_id, created_at | `posts.ts` (like and unlike), `postPage.ts` (`liked`); trigger keeps `openbuild_posts.like_count` |
| `post_reactions` | post_id, user_id, kind (`dislike` or `rating`), value (1 to 5), created_at | `posts.ts` (`setReaction`, `clearReaction`), `postPage.ts` (`foldReactions`) |
| `post_mentions` | post_id, user_id | `posts.ts` (written by `create_post`), trigger `rc_notify_post_mention` |
| `post_lineage` | parent_post_id, root_post_id and others (gamification and remix, 20260612120000 and 20260629172454) | Not an OpenBuilds table: the remix library (`src/lib/remix/`) reads it. OpenBuilds posts do not use it. |
| `post_view_log` | the content-detail view log (20260503112534) | `src/lib/content-detail/recordPostView.ts`. Not an OpenBuilds table either. |
| `spaces` | id, slug, name, description, rules, creator_id, who_can_post, post_order, default_view, rewards_allowed, reactions, created_at (`20261107120000`) | `types.ts` (`SPACE_COLUMNS`: no `rewards_allowed`), `spaces.ts`, `spacesFeed.ts`, `postPage.ts`, `SpaceWindow.tsx`, `spaceModel.ts` |
| `space_members` | space_id, user_id, role (`member` or `moderator`), invited, created_at | `spaces.ts` (join, leave, moderators), `spacesFeed.ts` (member counts) |

### The functions

- `create_post(p jsonb)`: writes the post, its spaces, attachments and mentions. Names `reward_gbp` and `closes_at` (rewritten without them in CS-14, not applied).
- `set_post_answered(_post_id, _answered)`: CS-10, not applied. Only the post's author, roots only.
- `use_post_suggestion(_post_id, _position)`: CS-10, not applied. The builder of the build a suggested step is in.
- `check_post_attachment()`: CS-10's trigger. A reply may suggest an edit of a step in a published build.
- `viewer_can_post_in(_space)`: `anyone`, or a member of the space.
- `post_spaces_allow_rewards(_post)`: used by the posts insert policy and `posts_guard_update`. Dropped by CM-01's migration.
- The feed function is `get_build_feed`. Its topic row carries `post_reward_gbp` (null since CS-14).
- Notification kinds `rc_notify` writes for posts (`20261107160000`): `post_thread` (a reply in your post), `post_mention`, `post_like`. Nothing writes `answered`.

### Whether the migrations are applied

Never queried. The code tells by itself: `pieceState.ts` treats Postgres `42703` or PostgREST `PGRST204` or `PGRST200` on `answered_at` or `used_at` as "not applied" and returns `NO_PIECE_STATE`, so Answered and Used in stay off. `src/lib/classify/storage.ts` does the same with `isMissingColumn`.

- CS-07 `20261203120000_cs07_comment_work.sql`: **difference from the CM README.** It adds work to `build_comments` (work_kind, snapshot, media, used_at, used_by), the comments on a build. It does not touch `post_attachments`.
- CS-08 `20261203130000_cs08_use_suggestion.sql`: `use_build_suggestion(_comment_id)` for a build comment. Again `build_comments`.
- CS-10 `20261205120000_cs10_post_pieces.sql`: the post side (`answered_at`, `post_attachments.used_at` and `used_by`, `check_post_attachment`, `set_post_answered`, `use_post_suggestion`). This is what CM-03 onward reads.
- CS-14 `20261207120100_cs14_drop_data.sql` is also written, not applied, and drops `reward_gbp`, `closes_at` and `rewards_allowed`. **It names `public.openbuild_spaces`, but the table is `public.spaces`**; as written its third drop would fail and roll the file back. Reported in CM-01.

### The library (`src/lib/openbuilds/`)

- `stillOpen.ts` and `stillOpenMarks.ts`: `stillOpenMarksOf` finds marks on a build (a session's `sessions_meta[key].open`, a part's `workstreams[i].open`, a gap step); `stillOpen.ts` posts one post per unposted mark when a build is published. Called from `ComposePage.tsx`, `SandboxPage.tsx` and `stillOpenTopics.ts`.
- `replyDraft.ts`: `makeReplyDraft` writes a step made in a reply into Drafts. Called by `sendReply.ts` and `ReplyBox.tsx`.
- `attach.ts`: attachment inputs, validation and rows for `create_post`.
- `pieceState.ts`: Answered and Used in, with the missing-column guard.
- `posts.ts`: list, create, like, reactions, hide, pin, report; `order: "most_replied"` sorts by `reply_count`.
- `spaces.ts` and `spacesFeed.ts`: spaces CRUD, member counts, `listBusySpaces`.

### The screens (`src/pages/site/openbuilds/`)

`OpenBuildsFeedView` (Your spaces and Everyone, All and Still open, busy spaces), `NewPostWindow` (one box, first line is the heading), `PostView`, `PostReplies`, `ReplyBox`, `StepTileEditor`, `PostWall` (the Wall), `LineUpSteps`, `PostStepMenu`, `PostPieceActions`, `ReactionRow` (Dislike and Rate, used by `PostPage.tsx`), `SpaceView`, `SpaceWindow` (settings: order, view, reactions), `PhoneReplyBar`.

### Redaction

`supabase/functions/_shared/redact/index.ts` exposes one function, `redactSecrets(text): { text, findings: { kind, count }[] }`. It has no I/O and no imports, and is used by the MCP connector's import. **A client twin exists:** `src/lib/secrets/scan.ts` (CS-07, CS-12), which reports kinds only. Neither is called by `posts.ts` or `sendPost.ts` today. CM-02's job.

## Plan

- Part 1: the words go into CONNECTIVITY.md (sections 3 and 7) -> verified by: reading the file; no screen changes.
- Part 2: `e2e/community/support/world.ts` copied from the reference -> verified by: typecheck.
- Part 3: `e2e/community/frames.spec.ts` and the overlay scripts, skipped unless `CM_FRAMES=1` -> verified by: `npm test` and typecheck unchanged, the spec is listed as skipped.

## Differences from the prompt

- CS-07 and CS-08 are about build comments, not post attachments (above).
- CS-14's drop names `openbuild_spaces`.
- `post_lineage` and `post_view_log` belong to the remix and content-detail code, not OpenBuilds.
