# CN-00 before: links, events, read points and the fit check

The session's branch is `claude/wonderful-albattani-ybvfbr` (the prompt's name would be `cn-00-foundation`), from `main` at `7fb30df`.

## Part 0: LC-08 has merged

`38281b2 LC-08 language sweep` is on `origin/main`, with LC-00 to LC-07 before it. CN-00 goes ahead.

## Where every link is stored and read

There are seven stores. Each one is read on its own, by its own reader. Nothing reads all of them together.

| Link | Table and columns | Written by | Read by | Kind in `piece_relations` |
| --- | --- | --- | --- | --- |
| Rebuild credit | `builds.parent_build_id` (ON DELETE SET NULL), `builds.root_build_id`, the frozen `builds.source_title_at_fork` and `builds.source_handle_at_fork`, the count `builds.rebuild_count` | `forkBuild` and the rebuild route (`src/lib/build/rebuild.ts`) | `RebuildCredit.tsx` (the sentence from `rebuildCreditLine`), `listRebuilds` and the draft lookup in `rebuild.ts`, `listRebuildsMadeInReply` in `src/lib/openbuilds/connections.ts`, `listActivityFor` (`src/lib/feed/activity.ts`, kind `rebuild`) | `rebuilt_from`: the rebuild to its source |
| `source_ref` on copied nodes | `build_nodes.source_ref` (jsonb): `node_id`, `build_id`, `saved_item_id` for a tile from a saved or another build's piece (SV-17, SV-18, `fromLibrary.ts`); `import_session_id` for a session's tiles; the bounty's `source`. Indexed on `source_ref->>'node_id'` | `src/lib/build/fromLibrary.ts`, `duplicate.ts`, `intake.ts`, `rebuild.ts` (carried through a fork) | `creditOf` (`src/lib/build/credit.ts`), `matchNodes` (`rebuild.ts`, carried identity), `listUsedIn` (`src/lib/build/connections.ts`), `saved_items_used_in()` | `used_in`: the source step to the copy |
| Used suggestion credit | `build_nodes.payload->'credit'` with `kind = 'suggested'` and `comment_id`; `build_comments.used_at`, `used_by` | `use_build_suggestion()` (CS-08) and the composer's Use this | `creditOf`, the step window's credit line | `used_in`: the suggestion's comment to the step that took it |
| Post attachments | `post_attachments (post_id, position, kind, build_id, node_id, part_key, session_key, snapshot)`; kinds `build`, `part`, `session`, `step`, `media`, `suggestion` (CS-10), `reply_step` (CM-06); a reply's suggestion is also a `step` row with `snapshot->>'suggestion' = 'true'` | `create_post` through `src/lib/openbuilds/attach.ts` | `listTopicsAbout`, `listHelpRequests`, `listRebuildsMadeInReply` (`connections.ts`), the post card's attachments (`ATTACHMENTS_EMBED`) | on a root post: `discussed_in`; a `build` on a reply: `answers` (the build answers the reply's topic); a suggestion: `suggested_in` |
| Comment quotes and suggestions | `build_comments.work_kind` in `quote`, `suggestion`, `output`, with `node_id`, `session_key`, `part_key`, `snapshot`; `is_hidden`, `deleted_at` | `src/lib/build/comments` writers (CS-07) | the comments section and the step's count row (`commentItems.ts`, the build page) | `quoted_in`, `suggested_in`: the piece to `#comment-<id>` |
| "Discussed in" | `openbuild_posts.about_build_id`, `about_node_id` (posts about a build or a step), plus root posts that attach the build (`post_attachments`) | the New post window | `listTopicsAbout` and `listPostsAbout` (`connections.ts`), drawn by `DiscussedPosts.tsx` (build page) and `DiscussedSection.tsx` (UX-07, the head's `2 replies`) | `discussed_in`: the build or step to the post |
| `rc_notify` kinds | `notifications (recipient_id, actor_id, notification_type, target_type, target_id, build_id, metadata, group_key, group_count)`. Kinds: `rebuilt`, `published`, `comment`, `reply`, `suggestion`, `suggestion_used`, `piece_used`, `follow`, `post_reply`, `post_thread`, `post_mention`, `post_suggestion`, `post_suggestion_used`, `post_answered`, `post_started`, `reply_helped` (`like` and `post_like` no longer fire) | `public.rc_notify` and its triggers (RC-P19, CS-11, UX-04, CM-05, CM-09) | `getNotifications.ts`, `resolveTarget.ts`, `ActivityPage.tsx`; Mute through `build_mutes (user_id, build_id)` and `src/lib/notifications/mutes.ts` | not a link: CN-00 adds `group_id` beside `group_key` |
| Read state | DMs: `dm_messages.read_at`, `dm_thread_members.last_read_at`, `dm_threads.unread_count_a/b`, read by `ThreadView.tsx` and `useUnreadMessages.ts`. Posts: `post_follows.last_read_at` (CM-09), written by `markPostRead`, read by `listYourThreads` (`src/lib/openbuilds/follows.ts`). Nothing for build comments or a step's thread | | | not a link: CN-00 adds `thread_reads` |

People are mentioned in `post_mentions (post_id, user_id)`. A person has no piece address, so `mentioned_in` reads links to pieces written in a post's or a comment's text (a `/b2/<slug>` address), which is what H19's "Mentioned in" shows on the target.

## Assumptions

- **"The event rows" are not one table.** `build_events` is the making record (prompt, milestone, breakage, deploy, note), not a feed. Home and Activity draw the rows each act writes: `builds` (published), `openbuild_posts` (a post or a reply), `build_comments` and `notifications`. `group_id` goes on those four.
- **`notifications.group_key` already exists (CS-11)** and merges repeats of one kind on one build within a day. `group_id` is different: it joins different acts written together. Both stay.
- **A post thread already has a read point and levels** (`post_follows.last_read_at`, `level` in `all`, `direct`, `muted`). That is extended, not rebuilt: a post thread's read point stays there, and `thread_reads` holds every other thread (a build's comments, a step's, a session's, a part's). `watches` holds build and piece addresses. Posts keep `post_follows`.
- **Addresses** come from `src/lib/build/addresses.ts` (`/b2/<slug>#node-|#session-|#part-|#comment-`). A post is `/openbuilds/topics/<root>`, a reply `/openbuilds/topics/<root>#reply-<id>` (`topicHref`, `replyHref` in `postCardModel.ts`). SQL cannot run `encodeURIComponent`, so the view writes keys raw and `relationsOf` compares addresses after reading them back through `parseAddress` and `pieceHash`.
- **Filtering a view on a computed address uses no index.** The view also returns `from_build_id` and `to_build_id`. The hook filters on those, and each branch of the `UNION ALL` uses its table's index. `relationsOf` then picks the address.
- **The existing per-build Mute stays the one `rc_notify` reads** (`build_mutes`). The migration copies it into `watches` as `muted` at `/b2/<slug>` and keeps the two in step with a trigger, so the client's `muteBuild` and `unmuteBuild` are unchanged.
- **No views of the reference are dev pages for OpenBuilds today.** The scratch page is replaced by `vision-openbuilds`.

## Plan

- Part 0: this file -> verified by: reading it against the migrations named above.
- Part 1: `design/audits/cn/fit.cjs` and the `vision-openbuilds` dev page (`OpenBuildsFeedView` and `SpaceView` with sample data) -> verified by: running it on the reference's views, and `KitPages` rendering the page.
- Part 2: the `piece_relations` view, written and not applied; `src/lib/relations/` with `relationsOf` and `useRelations` -> verified by: `relations.test.ts` (every edge from both ends for the connected fixture).
- Part 3: `group_id` on the four tables in the same file; `groupEvents()` -> verified by: a build and its reply make one group.
- Part 4: `thread_reads`, `watches`, the watch on commenting, Mute mapped -> verified by: `unseenCount` and `shouldNotify` at each level.
- Part 5: `fit.cjs --before` on every view, saved to `design/audits/cn/baseline/` -> verified by: `baseline/fit.json` and the pictures, `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`.

## F0 for this prompt

CN-00 adds nothing to a page. Every Fit row is "nothing drawn" (F5): the pages match the baseline exactly, because the baseline is taken from them.
