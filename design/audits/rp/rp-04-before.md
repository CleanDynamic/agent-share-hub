# RP-04 plan

Written against `b0adadd0` (RP-03, on the same branch). RP-02's migrations are applied; everything here still works without them.

## Assumptions

1. **The database decides what is stored** (`create_repost`): the window sends what was pressed. `chain.ts` works out the same answer for what the window, the card being checked and Start a post show, and its tests are the reference README's table.
2. **A card knows it is a repost from `get_repost_cards`.** A post is a repost with words when that read gives it an original. It is read beside the posts, for the page's posts at once: no request per card and no extra round.
3. **One place draws it.** `PostCard` hands a repost to `WordsCard`, so Home, a profile, a post's page and the Library agree without a check in each.
4. **Until the second read lands, a repost is drawn from its feed row as an ordinary post**: a feed row has no column that says which it is. An `is_repost` column on `get_build_feed`'s and `get_profile_feed`'s rows would end that moment.
5. **The card being checked is kept in the query cache** (`["reposts", "sending"]`) and drawn first on Home, in both feeds. The writer's own profile shows it once it is posted. Once posted it stays on Home, with its own row, until the feed itself brings it.
6. **`clientId` is made when the window opens** and kept with the words through a failure and a kept draft, so trying again never posts twice.
7. **A kept draft is one row of `localStorage` per person and per thing**: `reposts:draft:v1:<user>:<thing>`. It goes when it is posted or discarded.
8. **Undo on "Posted" deletes the post** (`delete_own_post`) and opens the window with the words and what was chosen back in it, under a new `clientId`: the old one would answer the deleted post.
9. **Who lists spaces only for work.** Start a post attaches a build, a session or a step. A post can't be attached to a post, so with Their post chosen the menu has Followers only.
10. **A builder who turned off "Others can start posts from this build" has no spaces in the menu.** The New post window leaves such a build out of its picker in the same way; the database refuses it either way.
11. **Words about another post have two choices only if the post under them is about work.** For words about a request for help, What isn't drawn: there is one thing to repost.
12. **Comment on a repost with words about a request opens that repost's page**, whose reply box answers the request. The count beside Comment is the request's own, since that is where the replies are.
13. **OpenBuilds' lists ask for `is_repost = false`.** A database without the column answers with a missing column; the same read is then made without it, once, and remembered.

## Plan

| Part | What changes | Verified by |
|---|---|---|
| 3 (first, as the others stand on it) | `src/lib/reposts/chain.ts` | `chain.test.ts`: every row of the table for a step, a session and a build, five people deep |
| 1 | `RepostWindow`, `RepostProvider`, `src/lib/reposts/draft.ts`, `sending.ts`; Home and the profile draw the card being checked | `RepostWindow.test.tsx`, `draft.test.ts`, `sending.test.ts`, `e2e/reposts/rp-04.spec.ts` |
| 2 | `WordsCard`, `PostCard`, `postCardModel`, `feedTopics`, `getProfileFeed`, the Library's and the profile's reads | `WordsCard.test.tsx`, the walk, pictures `03` to `05` |
| 4 | `RepostWindow`'s two menus, `RepostProvider` opens Start a post | the same |
| 5 | Home's Comment, `PostPage`, `ReplyBox`, `connections.ts` | `rp-04.spec.ts`, `connections` tests |
| 6 | `PostPage`, `posts.ts`, `related.ts`, `topicReads.ts`, `phoneSearch.ts` | unit tests of each read, with and without the column |
