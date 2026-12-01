# CS-03 · The post group above the build

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** After CS-02 has merged. Read the README (Decision 2) and `CONNECTIVITY.md` section 8. Look at `page-post.png`, `post-folded.png` and the top of `01-build-page-list.png`. Pull main. Branch `cs-03-post-group`. Open one pull request titled `CS-03 post group`.

The builder's post (the thread they wrote in the composer's Post tab, with words, pictures and references) opens the build, in line with the step tiles, and folds like a part.

## Part 0: plan

The README's audit file and plan. Note where `BuildView.tsx` draws the thread today (`ThreadHero`, the `build-thread` section, `PostThread` in `page` mode inside `PostRefsProvider`) and which controls sit with it (follow, engagement counts), so each keeps a place.

## Part 1: the group

A `PostGroup` component beside `WorkstreamHead.tsx`, drawn with the part group's recipe so the two read as siblings:

- The group: `WORKSTREAM_GROUP` and the frame from `WORKSTREAM_FRAME` (1px `t.hairline`, radius 14), the same padding as a part, so the post's body starts at the same left edge as the step tiles below.
- The head, built like `WorkstreamHead`'s: the label "Post" 15/500 in `t.text`, the count in the data face ("2 posts"), and the fold chevron button at the right (32 square, as the part's). Folded, the head reads "Post · <first heading or first line of the post>" with the title in `t.text2`, cut with an ellipsis.
- The body: `PostThread` with `mode="open"` (every post shown, since the group itself folds), `PostRefsProvider` with the build's reference lookup (`refGroups` and `refLookup`, as the composer does), so each reference keeps the colour of the part, session or step it names.
- Folding uses the part's motion and reduced-motion rule. The head is a button with `aria-expanded` and `aria-controls`; Enter and Space fold it.
- A viewer's fold choice is kept per build in `localStorage`, wrapped in `try`/`catch`; it opens by default.

## Part 2: on the build page

In the build page's main column, the order is: the title block, the post group (when the build has a post), 24 below it the build summary with List | Map, then the List. 24 is the space between two part groups; use the same value from `WORKSTREAM_BODY` or the List's gap, not a new number.

The thread's engagement row and follow control stay with the title block. "1 of n posts · Show more" is not drawn inside the group (the group folds instead).

A build with no post draws no group.

## Part 3: phones

On a phone the group is a full-width row like a part on a phone (`BuildList`'s phone rule for `workstream-group`), folded by default.

## Part 4: check

`?shot=page` and `?shot=page&post=fold` on the dev page. Playwright: fold and unfold with the keyboard; a reference link in the post selects and scrolls to its piece. `npm test`, `npm run lint`, `npx tsc --noEmit`.
