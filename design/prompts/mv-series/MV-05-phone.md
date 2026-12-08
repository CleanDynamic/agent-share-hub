# MV-05 · The phone: the desktop Map, shrunk to fit

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** After MV-04 has merged. Read the README (decision 5) and `DESK_WIDTH`, `fit` and `zoomOf` in `source/MomentMap.tsx.txt`. Look at picture `05-map-phone.jpg`. Pull main. Branch `mv-05-phone`. Open one pull request titled `MV-05 the Map on a phone`.

A phone shows the same Map as a desktop, like a page of a PDF: the desktop layout, shrunk to the screen's width. The reader pinches to zoom and scrolls around.

## Part 0: plan

The README's audit file and plan.

## Part 1: the fit

When `phone` is true, lay the Map out exactly as on a desktop at `DESK_WIDTH = 1120` (no phone branch in placement, lanes, boxes, tiles, tabs or lines), and scale the inner grid with CSS `zoom` to `(scroller width − padding) / 1120`, re-measured with a `ResizeObserver`. The scroller doesn't cap its height on a phone, so the page scrolls. The bar above stays the phone's (Start and Expand all only). Nothing in the Map sets `touch-action` or blocks pinch zoom; check `index.html`'s viewport meta allows it, and report if it doesn't.

## Part 2: tests

At 390 wide: the grid's laid-out width is 1120; the same-time lines are drawn; boxes sit in the same lanes as at 1440. Playwright: the phone Map's screenshot matches the desktop's layout (same boxes in the same places, scaled).

## Part 3: check

`npm test`, `npm run lint`, `npx tsc --noEmit`. Screenshot the newsletter fixture at 390 and 1440.
