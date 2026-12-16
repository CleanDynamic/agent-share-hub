# PV-03 before: the Map in the phone viewer

PV-02 on top (`dd94dc1`).

## Assumptions

- **How the phone build page draws its Map today.** `BuildSteps.tsx:1044`: `MomentMap` (`placesSessions(view)`) or `ReaderMap`, given `view` (`BuildStepsView`), loaded lazily. A phone gets `MomentMap phone`: the desktop Map laid out at its desktop width and shrunk to the frame's width with CSS `zoom` (MV-05); its bar on a phone is Start and Expand all.
- **What the Map needs.** `MomentMap`: `view`, `phone`, `onRead(id)`, optional `onPick`, `clickReads` (a click reads the step). `ReaderMap`: `view`, `announce`, `onRead`, `onPick`, `phone`, `selected`. The view is `stepsView` in `BuildPage.tsx:1095`, built from `reader` (`readerViewOf`).
- **How a step's phone sheet opens from it.** The List owns the windows: `BuildSteps.openStep` opens `FullPromptWindow` (a prompt; z-layer `promptWindow` 61, above the viewer's 60) or a part window. `ReaderSelection.requestOpen(id)` is "Open Step 4" in Details and reaches `openStep`. The viewer's Map calls it.
- **Not found as the prompt says.** On a phone the page's sections are swapped in place (`PhoneBuild`), so `BuildSteps` is not mounted while another section shows; then `requestOpen` has nothing to answer it (see the report).

## Plan

- Part 1: the Map item -> verified by: `pv03.phoneMap.test.tsx` (the item holds the page's own Map, its caption is the head line, fitted by the recipe's side); the walk's frame `07-map`.
- Part 2: touch on the Map (`MapTouch`) -> verified by: the pinch unit test; the walk zooms by two real touch points, taps a tile, closes its window and finds the viewer.
- The end: the walk's `08-end`.
