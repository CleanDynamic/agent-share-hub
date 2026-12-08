# MV-04 · The same-time line, the bar and the key

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** After MV-03 has merged. Read the README (decision 3), the `lines` measure and `SameTime` in `source/MomentMap.tsx.txt`, `MapBar` and `Legend`. Look at pictures `02-map-desktop-launch.jpg` and `03-tabs-and-same-time.jpg`. Pull main. Branch `mv-04-same-time`. Open one pull request titled `MV-04 same time and the bar`.

## Part 0: plan

The README's audit file and plan.

## Part 1: the same-time line

After layout, measure tiles and boxes (`data-tile-id`, `data-map-box`). For each pair of steps on one row in neighbouring boxes, level within 4px and at least 8px apart, draw in one SVG over the grid: a line from 12px inside the left box's right edge to 12px inside the right box's left edge, 22px below the tiles' top; a 3px dot at each end; a 6px circle in the middle on the background colour, ringed, holding a play triangle. Ink from the canvas (`lineInk`). Opacity 0.9, 0.3 when another step is picked. Re-measure on resize and when tiles open or close. Coordinates divide by the Map's zoom so they hold under `zoom` (MV-05, MV-07).

## Part 2: the bar

Above the Map: Start (plays the build row by row, with Back, Next and Show all while playing, and "At the same time: …" naming the steps of a shared row), Expand all / Collapse all, the hint "Click a tile for its details, double-click to read it", and the key: two outlined tabs "Same colour: made here, used there", and the same-time line drawn small "At the same time". No Thicker lines control. Reduced motion shows each row at once.

## Part 3: picking

Clicking a tile picks it: its tile and the tiles it shares a row or a file with stay, the rest dim. Double-click calls `onRead`. Escape lets go.

## Part 4: check

`npm test` (a test that two level steps in neighbouring boxes get one line and two steps in one box get none), `npm run lint`, `npx tsc --noEmit`. Screenshot the launch fixture whole, and with Start on its third row.
