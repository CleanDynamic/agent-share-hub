# BP-07 before

Checked against `main` at `09d21ad`, after BP-06.

## Assumptions

| Premise | Found |
| --- | --- |
| `MapCanvas` has a reader mode where a tile press calls `onOpenTile` | True: `click` is `reader ? onOpenTile : onSelect`, handed to every tile as its `onSelect`. |
| A map tile can be double clicked | Nothing of its own: the map's `StepTile` passes no `onOpenPrompt` and no `reader`, so the card's `onDoubleClick` is empty. The `li` holding the tile can take the bubbled double click. |
| Enter on a map tile does what a click does | Only for kinds whose card selects on Enter. A prompt card's Enter calls `onOpenPrompt`, which the map leaves empty, so Enter on a prompt did nothing. The `li` takes Enter from the card so that every kind picks. |
| `ReaderMap` knows the width | True: it reads `useMinWidth(BETWEEN.stack)` (1024) already. |
| `revealStep(id)` exists in `StepsList` (BP-06) | True. It opens the part and the session and then looks for the card for 30 frames; on the Map there is no List card, so the scroll and ring wait for the List (kept as a pending id). |
| The Map's selection ring is `selected` | True (`SELECTION_RING` on the `li`, by id). |
| The lens (List or Map) is known to the side column | False: it is `useStepsList`'s local state. The shared selection gains `mapShown`, which `StepsList` reports. |
| The side column can stick under the header, from `chromeSize.ts` | True: `HEADER_HEIGHT` / `HEADER_COMPACT_HEIGHT` (88 at the top, 56 once scrolled, `useHeaderCompact`), `PANEL_GUTTER` below it. `panelColumns` aligns tracks to `start`, so `position: sticky` holds. |
| BP-06's light reaches Map tiles | True: `pickLightCss` rings `[data-node-id]`, which the map's cards carry (`useCardRef`); every map tile's `li` also carries `data-tile-id`. |

## Plan

- Part 1: `MapCanvas.onPickTile` (click, Space and Enter pick, double click opens); `ReaderMap` passes it at 1024 and up; the map's ring shows the picked step; a pick on the Map opens its part and session and is revealed when the List shows; the hint from `MAP_HINT_COPY` -> verified by: `bp07.map.test.tsx` (click fills Details without a window, double click opens, Enter picks, under 1024 a click opens, the hint).
- Part 2: `mapShown` in the shared selection; the side column is Details alone and named Details with the Map, What you need with the List; sticky under the header; Open Step n opens the window -> verified by: `bp07.map.test.tsx` (the side column with the Map and the List, its sticky top, Open Step n, lit tiles on the Map).
- Part 3: film desk-07 and desk-08 at 1440 and 1180 in both themes and the Map at 900 and 390 into `design/audits/bp/bp-07/` -> verified by: `e2e/build-page/bp-07.spec.ts`, `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`.
