# RP-00: every place that asks for a post's parent

Item 3 of `rp-00-before.md`. A thread's later posts are children of the first (`parent_id`), so anything that takes `parent_id IS NOT NULL` to mean "a reply" would count them. This is every hit, and who changes it.

## In the database

Read from the functions, policies, indexes and constraints themselves, on a local database with every migration that has been applied live replayed in order (`supabase/migrations/SKIPPED.md` says which haven't). 36 migration files name `parent_id`; each hit is either in the current text of one of the objects below, or in a text a later file replaced.

### Posts

| Object | Newest text | What it asks | Who changes it |
|---|---|---|---|
| `sync_reply_count` | `20261108160000_ux09_site_hide_topics.sql:169` | A reply counts | RP-02: `thread_position IS NULL` |
| `rc_notify_post_reply` | `20261218120000_cm09_follow.sql:181` | A reply tells the people above it | RP-02: a later post tells nobody |
| `rc_notify_post_mention` | `20261218120000_cm09_follow.sql:226` | The words: "in a reply" or "in a post" | RP-02: a later post is a post |
| `rc_notify_post_like` | `20261107160000_ux04_notifications.sql:152` | "liked your topic" or "liked your reply" | RP-02: a later post is a post |
| `rc_notify_post_started` | `20261107160000_ux04_notifications.sql:176` | A root that carries someone's work tells them | RP-02: a repost says so in its own words. A later post is not a root, and carries only its writer's work |
| `rc_notify_post_answered`, `rc_notify_post_pinned` | `20261218120000_cm09_follow.sql:328`, `20261107160000_ux04_notifications.sql:209` | Roots, and a reply that is pinned | none: a repost has no kind to answer, and only its own author could pin one of its posts, which tells nobody |
| `post_follow_on_post` | `20261218120000_cm09_follow.sql:99` | A root is followed as started, a reply as replied | RP-02: a later post follows nothing new |
| `post_follows_root_only` | `20261218120000_cm09_follow.sql:64` | Only a root is followed | none: a thread is followed by its first post |
| `get_build_feed` | live text, see `rp-00-before.md` | Roots, reply groups, and the count of new replies | RP-02 |
| `get_profile_feed` | `20261109120000_ux10_profile_feed.sql:303` | Topics and Replies | RP-02 |
| `get_profile_side` | `20261109120000_ux10_profile_feed.sql:416` | The counts of posts and replies | RP-02 |
| `profile_pins_guard` | `20261109120000_ux10_profile_feed.sql:193` | A pin is a topic or a reply | RP-02: a later post is neither |
| `set_post_answered` | `20261216120000_cm05_answer_note.sql:127` | The replies that helped are replies in this post | none: only a repost has later posts, and a repost has no kind, so nothing offers to mark it answered |
| `delete_account_rows` | `20261111120000_ux15_settings_blocking.sql:562` | Their roots go; their replies to others are emptied | RP-02 |
| `piece_relations` (a view) | `20270102120000_cn00_relations_reads_watches.sql` | A build in a reply is an answer | RP-02: a build in a later post isn't. Missed when this list was made, found while writing RP-02 |
| `create_post` | `20261210120000_cm03_kind_title.sql:114` | Writes the parent | none: reposts have `create_repost` |
| `post_from_proposal`, `finish_post_proposal`, `proposal_target_open` | `20270102120000_mc14_post_proposals.sql` | A connected tool's proposed reply, and whether its target is open | none: a proposal is never a repost |
| `check_post_attachment` | `20261217120000_cm06_reply_steps.sql:33` | A reply attaches only its writer's work | RP-02 rewrites it |
| `posts_set_root`, `posts_guard_update` | `20261107130000_ux04_posts.sql:219`, `20261108160000_ux09_site_hide_topics.sql:98` | Fill the root; the place never changes | RP-02: `posts_guard_update` also holds the new columns still |
| `site_hidden_posts_of` | `20261108160000_ux09_site_hide_topics.sql:211` | The parent, passed on to say "topic" or "reply" | none in SQL. RP-06 for the words |
| `still_open_topic_count` | `20261220120000_cm11_still_open.sql:80` | Roots with a kind | none |
| `move_post` | `20261219120000_cm10_spaces.sql:383` | Roots of a space | none: a repost is in no space |

Policies: "Authors write their own posts" (a reply needs `viewer_can_reply_in`) and "UX-15 no reply across a block" hold for a later post as they are, because its parent is the writer's own. `post_spaces`' "Authors put their root post in a space" lets a root in; RP-02 keeps a repost out of every space.

Indexes: `idx_posts_parent`, `idx_posts_roots_created` and `idx_posts_open_requests_root` stay. `idx_posts_replies_created` gets a partner in RP-02 that leaves later posts out, because the feed's reply legs read it by its condition.

Constraints: `openbuild_posts_root_only_check`, `openbuild_posts_answer_note_ok` and `posts_reward_roots_only` already refuse a kind, a title, an answer or a reward on a child, so on a later post too.

`cn_read_post_notifications`, `post_follow_on_mention`, `viewer_can_reply_in` and the rest that read posts by `root_id` never ask for a parent. A thread's later posts have the first post's `root_id`, which is what they need.

### Comments

`cn_comment_thread`, `delete_build_comment`, `rc_notify_comment`, `validate_build_comment`, the comments half of the view `piece_relations` and the indexes and key on `build_comments` read a comment's parent. Nothing to change.

### Steps

`cn_keep_removed_step`, `create_composed_draft`, `published_build`, `published_piece`, `published_setup`, `served_node_ids`, `refresh_build_custom_names` and its trigger, and the indexes and key on `build_nodes` read what a step sits inside. Nothing to change for "a reply".

### Not live

`20261207120100_cs14_drop_data.sql` and `20261208120000_cs14b_readers.sql` name it too. Both are in `SKIPPED.md` and are not to be applied.

## In `src/` and `supabase/functions/`

703 lines in 158 files name `openbuild_posts`, `parent_id` or `parentId` (tests and generated types left out).

### A post's parent, read to mean "a reply" or "not a reply"

| File and lines | What it means there | Who changes it |
|---|---|---|
| `src/lib/build/drafts.ts` 105, 127 | Line 127: the post a draft was made for. The other is a step's | none |
| `src/lib/build/topicReads.ts` 72, 73, 96, 99 | A subject's posts, by the build they are about or carry, grouped under their roots | RP-04 (a repost of a build would be listed under its subject; it leaves reposts out). The other hits are steps |
| `src/lib/feed/answers.ts` 58, 61 | Builds posted in answer to a post | none: reads replies that carry a build, and a build in a later post is the writer's own work, not an answer. RP-06 adds the check with the rest |
| `src/lib/library/savedItems.ts` 142, 279 | Line 279 keeps a saved post's heading. The rest are steps | none |
| `src/lib/messaging/topics.ts` 40, 53, 54, 60 | A post sent in a message: roots only | none: a repost with words is a root and can be sent |
| `src/lib/moderation/reports.ts` 29, 138, 201, 223, 226, 260 | Says 'topic' or 'reply' for a reported post | RP-06 |
| `src/lib/moderation/siteHidden.ts` 3, 49, 58, 59, 70, 71, 73, 81, 106, 108 | Says 'topic' or 'reply' for a hidden post | RP-06 |
| `src/lib/openbuilds/buildReply.ts` 51, 53, 54, 63, 72, 82, 89, 93 | A build posted as a reply to a post; which replies carry a build | none: a later post is never made by Build a reply |
| `src/lib/openbuilds/cardWork.ts` 38, 68, 134, 190, 193 | Line 193: the reply strip under a card (who replied, how many carry a build) | RP-06 |
| `src/lib/openbuilds/connections.ts` 24, 31, 54, 73, 75, 158, 164, 187, 193, 207, 217, 225, 261, 270, 303, 307 | Posts and replies that carry a build's work; Discussions about this build; replies that brought a rebuild | RP-04 (Discussions list reposts), RP-06 (a later post isn't a reply) |
| `src/lib/openbuilds/follows.ts` 144, 175, 176, 180, 197, 226, 228, 238 | Replies under followed posts (`listYourThreads`, Continue reading); roots waiting for a first reply | RP-06 |
| `src/lib/openbuilds/liveReplies.ts` 5, 23, 24, 25 | A reply arriving while the page is open | RP-06 |
| `src/lib/openbuilds/postKind.ts` 17, 26, 27 | A kind line and Requests for help are for roots | none: a repost has no kind |
| `src/lib/openbuilds/posts.ts` 98, 114, 115, 118, 135, 149, 152, 153, 184, 212, 247, 267, 295, 318, 326, 404, 407 | Lists read roots only; `getPost` reads two levels under a post; `getNewReplyCounts` counts every child | RP-04 (lists leave reposts out), RP-06 (`getPost`, `getNewReplyCounts`) |
| `src/lib/openbuilds/related.ts` 90 | Roots only, for Related posts | RP-04 (leave reposts out) |
| `src/lib/openbuilds/spaceWork.ts` 26, 34 | Roots of a space, then every post under them | none: a repost is in no space |
| `src/lib/openbuilds/types.ts` 115, 145, 149, 171, 192, 202 | The row and its mapping | RP-02 (new columns on the types), RP-04, RP-06 (read them) |
| `src/lib/profile/getProfileFeed.ts` 108, 111 | The post a reply answers, read for its heading | RP-03 (Reposts filter), RP-06 |
| `src/lib/search/phoneSearch.ts` 3, 59, 60, 61 | Roots that match a search | none here. Search is out of the series; RP-04 checks that a repost reads well in it |
| `src/pages/site/openbuilds/PostPage.tsx` 324, 449, 546, 617, 618 | What the page's root offers (answered, message, report words) | RP-06 |
| `src/pages/site/openbuilds/sharedWork.ts` 122, 198, 243 | Shared work: says whether a piece came with the post or a reply | RP-06 |
| `src/pages/site/openbuilds/yourThreads.ts` 45 | New replies on Home and OpenBuilds, from `follows.ts` | RP-06, with `follows.ts` |
| `supabase/functions/export-my-data/export.ts` 31, 39 | The account export's posts and comments, with their parents | RP-02 (exports the new columns and tables) |
| `supabase/functions/mcp/index.ts` 1378, 3821, 4406, 5071, 5077, 5078, 5080, 5082, 5083, 5085, 5086, 5090, 5091, 5093, 5094, 5095, 5097 | 5071 to 5097: one post or comment with the one above it, told to a connected tool. The rest are steps | none: a later post is read as what it is, with the first post above it |

### A post's parent, only written or passed on

Nothing to change: each is the post a new reply answers.

| File and lines | What it is |
|---|---|
| `src/lib/openbuilds/pieceState.ts` 4, 100, 145, 169 | A comment shape filled from a post (null) |
| `src/lib/openbuilds/proposals.ts` 234, 235, 303, 373 | What a proposal answers |
| `src/pages/site/home/HomePage.tsx` 539 | The same, as a prop |
| `src/pages/site/home/homeTopics.ts` 54, 83 | The post a reply from Home answers |
| `src/pages/site/openbuilds/ReplyBox.tsx` 81, 154, 244, 314, 333, 352, 357, 381 | The post a reply answers, as a prop |
| `src/pages/site/openbuilds/sendPost.ts` 163 | A post being sent is a root (null) |
| `src/pages/site/openbuilds/sendReply.ts` 66, 71, 98, 114, 123, 126, 131 | The post a reply answers, and the thread redrawn with it |

### Names the table, never the parent

- `src/lib/feed/getBuildFeed.ts` 84
- `src/lib/feed/groupEvents.ts` 5
- `src/lib/notifications/resolveTarget.ts` 238, 241
- `src/lib/openbuilds/attachable.ts` 79
- `src/lib/openbuilds/feedTopics.ts` 33
- `src/lib/openbuilds/spaceRoles.ts` 294
- `src/lib/profile/whereItWent.ts` 63

### A comment's parent (`build_comments`, or the retired pages' comments)

Nothing to change: comments can't be reposted and aren't posts.

- `src/components/comments/ThreadedComment.tsx` 79, 85, 86, 98, 127, 214, 218, 231, 250, 375, 702, 713
- `src/components/comments/types.ts` 30
- `src/components/content-detail/PrimitiveCommentDrawer.tsx` 100, 336, 875, 876
- `src/components/social/Comments.tsx` 294, 337, 428, 956
- `src/hooks/useBuildComments.ts` 111
- `src/lib/build/rebuildReply.ts` 74, 76, 81, 97
- `src/lib/messaging/types.ts` 19
- `src/lib/notifications/threads.ts` 19, 25, 42, 50
- `src/lib/social/comments.ts` 4, 43, 109, 150, 158, 159, 269, 281, 301
- `src/lib/social/types.ts` 71, 116, 197, 212, 228, 240
- `src/lib/watch/stepThreads.ts` 3, 23, 56, 77, 89, 97
- `src/pages/ContentDetail.tsx` 592, 598
- `src/pages/dev/ConnectedComments.tsx` 48, 100

### Something else called a parent

- `src/lib/remix/hooks.ts` 5, 24, 28, 30, 34: The retired remix lineage
- `supabase/functions/_shared/intake/readers/codex.ts` 252, 254, 256, 281: A harness session's parent
- `supabase/functions/_shared/intake/readers/copilot-cli.ts` 5: A harness event's parent
- `supabase/functions/mcp/monitor.ts` 260, 264, 265: A trace header

### A step's parent (`build_nodes`)

Nothing to change: the 465 lines in these 103 files are about what a tile sits inside.

`src/components/build/savedPiece.ts`, `src/components/build/stepViewer/testing.tsx`, `src/components/compose/ComposeFrame.tsx`, `src/components/compose/NodeTree.tsx`, `src/components/compose/SchemaForm.tsx`, `src/components/compose/useNodeDrag.ts`, `src/components/post/AttachedStep.tsx`, `src/components/post/postCardModel.ts`, `src/dev/fixtures/buildSteps.tsx`, `src/dev/fixtures/ca21.ts`, `src/dev/fixtures/ca22.ts`, `src/dev/fixtures/ca27.ts`, `src/dev/fixtures/connected.ts`, `src/dev/fixtures/deployment/node.ts`, `src/dev/fixtures/grouped.ts`, `src/dev/fixtures/lineUpFixture.ts`, `src/dev/fixtures/parts.ts`, `src/dev/fixtures/postLinks.ts`, `src/dev/fixtures/profile.tsx`, `src/dev/fixtures/rebuildDraft.ts`, `src/dev/fixtures/references.ts`, `src/dev/fixtures/shapes.ts`, `src/dev/fixtures/wd.ts`, `src/lib/blog/validateReferences.ts`, `src/lib/build/__audit__/fakeSupabase.ts`, `src/lib/build/addSession.ts`, `src/lib/build/agentFields.ts`, `src/lib/build/agentVersions.ts`, `src/lib/build/architectureMap.ts`, `src/lib/build/buildFileImport.ts`, `src/lib/build/buildSnapshot.ts`, `src/lib/build/buildsMaps.ts`, `src/lib/build/clash.ts`, `src/lib/build/codeInside.ts`, `src/lib/build/codePlaces.ts`, `src/lib/build/codeRole.ts`, `src/lib/build/codeVersions.ts`, `src/lib/build/composeCover.ts`, `src/lib/build/composeDetails.ts`, `src/lib/build/composePrompts.ts`, `src/lib/build/convert.ts`, `src/lib/build/deployment.ts`, `src/lib/build/deploymentCost.ts`, `src/lib/build/dropChoices.ts`, `src/lib/build/duplicate.ts`, `src/lib/build/effectiveSettings.ts`, `src/lib/build/fork.ts`, `src/lib/build/forkRules.ts`, `src/lib/build/fromLibrary.ts`, `src/lib/build/graph.ts`, `src/lib/build/importGroups.ts`, `src/lib/build/importRun.ts`, `src/lib/build/insideOrder.ts`, `src/lib/build/layers.ts`, `src/lib/build/lightRows.ts`, `src/lib/build/lineage.ts`, `src/lib/build/mapMoments.ts`, `src/lib/build/moveMemory.ts`, `src/lib/build/nodes.ts`, `src/lib/build/placement.ts`, `src/lib/build/proposalGroups.ts`, `src/lib/build/readerSteps.ts`, `src/lib/build/rebuild.ts`, `src/lib/build/removedLog.ts`, `src/lib/build/sessionLayout.ts`, `src/lib/build/setup.ts`, `src/lib/build/setupPrompt.ts`, `src/lib/build/stepGroups.ts`, `src/lib/build/stepModels.ts`, `src/lib/build/stepUse.ts`, `src/lib/build/teamFields.ts`, `src/lib/build/trustBoundary.ts`, `src/lib/classify/actions.ts`, `src/lib/classify/derive.ts`, `src/lib/library/sourceVersions.ts`, `src/lib/openbuilds/attachLabels.ts`, `src/lib/openbuilds/replyDraft.ts`, `src/pages/dev/ClassificationDemo.tsx`, `src/pages/dev/ConnectedDemo.tsx`, `src/pages/dev/ConnectedPost.tsx`, `src/pages/dev/ModalsDemo.tsx`, `src/pages/dev/MovingDemo.tsx`, `src/pages/site/compose/AddSubagentDialog.tsx`, `src/pages/site/compose/BuildList.tsx`, `src/pages/site/compose/ComposePage.tsx`, `src/pages/site/compose/SandboxPage.tsx`, `src/pages/site/compose/SetupPromptWindow.tsx`, `src/pages/site/compose/ca20Fixture.ts`, `src/pages/site/compose/composeModel.ts`, `src/pages/site/compose/detailsView.ts`, `src/pages/site/compose/sourcesModel.ts`, `src/pages/site/compose/useBuildActions.tsx`, `src/pages/site/compose/useBuildSorting.ts`, `src/pages/site/compose/useComposePrompts.ts`, `src/pages/site/openbuilds/postModel.fixtures.ts`, `src/pages/site/openbuilds/postModel.ts`, `src/pages/site/rebuild/LineagePage.tsx`, `src/pages/site/rebuild/rebuildModel.ts`, `supabase/functions/_shared/format/draft.ts`, `supabase/functions/generate-build-layers/describe.ts`, `supabase/functions/generate-build-layers/hash.ts`, `supabase/functions/generate-build-layers/index.ts`, `supabase/functions/generate-build-layers/types.ts`.
