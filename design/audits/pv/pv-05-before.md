# PV-05 before: the live Map in the desktop viewer

PV-04 on top (same branch).

## Assumptions

- **`BuildSteps.tsx`'s Map card.** With the Map shown, `StepsList` draws `MomentMap` (where `placesSessions(view)`) or `ReaderMap`. `MomentMap` draws its own bar (`MapBar`): Start (then Back, Next, Stop while it plays), Expand all / Collapse all, the hint ("Click a tile to read it" when a click reads, else the pick hint) and the legend line (same colour: made here, used there; at the same time). The page's own Expand all for the List sits outside the Map. So the Map card the viewer holds is `MomentMap` itself, which PV-03's `ViewerMap` already draws; PV-05 puts it on the card surface in the stage.
- **What selection does.** `MomentMap` picks through the shared selection (`useSharedSelection().select`): the tile is rung (`selected`), the steps on its row and the steps it shares files with stay lit and the rest dim. On the page, Details beside the Map shows the picked step (`ReaderDetails`). With `clickReads` a click reads the step instead of picking it; PV-03 passed `clickReads` for the phone, where a tap opens the step.
- **What a double-click opens.** `MapTile`'s `onDoubleClick` calls `onRead`, which in the viewer is `requestOpen(id)`; `BuildSteps.openStep` answers it: a prompt opens `FullPromptWindow` (a Radix dialog at `LAYER.promptWindow`, 61), any other step its part window. The viewer is at 60, so the window opens above it. Radix closes the topmost layer on Escape, so Escape closes the window first and the viewer second.
- **What the Map reads from the page.** `ReaderSelectionProvider` (shared selection and `requestOpen`), the page's theme (`useResolvedTheme`), the reader view (`BuildStepsView`). The viewer is rendered through a portal inside `PostGroup`, which sits inside `DesktopBuild`'s `ReaderSelectionProvider`, so the contexts reach it.
- **Details in the viewer.** The prompt says there is none. Selection needs nothing from Details to ring the tile, so the ring alone is kept; selecting also selects on the page behind (the shared selection), which is what the page's own Map does.

## Plan

- Part 0: this file.
- Part 1: the Map item: `MomentMap` on the card surface (`t.surface`, `r.card`), in the stage at 48 / 72 / 32, scrolling inside; the panel's caption is the head line -> verified by: `pv05.desktopMap.test.tsx` (the card's place from the recipe); the walk's `map` frame.
- Part 2: a click selects (no `clickReads` on desktop), a double-click opens the step's window above the viewer, Escape closes the window then the viewer; Left and Right are the Map's while focus is inside it -> verified by: the unit tests (keys inside the Map; the window's layer above the viewer's); the walk (scroll, Expand all, select Desk voice, double-click, window, Escape twice).
