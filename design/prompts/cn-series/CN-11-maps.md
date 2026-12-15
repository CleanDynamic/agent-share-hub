# CN-11: maps and lists share one selection

Look at `page/map-proposed.jpg`. Pull request title: **CN-11 one selection across views**. Branch `cn-11-maps`.

## Part 0

Plan file `design/audits/cn/cn-11-before.md`. List how each view holds its selection:

- the build page's List and Map (`readerSelection.tsx`, `ReaderMap.tsx`);
- the composer's List and Map;
- the map visualiser (`MomentMap.tsx`).

## Addition

**H33. One selection.**
- What it is: selecting a tile on any map writes the piece's address (`#node-<id>`). Switching to List, opening the window or reloading keeps that piece selected and in view. Details at 1024 and up show it.
- Host: none new: the existing selection ring and Details panel.
- Fit: when the map scrolls a selected tile into view, it leaves the same top margin as the List.

## Fit

Film the connected fixture:

1. select Step 4 on the Map;
2. switch to List;
3. reload;

each at 1440 and 390. Report the F table.
