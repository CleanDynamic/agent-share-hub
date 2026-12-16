# PV-05 the live Map in the desktop viewer

## Done

- **The Map item.** The last item is the build page's own Map card, `MomentMap` (its bar: Start, Expand all, the hint and the legend line; then the Map), or `ReaderMap` where the view has no sessions to place, through PV-03's `ViewerMap`. It sits in the stage 48 in from the sides, 72 from the top and 32 from the bottom, on `t.surface` with `r.card`, scrolling inside (`VIEWER_DESKTOP.map*`). The panel's caption is the build's head line; the action bar and the comments are as for a picture.
- **Selecting.** On desktop a click picks the tile through the page's shared selection, which the Map rings and lights (no `clickReads`; the phone keeps it, a tap reads). `ReaderMap` picks and rings the same way.
- **Windows.** A double click reads the step (`requestOpen`), and the page's List opens its window (`FullPromptWindow` or `PartWindow`, both at `LAYER.promptWindow`, 61) above the viewer (60). Radix closes the topmost layer on Escape: the window first, then the viewer (which fades).
- **Keys.** While focus is inside the Map (`data-viewer-map`), the viewer's Left and Right leave the arrow keys to it.
- **Walk.** `film-desktop.spec.ts` scrolls the Map, presses Expand all (it reads Collapse all), selects Desk voice, double-clicks it, sees its window, presses Escape twice: the window goes, then the viewer, and focus is back on the picture pressed.

## Differences from the prompt

- **What scrolls.** The wheel scrolls `MomentMap`'s own frame inside the card (its bar stays put), not the card; the card scrolls only when the Map is taller than its frame allows. The walk checks that one of them moved.
- **The hint** is `MomentMap`'s own, "Click a tile for its details, double-click to read it", as the reference shows, although the viewer has no Details column: a click rings the tile.
- **A selection on the Map is the page's selection** (`ReaderSelectionProvider`), so the page's Details behind the viewer follows it too, as the page's own Map does.
- **No Details column inside the viewer**, as the prompt says: selection needs nothing from it to ring the tile.

## Questions

- Should the hint say something else inside the viewer ("Click a tile to pick it, double-click to read it")? It is `MomentMap`'s copy; changing it there changes the page.

## Dead code seen

- None new.

## Checks run

- New: `pv05.desktopMap.test.tsx` (3): the Map card's place from the recipe and the head line as caption; the arrow keys stay with the Map while focus is inside it; the step window's layer is above the viewer's.
- `npx vitest run src/components/post/media`: 15 files pass. The whole suite: the same 13 files fail as on main (see PV-04's report).
- `npx tsc -p tsconfig.app.json --noEmit`: clean. `npx eslint` on the changed files: 0 errors.
- Playwright: `film-desktop.spec.ts` passes with the Map steps; `film-phone.spec.ts` still passes (the phone's tap still reads); `widths-desktop.spec.ts` passes.

## Pictures

- `design/audits/pv/films/desktop/03-map.jpg`, beside `pictures/desktop-4-map.jpg`.
- `04-map-scrolled.jpg`, beside `desktop-5-map-scrolled.jpg`.
- `05-expand-all.jpg`, beside `desktop-6-expand-all.jpg`.
- `06-step-window.jpg`, beside `desktop-7-step-window.jpg`.
