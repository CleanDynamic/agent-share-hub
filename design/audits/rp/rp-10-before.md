# RP-10 plan and what it found

Written against `aed0dcb9` (RP-06 to RP-08 on `main`) and RP-09 on this branch.

## Plan

| Part | What changes | Verified by |
|---|---|---|
| 1 Words | The last loose strings into `REPOST_COPY` | `src/lib/reposts/words.test.ts` |
| 2 Cleanup | What the series left with no reader, and the dev states with no picture | types, the row tests, `rp-01.spec.ts`, `rp-03.spec.ts` |
| 3 The account | `export-my-data` names each repost, thread and piece on a comment | `src/test/exportMyData.test.ts`, `supabase/tests/rp10-account.sql` |
| 4 The walk | Every picture at 390 and 1440 beside the site, and five journeys at both sizes | `e2e/reposts/walk.spec.ts`, sheets in `design/audits/rp/rp-10/` |
| 5 Speed | The builds behind reposted steps and sessions are read together | `e2e/reposts/rp-10.spec.ts`, `src/lib/build/readTogether.test.ts` |
| 6 The contract | The reference README and CONNECTIVITY.md | read against the code |

## Words

None of the Out words was on screen. Three strings were outside a `*_COPY` object: "Open rebuild", and a profile's "Reposts" and "No reposts yet." `words.test.ts` reads `REPOST_COPY`, `SESSION_VIEWER_COPY` and the series' folders, and fails on any Out word or em dash. The old reblog files are as they were.

## What was removed

- `src/pages/dev/RepostsRows.tsx`, and the `rows`, `icons` and `over` states of the dev page: none has a picture. RP-01's and RP-03's walks use the site itself instead.
- `src/lib/reposts/index.ts`, which only a test imported, `RepostPostColumns`, and three exports nothing outside their files used.
- The `drawn` flag on each picture: every one is drawn.

## One of each

| Part | Drawn by | Used by |
|---|---|---|
| Step tile | `src/components/build/PieceView.tsx` | Reposts: `Original.tsx`, `OwnWork.tsx`, `CopyReader.tsx`. Posts: `AttachedStep.tsx`. The session reader: `SessionScroll.tsx`. Elsewhere: `StepReach`, `LibraryView`, `UseThisPanel`, `AddFromLibrary`, `AddressGone`, `EmbedPiece`, `IntakeProposal` |
| Attach menu | `AttachWorkContent` in `src/pages/site/openbuilds/AttachWorkMenu.tsx` | `RepostWindow.tsx`, `ReplyBox.tsx`, `PhoneReplyBar.tsx`, `CommentOwnWorkBox.tsx` |
| Thread connector | `ThreadLine` and `ThreadFrame` in `src/components/post/ThreadFrame.tsx`, measured by `xConnector` | `PostThread.tsx` (builds, rebuilds and groups of posts), `WordsCard.tsx`, `ThreadBox.tsx` |
| Session reader | `src/components/build/sessionViewer/SessionScroll.tsx` | `SessionViewer.tsx`, for a build's session, and `CopyReader.tsx`, for a copy of one |

## Taking `repostsLive()` out

RP-02's migrations were applied on 25 December 2026, so the check has done its work. It is still in, because it is also what draws the site on a database without them. Once the live site has been seen working, one pull request can take out:

1. `src/lib/reposts/live.ts`, except the type `RepostAction`: `repostsLive`, `repostsKnown`, `learnReposts`, `useRepostsLive`, `useLiveRepost`.
2. Its callers. These draw either way today and keep the new side: `EngagementRow.tsx`, `FeedPost.tsx`, `RebuildPost.tsx`, `PhoneHome.tsx`, `buildMoreItems.ts` (its `live` argument), `useSessionActions.ts`, `useStepActions.ts`, `useRemoveMyWork.ts`, `useOwnWorkInBox.ts`.
3. The reads that learn the answer or ask twice: `getBuildFeed.ts`, `postColumns.ts` (`asksThreads`, `threadsLive`), `leaveOut.ts`, `profile.ts`, `reads.ts`, `writes.ts`, `src/lib/social/comments.ts`.
4. **Rebuild's old place in the row:** `withRebuild` on `EngagementRow`, its `rebuildAction`, and the prop in `FeedPost.tsx` and `RebuildPost.tsx`. It is only drawn while the check says no, which is why it stays until then.
5. The tests of the old side: `live.test.tsx`, the "not live" cases of `rp01.rows.test.tsx`, `EngagementRow.test.tsx` ("withRebuild"), `ux03.p8.test.tsx`, and `rp-01.spec.ts`'s feed without the tables.

## The account

The export already held every row. It now says what each is: plain reposts under the thing reposted, later posts of a thread, and pieces of work on comments. **The edge function has to be deployed again.**

Deleting an account needed no change, and `supabase/tests/rp10-account.sql` now proves it on RP-02's own SQL: plain reposts go; topics go and replies in other people's topics stay as a sentence, as today; other people's words stand, over "Build removed" where the build went; and their earlier words read "Post removed".

## Speed

Requests Home makes, in the sample community, with everything drawn:

| Feed | When it opens, 1440 | 390 | Read to the end, 1440 | 390 |
|---|---|---|---|---|
| 20 builds, before the series | 24 | 23 | 29 | 30 |
| 20 builds, now | 25 | 24 | 30 | 31 |
| 20 reposts of 20 builds' steps and sessions, before Part 5 | 128 | | | |
| The same, now | 26 | 25 | 29 | 30 |
| 15 builds and 5 ordinary posts, before the series | 30 | 30 | 35 | 35 |
| The same, now | 32 | 32 | 36 | 37 |
| 15 reposts and 5 reposts with words, now | 31 to 35 | 33 to 34 | 37 | 38 |

- **Found:** each reposted step or session read its whole build by itself. The cards on a screen now ask together.
- **The read answers as the separate ones do.** `readBuilds` and `getBuildBySlug`, `getMediaForBuild` and `listPartCommentCounts` gave the same answer for three builds on a real PostgREST over RP-02's database, but for one more column on an unplaced step (`contributor_id`), which nothing reads.
- **Reposts with words are measured against ordinary posts, not builds.** Any post in the feed brings reads of its own (its words, its likes, whether it is saved). Five of them cost up to three requests more than five ordinary posts. That is one over the prompt's two.

The session reader is a file of its own, `SessionScroll`: 5.0 KB, and it comes with the first press on a session. `scripts/check-size.mjs` now fails if it ever comes with the first download or with Home. The first download went from 282.6 KB to 290.1 KB over the whole series, and the composer from 132.5 KB to 132.8 KB. Both were over their limits (200 KB and 120 KB) before it.

## Also fixed

- **Reads of a post and its work were refused on the live database.** Since RP-02, `post_attachments` names `openbuild_posts` twice, and PostgREST refuses an embed that doesn't say which (300, `PGRST201`). Every such read now names its key (`src/lib/openbuilds/workOfPost.ts`, commit `7744eb42`). Found by replaying the site's own reads on a real PostgREST; the sample database accepted both.
- **Two quick presses of Back closed two layers** where one had been asked for (`backLayers.ts`).
- `add_build_comment` (RP-08) is in the list of functions that write. Eleven older functions are still missing from `src/lib/query/readRpcs.ts`, so its test still fails, as it does on `main`.
