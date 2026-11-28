# MS-08 before: moving boxes and tiles

Run on `claude/ms-08-moving-5p015x` (the session's branch; the prompt names `ms-08-moving`), from main at `f5e0dec` (MS-07b merged in #532).

## Assumptions

| Prompt says | Found |
| --- | --- |
| MS-03: `allowedDrops(layout, measure, facts, moving)` returns every candidate with `allowed`, `reason` and `result` | Yes, in `mapOrder.ts`. A box gets four edges and a swap per other box. A tile gets `into` for every box of its own session and four edges per box (the tile split out of its box with `splitBox`, then `insertNode`). Boxes of other sessions are left out of a tile's list altogether, not listed as refused, and MS-03's test asserts that ("offers a tile every box of its session"). An unplaced tile gets nothing. |
| `allowedTileSlots`, `orderRefusal` | Both there. `allowedTileSlots` is MS-10's. |
| MS-03's sentences, e.g. "Ship comes after Route", "Tile 7 uses tile 3, so S3 can't sit above S1." | The code's sentences are "Agent 7 uses Prompt 3, so it can't come before it." and "Check 6 comes after Code 5 in Session 2." The prompt says to use MS-03's sentences, so those are shown. |
| "Prompt 4 is in Session 2. This box holds Session 1." | `MAP_LAYOUT_COPY.otherSession`, returned by `moveTile` and `placeTile` for a box of another session. |
| "Remove the box instead" | `MAP_LAYOUT_COPY.lastTile`, returned by `moveTile` and `splitBox` for the last tile of a box. |
| MS-01: `insertNode`, `swapNodes`, `moveTile`, `placeTile`, `splitBox` with `newTiles` | All there. `splitBox(layout, box, dir, at, newTiles, options)` takes tiles out of wherever they are; an unplaced tile is simply put in the new half. |
| MS-07b: one layout on screen (the preview drawn in place), the bar and ··· table, readouts, containers that never repeat | Yes. `MapEditor` draws `editor.preview ?? layout`; `useMapEditor` keeps the stored layout's `geometry` while a preview is drawn, and `measure` is the canvas's. |
| The composer's lifted-tile shadow | `heldShadow(dusk)` in `listNest.tsx`, the List's held copy. Reused for the lifted box. |
| `@dnd-kit/core` is a dependency | Yes, and the page already wraps Sources and the List in one `DndContext` (`ComposeDnd`). |

### dnd-kit or plain pointer events

Plain pointer events. The places come from `allowedDrops` and are judged against the canvas's own geometry, so dnd-kit would contribute only its sensors, and its droppables' measured rectangles would be wrong the moment the canvas draws a drop's result in place (every box moves). The map is also drawn inside the page's own `DndContext`; a second context for the canvas would nest inside it. The shaping tools (MS-07) already drag with plain pointer events, so the canvas keeps one way of dragging. The map's "On the map" column is the editor's own (`MapSources`), not the composer's `SourcesPanel`, so no drag needs to cross into dnd-kit.

## Plan

- Part 0: this file -> verified by: reading it against the code.
- Part 1: `useMoving` (`MapMoving.tsx`): a press on a box's head that moves 4 px lifts a copy (`aria-hidden`, no ids, `heldShadow`); `allowedDrops` once at the start; allowed edges near the pointer as 4 px `t.evidence` bars, allowed swaps as a dashed outline; the nearest allowed place is the target and its result is the preview; a refused place is dimmed and says its reason after 600 ms of rest; release applies with a sentence, else nothing changes -> verified by: `MapMoving.test.tsx` (box drags on `supportInbox`).
- Part 2: a release over a box whose swap is allowed swaps them; S3 is never offered to S1 and says why on rest -> verified by: `MapMoving.test.tsx` (swap).
- Part 3: a tile's places (boxes of its session, box edges), other sessions' boxes refused with `otherSession` on rest, the last tile doesn't lift; a tile row from "On the map" dragged onto the canvas, with the right or bottom quarter of a box of its session splitting it (`sourceDrops` in `mapOrder.ts`) -> verified by: `mapOrder.test.ts` (`sourceDrops`), `MapMoving.test.tsx` (tile drags, from Sources).
- Part 4: M picks up the selected box or tile; arrows step through allowed places in reading order, drawing each result; a blocked place skipped is announced once; Enter drops, Escape puts it back; one undo step -> verified by: `MapMoving.test.tsx` (keyboard).
- Part 5: the tests above, 200 random allowed drops on `fiftyTiles` (`mapOrder.test.ts`), drag start on `fiftyTiles` timed and reported; `npm test`, `npm run lint`, `npx tsc --noEmit`.
