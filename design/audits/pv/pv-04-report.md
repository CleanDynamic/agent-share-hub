# PV-04 the picture viewer on desktop

## Done

- **Stage and controls** (`DesktopViewer.tsx`). From 768 a build's request draws the desktop layout: the stage is the screen less the 400 panel, on the existing scrim. Each picture is centred and fitted to the stage less 88 at the sides and 64 at the top and the bottom, with its ALT badge 8 in. Close at 16, 16 and previous and next at the middle of each side are the existing round recipe (`chevl`, `chev`), each arrow hidden at its end. "2 / 5" sits on `PICTURE_SHADE` at the stage's top centre. Left and Right move (not while typing, not inside the Map). Moving, the picture slides out to the left and the next comes in from the right.
- **The panel.** `t.surface`, a 1 px left rule in `t.hairline`, padding 24, scrolling as one column: the byline, the caption (the post's own blocks through `PostBody`, 17 on 24, in full), the step line 8 below, the action bar 16 below (full width, a rule above and below with 4 inside, Rebuild, Like, Save and Share spread evenly, `MobileIcon` at 22 on 44 targets, counts 15, no Comment), and the build's `Comments` 16 below, its heading on the caption's left edge (measured in the walk: 0 px apart).
- **The byline.** The title block's author row is now `BuildByline` (same markup), drawn by the title block and, through `PostGroup`, by the panel (`flush`: no space above).
- **The comments.** `BuildPage` gives the thread a `comments` render (the same `Comments` in the same `PieceActionsProvider`), with `request={null}` and its own id (`viewer-comments`): `Comments` takes an optional `id`, so the page's `#comments` and the viewer's copy do not share one.
- **The actions.** PV-02's block moved to `useViewerActions.ts`; the phone and desktop layouts use it (`useBuildLike`, `useSaveAndShare`, Rebuild to `/rebuild/<slug>` or sign-in).
- **The smooth change.** Both items' lines sit in one grid cell for the move: the old fade out over the first half, the new in over the second, and the block's height eases from one to the other over `VIEWER_TIMING.panel` (260), so the bar and the comments ride along. Under reduced motion it changes at once.
- **Open and close.** The picture grows from the one pressed and the panel slides in; Close and Escape fade the viewer over 240 and then close it, and focus returns to the picture pressed (`MediaViewer` hands Escape to the layout through `onEscapeKeyDown`).

## Differences from the prompt

- **One commit for the prompt, not one per part.** The parts share one new component; PV-04 and PV-05 ran on one branch (`claude/dazzling-fermi-qhtxpt`, the branch this session may push to), with a commit each.
- **The backdrop** is the existing `VIEWER_SCRIM` (black at 0.92), as the house rules ask, so the page shows faintly behind the stage, more in the light theme; the reference draws it black. Miles decided: keep it slightly transparent.
- **The counter** is `FIGTREE` 13 on `PICTURE_SHADE` (6 by 12 padding, round), as the reference draws it.
- **The comments' heading alignment unit test** sums margins and paddings (jsdom has no layout); the walk measures it on the real page.
- **The panel's colours** (`t.surface`, `t.hairline`) are not asserted in jsdom, which drops a `var()` style; the walk's frames show them.
- **`pv01.open.test.tsx`** now expects "3 / 5": the desktop layout counts the Map, as PV-01 said it would once PV-04 drew it.

## Questions

- None open. (Asked: should the desktop backdrop be solid black? Answer: no, slightly transparent; the existing scrim stays.)

## Dead code seen

- `MediaViewer`'s `Body` is now drawn only for a grid's own request (no build); PV-06 moves the last callers.

## Checks run

- `npx vitest run`: 19 tests in 14 files fail; 13 of the files fail on main too, and the 14th (`referenceActions.ui.test.tsx`) passes when run alone on this branch (a timing flake under the full run). 14267 pass.
- New: `pv04.desktop.test.tsx` (8): the layout's measures; the arrows hide at the ends; the counter; Left and Right, not while typing; Rebuild, Like, Save and Share with no Comment; the comments' heading on the caption's edge; the height eased from one caption's height to the next with the fades in halves; at once under reduced motion.
- `npx tsc -p tsconfig.app.json --noEmit`: clean. `npx eslint` on the changed files: 0 errors (warnings as before).
- Playwright: `film-desktop.spec.ts` passes to the Map, the comments and the close; `film-phone.spec.ts` still passes; `widths-desktop.spec.ts` (new) passes at 1440 and 1180 in both themes.

## Pictures

- `design/audits/pv/films/desktop/01-open.jpg`, beside `pictures/desktop-2-open.jpg`.
- `02-picture-4.jpg`, beside `desktop-3-picture-4.jpg`.
- `07-comments.jpg`, beside `desktop-8-comments.jpg`.
- `design/audits/pv/films/widths/{1440,1180}-{dusk,noon}/`.
