# PV-04 before: the desktop viewer

PV-03 on top (`f207e3e`).

## Assumptions

- **The build page's byline.** There is no byline component: it is the author row inside `TitleBlock` (`BuildView.tsx`, `data-testid="build-author-row"`): the avatar at 20, the name 15/600, then "@handle · posted 2 Dec" and the contributors line in `t.label`, and Follow at the right. PV-04 lifts it out as `BuildByline` (same markup) so the title block and the viewer draw the one component. `DesktopBuild` hands it to `PostGroup`, which hands it to the viewer.
- **The card surface and the divider.** The card surface is `t.surface` (`BuildLower.tsx`'s panel, the comments' own panel). The page's divider is `t.hairline` (the 1 px rules of the post editor and the composer). No new colour.
- **`Comments`' props.** `build`, `builderId`, `pieces`, `request`, `onCommentGone`. It draws one `section` with no padding of its own, so in a column it takes the column's width; it has no scroll of its own, so the panel scrolls it as one column (the prompt asks for that). Its `section` has `id="comments"` and its heading `id="comments-heading"`: a second copy in the viewer would repeat both ids, so `Comments` takes an optional `id` (default `comments`). It loads when near the screen (IntersectionObserver), which a panel on screen is. It is drawn by `BuildPage` inside `PieceActionsProvider` with `pieceDirectory`; the viewer gets it through `BuildThreadView.comments`, a render function `BuildPage` sets, with `request={null}` so a Comment press on the page does not land in the viewer.
- **`EngagementRow`'s handlers.** Like: `useBuildLike(...).toggleLike`; Save: `useSaveAndShare(...).toggleSave`; Rebuild: a link to `/rebuild/<slug>` (the head's `onRebuild` navigates there, or to sign-in); Share: `useSaveAndShare(...).share` (the head's Share). PV-02 already wires these for the phone in `PhoneViewer`; PV-04 moves that block to `useViewerActions.ts` and both layouts use it.
- **Escape and the fade.** The viewer is a Radix dialog; Escape and Close go through `onOpenChange`, which unmounts at once. The fade on close needs the desktop layout to hold the close for 200 ms: `MediaViewer` gives it the Escape (`onEscapeKeyDown`) and Close calls the same fade.

## Plan

- Part 0: this file.
- Part 1: `DesktopViewer.tsx`: stage (screen less 400), each picture fitted to the stage less 88 / 64 with its ALT badge, Close, previous and next (hidden at the ends), the counter on `PICTURE_SHADE`, Left and Right, the slide -> verified by: `pv04.desktop.test.tsx` (arrows at the ends, counter, keys); the walk's `open` and `picture-4` frames.
- Part 2: the panel (byline, caption 17/24, step line, action bar with no Comment, comments), `BuildByline`, `Comments`' `id` -> verified by: the unit tests (no Comment in the bar; the heading's left equals the caption's, measured); the walk's `comments` frame.
- Part 3: the smooth change (old lines out over the first half, new in over the second, the block's height eased) -> verified by: the unit test (the height animated from one caption's height to the other's; none under reduced motion).
- Part 4: open (grows from the picture pressed) and close (fades; focus back) -> verified by: the walk (Close, focus on the picture pressed).
