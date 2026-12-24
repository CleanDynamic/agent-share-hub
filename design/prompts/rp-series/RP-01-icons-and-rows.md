# RP-01: icons and action rows

Branch `rp-01-icons-and-rows`. Pull request title: **RP-01 a Repost icon, a Rebuild icon that can't be mistaken for it, and the new action rows**.

Reference README Decisions 2, 3 and 4. Pictures `01`, `02`, `03`, `20`. The drawings are in `source/site-files.patch.txt` (`glyphs.ts`, `mobileIcons.ts`).

## Part 1: the icons

- Add `repost` to both sets: the two arrows Rebuild has on the phone now.
- Redraw `rebuild` in both sets as the branch.
- Rebuild changes everywhere together, whether or not reposts are live. Compare both at 14, 16, 18, 20 and 22, in both themes: nobody should have to look twice.

## Part 2: `repostsLive()`

One function, in `src/lib/reposts/live.ts`, answering false until RP-02 gives it something to ask. Read it once and share the answer, as `postFollowsLive` does.

## Part 3: the rows

`EngagementRow` and `TopicEngagementRow` take a `repost` of `{ on, count, onPress }`.

- **Live:** build and rebuild: Comment, Repost, Like, Save. Step and session: Comment, Repost, Copy, Save. Post: Reply, Repost, Like, Save.
- **Not live:** exactly the rows of today.
- The active arrows use the colour a saved item uses. Their accessible name is "Repost" or "Undo repost", with the count.

Positions don't move: Repost stands where Rebuild stood.

## Part 4: Rebuild in the menu

When live, on feed and Builds cards: Rebuild is first in the `...` menu, and the build line gains its count as a link to the build's rebuilds ("Inheritance tax desk calculator · 3 rebuilds"), above nought only. The build page keeps its Rebuild button.

## Checks

- Unit: each row, live and not live; the build line at 0, 1 and 3 rebuilds; the names read aloud.
- A test that fails if any component draws the `rebuild` icon with the word Repost, or the other way round.
- The dev states for the rows at four widths, both themes.
