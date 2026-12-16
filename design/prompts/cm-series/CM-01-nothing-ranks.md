# CM-01: nothing ranks

Branch `cm-01-nothing-ranks`. Pull request title: **CM-01 remove dislikes, ratings, Most replied, counts and rewards**.

House rule "Nothing ranks". Match the post page and space pictures in `design/reference/community/`.

## Part 0

Plan file. Record:
- every reader of `SpaceReaction`, `ReactionRow`, `ratingWords`, `post_reactions`;
- every reader of `post_order = 'most_replied'` and of `ORDER_WORDS`;
- every place a member count, a space count ("3 spaces") or a post count is drawn;
- every reader of `reward_gbp`, `closes_at`, `rewards_allowed` and `post_spaces_allow_rewards`, including fixtures and the feed function's columns.

## Part 1: dislikes and ratings

- Remove `ReactionRow` and the space setting that turns dislikes and ratings on.
- Stop reading `spaces.reactions`.
- Likes stay. They are a plain acknowledgement: no default notification, no ranking, no total on profiles.

## Part 2: Most replied

- Remove the Most replied order from `SpaceWindow` and `ORDER_WORDS`.
- A space whose stored `post_order` is `most_replied` reads as Newest first.
- Newest first means by when a post was posted. A reply never moves a post.
- Pinned first stops reordering the list. Pins move to Space information in CM-10. Until then, pinned posts show in their place by date.

## Part 3: counts

Remove:
- the member count in the post page's side panel ("2 members") and in "Made by @kit · 2 members";
- "3 spaces", which becomes "My spaces";
- the busy-spaces panel and its member counts (`busy` in `OpenBuildsFeedView`). The right column is empty until CM-09.
- any post count on a space.

## Part 4: the reward columns

Write `supabase/migrations/<timestamp>_cm01_drop_rewards.sql`. It:
- drops `openbuild_posts.reward_gbp` and `closes_at`, and `spaces.rewards_allowed`;
- drops `post_spaces_allow_rewards`;
- drops the feed function's reward column, recreating the function without it;
- drops `post_reactions` once nothing reads it.

Never apply it. Remove every code reader, fixture field (`open_gap_reward_gbp` in `src/dev/designFixtures.ts`) and test that names these. The code must work with the columns present and with them gone.

## Checks

- **Unit tests:**
  - a space stored as `most_replied` lists newest first;
  - no reaction row renders;
  - the feed maps without `reward_gbp`.
- **Playwright:** the post page and a space with the CM-00 world at 1440 and 390. No Dislike, Rate, member or space counts.
