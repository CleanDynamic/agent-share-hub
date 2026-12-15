# LC-07: the maps

Read R6. Look at `p1-map`, `p2-map`, `m1-mv`, `m2-mv` and `m3-mv`. Pull request title: **LC-07 maps say each thing once**. Branch `lc-07-maps`.

## Part 0

Film the composer's Map lens with the WD fixture, which has no reference picture. List its repeats in `design/audits/lc/lc-07-before.md` the same way LC-00 did.

## Part 1: one rule set

The build page's map (`ReaderMap.tsx`), the composer's map (`MapCanvas.tsx`, `MapEditor.tsx`) and the map visualiser (`MomentMap.tsx`) provide `SaidAboveContext` from their session boxes. LC-02 to LC-04 then apply on their own. Check each removal there against R2: a map draws less than the List, so more lines stay. For example, "8 lines" and "Last used" stay on the build page map, where no code or since line is drawn.

## Part 2: lay out again

Tile heights on the maps come from measured content, not from fixed rows. After LC-02 to LC-04, measure again and lay the map out again, so no tile keeps the gap left by a removed line. Connectors are drawn again from the new positions. In the map visualiser, a connector from an output is drawn in its colour (LC-03). "Used in …" sits at the top right of an output's tile and never makes the tile taller.

## Part 3: compare and check

Film all five pairs and the composer's map into `design/audits/lc/lc-07/`, at 1440 and 390 in both themes. Tests:

- after a removal, a tile's height equals its content height;
- every connector starts and ends on a tile edge;
- each output's connector colour equals its tag colour.
