# CM-10 before: spaces that say who runs them and what they're for

Written against main `8a89eed` (after CM-09), on `claude/hopeful-mayer-j99y6z`.

## Assumptions

### Spaces and their members

- **`spaces`** (`20261107120000_ux04_spaces.sql`): `slug`, `name`, `description` (280), `rules` (2000), `creator_id`, `who_can_post`
  (`anyone | members | invite`), `post_order`, `default_view`, `reactions`, `created_at`. CM-01's migration (written) drops
  `rewards_allowed`. There is no purpose, no examples, no "not for" and no pinned-information column: the prompt's "in place of
  pinned posts" means the posts a moderator pins (`openbuild_posts.pinned_by`), which stay.
- **`space_members`**: `(space_id, user_id)`, `role` in `member | moderator`, `invited`. The creator is made the first moderator by
  `trg_spaces_add_creator_as_moderator`. Only the creator updates the space ("Creators update their spaces") or changes a role
  ("Creators change roles"); a moderator invites ("Moderators invite"); members join and leave as themselves. Nothing is a runner.
- **`who_can_post` and `invited`**: joining is refused in an invite space; a moderator's invite row is the way in.
  `viewer_can_post_in(space)` is true for `anyone`, or for any member row. So joining is not needed to post or reply in an `anyone`
  space today: Part 2's "Joining isn't needed to reply" already holds in the database; the page's primary says Join to a non-member,
  which is what changes.
- **`viewer_moderates_post(root)`** (`20261107130000_ux04_posts.sql`) is every moderation check on posts (`posts_guard_update`, the
  read of hidden posts). It reads `role = 'moderator'`. A runner must pass it, so it is redefined to read both roles.
- **Profile standing** (`cs14b_readers.sql`, `profile_side`) reads `role = 'moderator'`; a runner who is not the creator reads as a
  member there. Not changed here (Dead code seen / Questions).

### The pages

- **`SpaceView.tsx`**: head "Made by @kit" (`spaceMeta`), Post here or Join space, Settings for moderators; tabs Posts and Rules; the
  order line "Newest first, by when posted" (CM-01). **`SpacePage.tsx`** reads `getSpaceCrowd` (the space, its creator, its
  moderators, the reader's role, where the creator counts as a moderator) and `listPostCards` for the space, with pin and hide.
- **`SpaceWindow.tsx`**: "Make a space" (name, description, who can post) and "Settings". Only the creator can save; a moderator sees a
  read-only copy ("Only the creator can change these.") with Close.
- **The landing page** (`OpenBuildsFeedView.tsx`): "Make a space" under My spaces, in the 761 to 1100 menu and as the phone's last pill.
- **Pinning and hiding**: `pinPost`, `hidePost` and their undos in `posts.ts`, by the root's author or a space moderator.
- **Post addresses** do not carry a space (`/openbuilds/topics/:id`), so a moved post keeps its address; the redirect a move leaves is
  in the space it left.

### Reporting today

- **`content_reports`** (`20261001190000_rc_reports.sql`, `20261108140000_ux09_report_topics.sql`): one row per
  `(target_type, target_id, reporter)`, `target_type` in `build | comment | openbuild_post`, reasons `spam | broken | harmful | stolen |
  other`, closed by admins through `resolve_report`. `reportTarget` and the admin queue are `src/lib/moderation/reports.ts`.
- An attached piece is `post_attachments (post_id, position)`: it has no id of its own, and its unique key would refuse a second report
  of another piece in the same post. Its reasons (private data, a key, ownership, abuse, dangerous material) are not the five. So
  Report this work is its own table, `work_reports`, beside `content_reports`, and is read by the space's moderators, not only admins.
- **Hiding a piece**: nothing hides an attachment today; a hidden post or reply drops its pieces from Shared work (`sharedWorkOf`), and
  `searchTopics` (`src/lib/search/phoneSearch.ts`) reads only posts that are not hidden. Search does not read attachments.
- **The same snapshot**: `sharedKey` (CM-07) names a piece by its ids and, for a copy, its words. The migration stores the same thing
  as `post_attachments.work_key` (an md5), so the database can find and hide every place it appears.

## Plan

- Part 1: `supabase/migrations/20261219120000_cm10_spaces.sql` (written, not applied): the `runner` role, at least one per space (a
  trigger), the creator the first, existing spaces backfilled; `purpose_examples`, `not_for`, `space_info` on `spaces`;
  `space_proposals`, `space_handovers`, `post_moves`, `work_reports`; `post_attachments.work_key`, `hidden_by`, `hidden_reason`,
  `review_asked_at`; the functions (`set_space_info`, `set_space_moderator`, `hand_over_space`, `move_post`, `hide_work`,
  `unhide_work`, `work_appearances`, `ask_work_review`, `open_space_proposal`, `decline_space_proposal`, `admin_set_runner`); the four
  starting spaces. `src/lib/openbuilds/spaceRoles.ts` reads it defensively: a missing column or table means off -> verified by:
  `cm10Migration.test.ts`, `cm10.spaceRoles.test.ts` (a space keeps a runner, handover is recorded, a moved post redirects).
- Part 2: the space page: "Run by @a and @b", Start a post; tabs Posts, Shared work, About; Space information above the posts; joining
  not asked of a reader who can already post -> verified by: `SpaceView.test.tsx`, `cm10.space.test.tsx`.
- Part 3: Settings by role: moderators edit Space information only; runners edit purpose, examples, not for and rules, appoint
  moderators and hand over; no read-only copy -> verified by: `cm10.settings.test.tsx`.
- Part 4: Find spaces (search, A to Z or Newest, no counts) and Propose a space, in the WD recipe; Make a space goes -> verified by:
  `cm10.findSpaces.test.tsx` (no counts).
- Part 5: Report this work on every attached piece's menu; the moderation view's "Also shared in"; a hidden piece reads "Hidden by a
  moderator. Reason: <reason>." with Ask for a review for its author -> verified by: `cm10.reportWork.test.ts` (names the snapshot),
  `cm10.hidden.test.ts` (hiding a post removes its pieces from Shared work and search).
- Checks: `npm test`, lint, typecheck; `e2e/community/spaces.spec.ts` takes the space and Find spaces at 1440 and 390 beside
  `09-proposed-space.jpg` and `10-proposed-find-spaces.jpg`.
