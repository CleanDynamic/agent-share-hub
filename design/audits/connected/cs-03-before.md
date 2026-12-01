# CS-03 plan

## Assumptions (checked at `02b5549` on main, CS-02 merged)

- **Where `BuildView.tsx` drew the thread.** `ThreadHero` drew the title block, then a `build-thread` section (`aria-label="Post"`) with `PostThread` in `page` mode (post 1 and "1 of n posts · Show more"), inside `PostRefsProvider value={thread.refs}` and `MediaViewerProvider`. `PhoneBuild.tsx` had its own `PhonePost` with the same pieces. Both are `PostGroup` now.
- **Controls that sat with the thread.**
  - Follow is in `TitleBlock`'s author row (`build-follow`): it stays.
  - The engagement row (`EngagementRow`, `variant="page"`, `compact`) was `PostThread`'s `footer`, on the same row as the toggle. It moves to a `build-engagement` block right under the title block (desktop: inside `build-hero`; phone: under the actions). `PostThread`'s `page` mode and its `footer` are untouched, and the feeds still use them.
- **The build's reference lookup.** The composer builds it with `refGroups` and `refLookup` (`usePostLinks`). The build page already builds the same lookup in `useReaderPostLinks` (`refLookup(refGroups(...))`, with group entries) and hands it to the thread as `thread.refs = { lookup, onGo }`. `PostGroup` wraps `PostThread` in `PostRefsProvider value={thread.refs}`, so a reference keeps the colour of the part, session or step it names and `onGo` still selects, scrolls and opens the window. No second lookup is built.
- **The part's recipe.** `WORKSTREAM_GROUP` (`position: relative`, column, gap 8, padding 13), `WORKSTREAM_FRAME` (hairline, radius 14) and `FramePieces` are what `BuildList.drawPart` uses, with `paddingLeft` and `paddingRight` of `space[4]`; on a phone, padding 0. `PostGroup` uses the same.
- **24.** The List's gap with parts is `space[6]` = 24 (`BuildList`: `gap: parts ? space[6] : space[8]`). `WORKSTREAM_BODY`'s gap is `space[8]` (32, between sessions), so the List's value is the one used.
- **The part's fold motion.** A part's fold runs through `useFoldMotion` (a layout-effect animator over the List's own DOM). It cannot be pointed at another block, so the group uses the same duration (`FOLD`), the standard easing and the same reduced-motion rule (`prefersReducedMotion()`: no transition, changes at once) on one grid row going 0fr to 1fr, as `PostThread`'s own unfold does.
- **`PostThread` `open` mode** still draws a "Show less" toggle when a thread has more than one post. The prompt says it is not drawn in the group, so `PostThread` gets one small prop, `noToggle`.
- **The kept fold.** `viewOptions.ts` is the repo's pattern for `localStorage` (a key per owner, every read and write in `try`/`catch`). The key is `bg-post-fold:<build id>`, the value `open` or `folded`. Nothing kept: open on a desktop, folded on a phone.
- `npx tsc --noEmit` checks nothing here (`tsconfig.json` has `files: []`). The check that means something is `npx tsc -p tsconfig.app.json --noEmit`: 30 existing errors before and after, none in a file this prompt touches.

## Plan

- Part 1: `PostGroup.tsx` beside the build page's other components (the part's head lives in `compose/`, but the group reads `BuildThreadView`, which is the build page's), `noToggle` on `PostThread` -> verified by: `PostGroup.test.tsx` (open by default, folds, folded head text, kept per build, storage refusing, phone default, reference link).
- Part 2: `DesktopBuild` draws title block, post group, The build in one column 24 apart when there is a post; the engagement row stays with the title block; no post, no group -> verified by: `BuildThread.test.tsx` ("orders the title block, the post group, then The build, 24 apart", "draws no group for a build with no post"), `BuildPage.test.tsx`.
- Part 3: `PhoneBuild` draws the group as a full-width row, folded by default -> verified by: `PostGroup.test.tsx` ("folded by default on a phone"), `e2e/audit/cs-03-post.spec.ts` ("under 768").
- Part 4: `?shot=page` and `?shot=page&post=fold` on the dev page; the post's links work there as on the build page; Playwright, `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit` -> verified by: `e2e/audit/cs-03-post.spec.ts`; pictures in `design/audits/connected/cs-03/`.
