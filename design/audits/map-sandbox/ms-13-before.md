# MS-13 before: size, big builds and readers

Run on `claude/ms-13-size-readers-63vxgz` (the session's branch; the prompt names `ms-13-size-and-readers`), from main at `cc89e19` (MS-12 merged in #538).

## Assumptions

| Prompt says | Found |
| --- | --- |
| `snapWidth` snaps to narrow, standard, wide within 24 px, otherwise grid steps, clamped | Yes, `mapGeometry.ts`. The grid step is 12 px. Nothing in the editor calls it yet: no code sets `layout.width` from the canvas. |
| A width that makes a box narrower than the minimum is refused, naming the box | `fitsWidth` says it fails ("A box can't be narrower than 160 px at this width") but not which box. `widthsOf` knows (`giveRoom` squeezes it), so Part 1 makes it say which. |
| Keyboard: arrows move the handle by a grid step | A step taken through `snapWidth` would be caught by a preset 24 px away and never leave it (960 + 12 snaps back to 960), so the keyboard steps from the grid and does not use the preset catch. |
| Fit (MS-06) zooms to fit the width | Yes: `fit()` in `MapEditor.tsx` sets the zoom to the scroller's width over the drawn width, clamped to 50 to 150%. |
| The canvas scrolls vertically inside the Map view | It does not: `EDITOR_SCROLL` is `overflow: auto` with no height, so the page scrolls and the toolbar goes with it. |
| Sources jump scrolls to the region and flashes (MS-06) | Yes: `onReveal` calls `scrollIntoView({ block: "nearest" })` on the box and `flashOutline`. It scrolls the page as well as the well, and shows the box at the nearest edge. |
| Boxes outside the scroll area draw as empty rectangles | Not yet. MS-12 put `content-visibility: auto` on every box, with a comment that says MS-13 measures it. React still renders every tile, and every tile is rendered a second time in the measuring layer. |
| `ReaderMap` draws at the reader's width, scaled down, never up | Partly. `MapCanvas` takes the room's width when `mode="reader"`, never above the stored width, but never under `MAP_WIDTH.min` (640). Under 640 it overflows. |
| The phone breakpoint `ReaderMap` uses | `useIsPhone()`: `max-width: 767px`, so below 768 (confirmed). `ReaderMap` gets it as `phone`. |
| The old phone well (420 tall, Prompt 22) | `PhoneMap`, `usePinch`, `phoneLayout`, `PHONE_MAP_HEIGHT`, `PHONE_MAP_ZOOM`, `PHONE_BOX` in `ReaderMap.tsx`, with the `SessionMapPanel` under it. `PhoneBuild.test.tsx` and `ReaderMap.test.tsx` use `phone-map-session`. |
| The direction is gone | `ReaderMap` still passes `readerMapDirection(view.making)` to `SessionMapColumn`, which ignores it when a canvas is given. `readerMapDirection` stays in `making.ts` for MS-15. |
| The editor on a phone | `MapEditor` folds Sources below 1024, but draws the whole editor at any width. Nothing says editing needs 1024. |
| `phoneOrder` | In `mapOrder.ts`. It orders leaves (boxes, and collapsed frames or text boxes) by the reading place of their first tile. |
| `fiftyTiles` | In `mapSandbox.ts`: 50 tiles in 8 sessions and 3 parts. |
| `audit:perf` | `playwright test ... performance`: Web Vitals and CLS, with a network throttle (400kbps, 300ms) put on after the app is up. It has no CPU throttle and no map page, so MS-13 adds `e2e/audit/performance-map.spec.ts` with the same method, and `MS13_CPU` for a CPU throttle. |
| Browser | The audit config expects Playwright's own Chromium build, which isn't here. The pre-installed one is used through `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium`. |

## Before numbers

`fiftyTiles` on `/dev/map-sandbox`, 1440 by 900, network 400kbps and 300ms, dev server. Scroll is 150 px a frame, and the frame is the gap between two `requestAnimationFrame` calls. A 60 Hz screen gives 16.7 ms, so "over 16 ms" is read as "a dropped frame": a gap over 17 ms.

| | 1x CPU (the audit) | 4x CPU |
| --- | --- | --- |
| Editor, canvas first paint after the Map view opens | 626 ms | 4113 ms |
| Reader, canvas first paint | 594 ms | 3523 ms |
| Editor, scroll frame p95 | 16.8 ms | 66.6 ms |
| Reader, scroll frame p95 | 16.7 ms | 33.3 ms |
| Editor, drag start (first move past the slop to the lifted copy) | 258 ms | 986 ms |
| Tiles in the page | 50 of 50 | 50 of 50 |

In the editor the page scrolls, not the canvas, so the scroll figures are the page's.

### The same, on a production bundle

The dev server runs React's development build, which is several times slower than what readers get, and `/dev/map-sandbox` is not in the real bundle. So the "before" and the "after" were also measured on a minified production build with the `/dev` routes switched on (a throwaway Vite config that merges the repo's and defines `import.meta.env.DEV` as true; not committed), served by `vite preview`. Scroll is 60 px a frame down and back (about 150 to 190 frames), and the target is read as no dropped frame at 60 Hz (a gap of 17 ms or under).

| Production bundle, 1x CPU | Before | After | Target |
| --- | --- | --- | --- |
| Editor, canvas first paint | 177 ms | 114 to 151 ms | under 300 |
| Reader, canvas first paint | 128 ms | 76 to 100 ms | under 300 |
| Editor, scroll frame p95 | 16.8 ms (worst 17) | 16.8 ms (worst 33 to 50) | at most 16.7 |
| Reader, scroll frame p95 | 16.7 ms (worst 17) | 16.8 ms (worst 17 to 33) | at most 16.7 |
| Editor, drag start | 66 to 105 ms | 46 to 77 ms (typically about 55) | under 50 |
| Tiles in the page | 50 of 50 | 19 of 50 | |

At 4x CPU, production: first paint 824 ms before and 573 ms after (editor), 656 ms and 346 ms (reader). Scroll p95 at 4x was 16.8 ms before and 117 to 217 ms after: boxes coming near are drawn and measured as the scroll reaches them, which at a quarter of the CPU costs more than a frame. Drag start at 4x was 396 ms before and 235 ms after.

## Plan

- Part 0: this file, and `e2e/audit/performance-map.spec.ts` -> verified by: the before numbers above.
- Part 1: `narrowBox`, `widthChange`, `stepWidth` in `mapGeometry.ts`; a handle on the canvas's right edge with a readout, refusals and keys -> verified by: `mapGeometry.test.ts` (snaps, refuses naming the box), `MapSize.test.tsx` (drag, refusal, Arrow, Home, End, Fit).
- Part 2: `mapView.ts` (what is near, the minimap's rectangles); the canvas scrolls in the Map view; the minimap; far boxes drawn empty and unmeasured; the jump on Sources -> verified by: `mapView.test.ts`, `MapSize.test.tsx` (minimap over 20 tiles, click scrolls, near tiles counted), `map-size.spec.ts` (targets).
- Part 3: the reader at the reader's width, a collapsed box opening, no editing, no placeholders, Fit to screen only when wider -> verified by: `ReaderMap.test.tsx`.
- Part 4: `stackedLayout`, "Uses Prompt 4" and "Happens at the same time as ..." lines, the phone well removed, the editor under 1024 read-only -> verified by: `mapView.test.ts`, `ReaderMap.test.tsx`, `MapSize.test.tsx`.
- Part 5: the tests above, the targets, `npm test`, `npm run lint`, `npx tsc --noEmit`, `npm run audit:perf`.
