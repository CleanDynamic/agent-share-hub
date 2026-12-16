# CM-01 before: nothing ranks

Written against `83bdabd` (after CM-00).

## Assumptions

### Dislikes and ratings

- `SpaceReaction` (`types.ts`): read by `spaces.ts` (`SpaceInput.reactions`), `postPage.ts` (`enabledReactions`, `reactionKinds`), `spaceModel.ts` (`SettingsDraft.reactions`), `SpaceWindow.tsx` (the Extra reactions row).
- `ReactionRow.tsx` (and `ratingWords`): read by `PostPage.tsx`, passed down through `PostView.tsx` and `PostCard.tsx` (`reactions` prop) and `PostReplies.tsx` (`renderReactions`). Tests: `ux07.p7.test.tsx`, `ux07.budget.test.tsx`, `lookRules.test.ts` (an allow-list of files).
- `post_reactions`: read by `postPage.ts` (`readPostExtras`), written by `posts.ts` (`reactToPost`, `removeReaction`), exported by `supabase/functions/export-my-data/export.ts` (`entry_reactions`) and listed in `src/test/security/ux15Export.test.ts`. UX-15's block policy loop names the table; it goes with the table.
- `spaces.reactions` is selected by `SPACE_COLUMNS`, `postPage.ts`, and written by `columnsOf`.

### Most replied

- `post_order = 'most_replied'`: `posts.ts` (`listPosts` ordered by `reply_count`), `SpaceWindow.tsx` (the Order posts by row), `spaceModel.ts` (`ORDER_WORDS`, `orderLine`), `SpacePage.tsx` (passes `space.postOrder`, draws `orderLine`). The check constraint on `spaces.post_order` still allows `most_replied` and `pinned_first`.

### Counts

- Member count: `readSpaceCrowd` (`postPage.ts`) and `getSpaceCrowd` (`spacesFeed.ts`) both count `space_members`; `PostPage.tsx` draws `"n members"`; `PostView.tsx` uses it as the side panel's head and as a disabled row in the phone's More; `spaceMeta` in `spaceModel.ts` draws "Made by @kit · 2 members".
- "3 spaces": `spacesHeading` in `OpenBuildsFeedView.tsx`.
- Busy spaces: `listBusySpaces` (`spacesFeed.ts`), `BusyThisWeek` and `BusyRow` (`OpenBuildsFeedView.tsx`), `busyMeta` and `busySpacesKey` (`openBuildsFeedModel.ts`), `OpenBuildsFeedPage.tsx`, the route table's prefetch (`routeTable.ts`), the feed's loading frame (`OpenBuildsFeedFrame.tsx`), and the phone search page (`PhoneSearchPage.tsx`, "Most new posts this week").
- Post count on a space: none is drawn today. The per-space "n new" figure (`freshCount`, from `listRecentPostTimes`) is the reader's own unseen marker, not a ranking, so it stays. CM-09 reworks it.

### Reward columns

- `reward_gbp`, `closes_at`: no client reader (`POST_COLUMNS` names neither). Written nowhere. Present in the e2e worlds (`openbuildsWorld.ts`, `phoneStub.ts`), in the feed function's `post_reward_gbp` (null since CS-14), in `create_post`, `posts_guard_update`, the update policy on `openbuild_posts` and the insert policy on `post_spaces`.
- `rewards_allowed`, `post_spaces_allow_rewards`: the same two policies; the e2e worlds.
- `open_gap_reward_gbp` in `src/dev/designFixtures.ts`: an interface field no object sets.
- The feed (`getBuildFeed.ts`) never mapped `post_reward_gbp`.

## Plan

- Part 1: `ReactionRow`, the reaction fold, `reactToPost`, `removeReaction`, the Extra reactions row and `spaces.reactions` reads go -> verified by: no reaction row renders (post page tests), `SpaceWindow` has no reactions, `posts.test.ts`.
- Part 2: Most replied and Pinned first go; any stored order reads as Newest first; the line says "Newest first, by when posted" -> verified by: `posts.test.ts` (a stored `most_replied` lists newest first), `spaceModel.test.ts`, `SpacePage.test.tsx`.
- Part 3: member counts, "3 spaces" and Busy spaces go; the left panel is headed "My spaces"; the right column is empty -> verified by: `OpenBuildsFeedView.test.tsx`, `OpenBuildsFeedPage.test.tsx`, `PostView.test.tsx`, `spaceModel.test.ts`.
- Part 4: `20261209120000_cm01_drop_rewards.sql` (written, not applied), every fixture field and reader of the columns gone -> verified by: `cm01Migration.test.ts`, `getBuildFeed.test.ts` (a feed row with no reward column maps).
- Checks: unit tests, lint, typecheck, Playwright at 1440 and 390 (if a browser can run here).

## Differences from the prompt

- The feed function is not rewritten in full. CS-14b (written, not applied) already recreates `get_build_feed` without the reward column. CM-01's file patches the live text to `NULL::NUMERIC AS post_reward_gbp` as CS-14 does, and does nothing where CS-14b has run.
- The migration also recreates two policies (`openbuild_posts` update, `post_spaces` insert) that name the columns, which the prompt did not list: without it the column drops fail.
- `spaces.reactions` is left in place (read by nothing) rather than dropped; the prompt lists the drops and does not name it.
- "Pinned first" goes with "Most replied": the prompt says pinned first "stops reordering", which leaves one order, so the order setting is removed from the window.
- The tabs still say "Your spaces / Everyone". The words table changes them in a later prompt; only the left panel's head becomes "My spaces", as Part 3 says.
