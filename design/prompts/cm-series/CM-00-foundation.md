# CM-00: foundation

Branch `cm-00-foundation`. Pull request title: **CM-00 community foundation**.

Nothing visible changes.

## Part 0

Plan file `design/audits/cm/cm-00-before.md`. Under `Assumptions`, check and record:

- **The tables:** `openbuild_posts`, `post_attachments`, `post_spaces`, `post_likes`, `post_reactions`, `post_mentions`, `post_lineage`, `post_view_log`, `spaces`, `space_members`. Record every column and which code reads it.
- **The functions:** `create_post`, `set_post_answered`, `use_post_suggestion`, the feed function, `viewer_can_post_in`, `post_spaces_allow_rewards`, and the notification kinds `rc_notify` writes for posts.
- **Whether the migrations are applied:** CS-07 (`20261203120000_cs07_comment_work.sql`), CS-08 (`20261203130000_cs08_use_suggestion.sql`) and CS-10 (`20261205120000_cs10_post_pieces.sql`). Look for how the code already tells when a column is missing. Don't query the live database to find out.
- **The library:** `src/lib/openbuilds/`, especially:
  - `stillOpen.ts` and `stillOpenMarks.ts`, and where publishing calls them;
  - `replyDraft.ts` (`makeReplyDraft`);
  - `attach.ts`;
  - `pieceState.ts`;
  - `posts.ts`;
  - `spaces.ts` and `spacesFeed.ts`.
- **The screens in `src/pages/site/openbuilds/`:**
  - `OpenBuildsFeedView`, `NewPostWindow`, `PostView`, `PostReplies`, `ReplyBox`, `StepTileEditor`;
  - `PostWall`, `LineUpSteps`, `PostStepMenu`, `PostPieceActions`;
  - `ReactionRow`, `SpaceView`, `SpaceWindow`, `PhoneReplyBar`.
- **Redaction:** what `supabase/functions/_shared/redact/` exposes, and whether a client twin exists.

## Part 1: the words

In `design/prompts/cs-series/CONNECTIVITY.md`:
- add the series README's "Words this series changes" table and its new words to section 3's community terms;
- in section 7:
  - replace the Line up steps line with Decision 5;
  - add Decisions 1, 2, 3 and 6 in one line each.

Change no screen yet.

## Part 2: the sample community

Copy `design/reference/community/source/world.ts.txt` to `e2e/community/support/world.ts`. It builds on `e2e/tier3/support/openbuildsWorld.ts` and adds:
- four spaces;
- Maya's sign-in post with its five replies;
- Sam's QLoRA question;
- Ana's prompt for pupils;
- Lee's Claude Code or Cursor discussion.

Every prompt's walk uses it.

## Part 3: the walk

- Copy `design/reference/community/source/frames.spec.ts.txt` to `e2e/community/frames.spec.ts`.
- Put the overlay scripts beside it.
- Mark it `test.skip` unless `CM_FRAMES=1`.

## Checks

`npm test`, lint, typecheck.
