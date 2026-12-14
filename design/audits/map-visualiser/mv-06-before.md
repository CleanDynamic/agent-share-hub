# MV-06 before

Checked against `main` at `7ea79c8` (MV-05 merged, #607).

## Assumptions

| Premise | Found |
| --- | --- |
| MV-05 has merged | True: `MomentMap` lays the phone's Map out at `deskWidth` (1120) and zooms it to fit. |
| `BuildSteps.tsx` draws the List and Map switch | True: `StepsList` draws `ReaderMap` (lazy) when `lens === "map" && view.mapAvailable`, with `onRead={openStep}`, `onPick={pickOnMap}`, `phone`, `selected={mapSelected}`. |
| Placement falls back to session order where `map_moments` is missing (MV-01) | True: `placeSteps` places a step with no stored moment on the row after the step before it in its session. |
| BP's shared selection | `readerSelection.tsx`: `selectedId`, `select`, `request`, `requestOpen`, `pick`, `setPick`, `mapShown`, `setMapShown`. The source's `mapOpen` / `setMapOpen` are main's `mapShown` / `setMapShown` (BP wins). |
| `MomentMap` already reads the shared selection | True (MV-04): a click on a tile calls `shared.select`, and the Map dims everything off the picked step's row and files. A double click and Enter on the card call `onRead`. |
| BP-07: at 1024 and up a click picks, a double click reads; under 1024 a click reads | True in `ReaderMap` (`onPickTile` passed only where Details is drawn) and `StepsList` (`detailsShown = !phone && tier !== "stacked"`, the hint from `MAP_HINT_COPY`). `MomentMap` has no way to read on a click: it always picks. MV-06 gives it one (`clickReads`), so BP's rule holds. |
| What you need's picks light the Map's tiles | `PickLight` rings `[data-node-id=…]`, which every `StepTile` card carries, so `MomentMap`'s tiles light with no change. |
| Picking on the Map opens the step in the List afterwards | `pickOnMap` selects, opens the step's part and session, and reveals it once the List shows. `MomentMap` needs to tell the page about a pick (`onPick`). |
| Which builds have no sessions to place | `mapAvailable` (`readerViewOf`) needs two or more shown session groups, so every build offered the Map has sessions to place. The fallback to `ReaderMap` keeps for a view with no session groups (dev fixtures that set `mapAvailable` by hand). Counted in Part 1. |
| Branch `mv-06-build-page` | This session must work on `claude/lucid-ptolemy-to9y4n`; the work goes there. |

## What `ReaderMap` does that `MomentMap` doesn't (inventory table 1)

- The composer's session column head (`SessionMapColumn`) over the canvas at 768 and up.
- The maker's stored `map_layout` (regions, boxes by proportion), or `startFromBuild`; Fit to screen when wider than the column.
- Below 768, the stack (`MapStack`): boxes in reading order, each tile saying in words what it uses.
- Result tiles (`view.results`) and what each session built (`view.built`, SW-05a) drawn on the Map.
- Collapsed boxes a reader can open, and the hidden-links line.
- An address's selection (`#node-`, `#session-`, `#part-`: `selectedOnMap(view.focus)`) drawn with the Map's ring, and `start.selected` bringing a session's first box into view on the stack.
- `onPickTile` only at 1024 and up, so a click reads under 1024 (BP-07).

## Plan

- Part 1: `StepsList` draws `MomentMap` (with `phone`, `onRead={openStep}`) for every build offered the Map whose view has session groups, and `ReaderMap` otherwise; the fixtures and seeded builds counted -> verified by: `mv06.buildPage.test.tsx` (Map draws `[data-moment-map]`, not `reader-map`), a count over `src/dev/fixtures` and `e2e/fixtures/map-visualiser`.
- Part 2: `MomentMap` gains `onPick` (told about a pick, so the page reveals it in the List) and `clickReads` (a click reads, under 1024 and on a phone); `StepsList` passes `onPick={pickOnMap}` where Details is drawn and `clickReads` where it isn't -> verified by: `mv06.buildPage.test.tsx`, `bp07.map.test.tsx` moved to `MomentMap`'s tiles.
- Part 3: tests: the page opens on the List; Map draws `MomentMap`; a click shows Details; a double click opens the window; back to the List keeps the selection; What you need's pick lights a Map tile -> verified by: `mv06.buildPage.test.tsx`.
- Part 4: `npm test`, `npm run lint`, `npx tsc --noEmit`; Playwright `e2e/map-visualiser/mv-06.spec.ts`: each fixture's build page, Map, pick a tile, at 1440 and 390, screenshots into `design/audits/map-visualiser/mv-06/`.
