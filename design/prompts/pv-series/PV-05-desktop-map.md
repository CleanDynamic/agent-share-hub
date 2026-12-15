# PV-05: the live Map in the desktop viewer

Branch `pv-05-desktop-map`. Pull request title: **PV-05 the live Map in the desktop viewer**.

README Decision 4.

## Part 0

Plan file. Record:
- `BuildSteps.tsx`'s Map card: Start, Expand all, the legend line, and `MomentMap` and `ReaderMap`;
- what selection does (the Details column);
- what a double-click opens (the step window) and its z-index against the viewer's;
- what the Map reads from the page (`ReaderSelectionProvider` and the like).

## Part 1: the Map item

The last item is the build page's Map card itself, as a component:
- **What it holds:** Start, Expand all, the legend line and the Map.
- **Where it sits:** in the stage with 48 at the sides, 72 at the top and 32 at the bottom, on the card surface with the card radius, scrolling inside.
- **Panel:** its caption is the build head line; the action bar and comments are as for a picture.

## Part 2: everything works

Inside the viewer:
- **The controls:** Start, Expand all and Collapse all work.
- **Selecting:** selecting a tile rings it, as `pictures/desktop-6-expand-all.jpg` and `desktop-7-step-window.jpg` show.
- **Windows:** double-clicking a tile opens the step's window above the viewer (`desktop-7-step-window.jpg`). Escape closes the window first, then the viewer.

The Map's own keyboard keeps working. The viewer's Left and Right do not steal arrow keys while focus is inside the Map.

There is no Details column inside the viewer: the step window is how a tile is read here. If Part 0 finds selection needs the Details column to show anything, record it under Questions and keep the ring only.

## Checks

- **Playwright:** the walk scrolls the Map, presses Expand all, selects Desk voice, double-clicks it, sees its window, presses Escape twice.
- **Pictures:** frames beside `desktop-4-map.jpg` to `desktop-7-step-window.jpg`.
- **Unit tests:** focus and keys inside the Map; the window above the viewer.
