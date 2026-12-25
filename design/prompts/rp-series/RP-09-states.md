# RP-09: every state

Branch `rp-09-states`. Pull request title: **RP-09 what a repost shows when the work or a post in it has changed, gone or been hidden**.

Picture `25`. Reference README, "States".

## Part 1: the work changed

- **A step** under words shows the copy, and "Changed since" with "See Step 4 now", when the live step's words, model or pieces differ from it. A new place or number alone isn't a change. Use the comparison quotes use in `CommentWork` and `PieceView`.
- **A session** is live, and says "5 steps now" when the number differs from `seen_steps`. The number shown is the live count. Use one function for the count sent when it is reposted and for the live one. With no `seen_steps` stored, show no line.
- **A plain repost** is always live and says nothing.
- A step edited while the window is open: "This step changed.", the tile is refreshed, the words stay.

## Part 2: the work went

"Step removed", "Session removed" or "Build removed" in one quiet box where the tile was. The words, replies and likes stay. A plain repost of something gone disappears from every feed. A build taken back to a draft counts as gone, and returns if it is posted again. After a removed step, offer the nearest one as CN-12 does, where its table answers.

**A step a site admin hid** says "Step hidden" in the same box, with no title, no link and no Repost. The words, replies and likes stay. `get_repost_cards` answers `{ of: "step", state: "hidden" }`, and gives the step back when a site admin shows it again. Plain reposts of it are already out of every feed. A space moderator's hide changes no repost.

## Part 3: the builder takes it out

On any post carrying their work, a builder's `...` menu has "Remove my work from this post". It asks once and says the words stay. The box then reads "Removed by the builder". It takes out the copy too, and can't be put back in that post.

## Part 4: people

| Who | What shows |
| --- | --- |
| An earlier post was deleted | "Post removed", in its place |
| You blocked its writer | "Post from someone you blocked": no name, no words, no link |
| Its writer blocked you | "Post unavailable" |
| A moderator hid it | "Post hidden", and no Repost |

The words must not reach the browser in any of these. The place is kept, so nobody seems to be answering the wrong person. Blocking someone also takes your work out of their reposts and theirs out of yours, for the two of you. A blocked person is never in a "reposted" line, by name or in the count.

## Checks

- Every state from the fixture, at 390 and 1440, both themes, for a step, a session and a build.
- For the four in Part 4, read the response itself: the withheld words and name are not in it.
- A hidden step: the response holds none of the step, and showing it again brings the tile back.
- Combinations: the original removed and the middle post deleted; every earlier post gone; a thread whose second post carried removed work.
