# RP-03 plan

Written against `97440b73`. RP-02's five migrations are applied (`drizzle/migrations/0110` to `0114`, the same text as `supabase/migrations/`), so `repostsLive()` turns true the first time a page asks. What this prompt merges is on the site.

RP-03, RP-04 and RP-05 are built on one branch, `claude/magical-shannon-vwyoh1`, in that order, with a commit per part.

## Assumptions

1. **One provider at the root holds the window.** `RepostProvider` stands inside the router, so the window outlives the row, the viewer or the reader it was opened from. The window itself is loaded on the first press.
2. **What a row shows lives in the query cache**, under `["reposts", "state", …]`, one read for a page of things. A press writes to every list that holds the thing, as `updateEngagement` does for a like, so Home and a profile can't disagree.
3. **The feed can say reposts are live too.** `get_build_feed`'s repost columns come from the same last migration as `get_repost_state`. A row that has them calls `learnReposts(true)`, so the row isn't drawn once with Rebuild and again with Repost.
4. **The window reads what it draws.** Given a build's address and a step or session, it reads the build through `useBuildReader`: the build page's own read, shared. A post is read by its id.
5. **A plain repost of a build, a rebuild or a post is the card there already is**, with the line over it. Only a step and a session need a card of their own.
6. **Your own repost doesn't make the New button count.** The next refresh has it. Undoing takes your name off the line at once, and leaves the card where it is until the next refresh.
7. **The line's names come from the feed: three at most, with a count.** Unfolded past three it ends in "and 4 others", with no link: a list of who reposted isn't in the series.
8. **Everyone never has a line.** The feed sends no names there.
9. **The profile's filter is `?show=reposts`.** `profile_settings.feed_filter` takes a fixed list, so Reposts can be chosen and can't be the filter a profile opens on. The option is only there while they have one, as the profile's other empty filters are left out.
10. **The step's tile in a card is the List's own tile, cut short.** A context in `BuildList` (`BriefTileContext`) gives it four lines of words and leaves out what was sent with it, its reply, its inputs and its foot. One line under it says what it held. No second tile.
11. **Signed out, the window opens** with "Sign in to repost" where Repost stands. What was pressed is kept for the tab (`finishAfterSignIn`), and the window opens again on the page it was pressed on.
12. **The window stands at `LAYER.promptWindow`** (61), over the viewers (60).

## Plan

| Part | What changes | Verified by |
|---|---|---|
| 1 | `src/components/reposts/` (`RepostProvider`, `useReposts`, `RepostWindow`, `Original`), `BuildList` and `PieceView` (`brief`), `App.tsx` | `RepostWindow.test.tsx`, `e2e/reposts/rp-03.spec.ts` |
| 2 | `src/lib/reposts/state.ts`, the rows of Home, the profile and a post's page | `state.test.ts`, the same walk |
| 3 | `getBuildFeed`, `followingFeed`, `homeModel`, `homeTopics`, `HomeView`, `PhoneHome`, `RepostLine`, `PieceCard` | `line.test.ts`, `repostFeed.test.ts` (rules 1 to 7), pictures |
| 4 | `getProfileFeed`, `profileFeedModel`, `profileEntries`, `ProfileFeed`, `ProfilePhone` | `getProfileFeed.test.ts`, the walk |

13. **The step viewer has no Repost button yet.** RP-08 draws it. The walk opens the window over the viewer from `/dev/kit/pages/reposts?shot=over`, as that button will.
14. **The walk's pictures are taken on the site**, not on a dev copy of it (`e2e/reposts/scenes.ts`), with the sample community behind it. A dev state says which prompt draws its picture.
15. **On a phone the window's tile and chips keep the feed's own ground.** The picture has them one step up, which in the light theme is the colour of the page.

## Result

Pictures are in `rp-03/`: the feed, a session's card, the window on a session and a step, and its menu, at 1440, 1180, 900 and 390 in both themes; the window over the step viewer; a profile's Reposts.
