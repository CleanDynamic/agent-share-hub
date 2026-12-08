# MV-06 · The build page draws the Map

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** After MV-05 has merged. Read `source/BuildSteps.diff.txt` (only the `MomentMap` branch) and `design/prompts/bp-series/BP-07-map-and-details.md`, which put Details beside the Map. Pull main. Branch `mv-06-build-page`. Open one pull request titled `MV-06 the Map on the build page`.

## Part 0: plan

The README's audit file and plan. List what `ReaderMap` does today that `MomentMap` doesn't, from inventory table 1.

## Part 1: the switch

In `BuildSteps.tsx`, the List | Map switch draws `MomentMap` for every build (placement falls back to session order where `map_moments` is missing, MV-01), with `phone`, and `onRead` opening the step's window as the List does. Keep `ReaderMap` only where a build has no sessions to place; report how many fixtures or seeded builds hit that.

## Part 2: Details beside the Map

BP-07 made the side column Details alone while the Map shows, filled by a click on a tile, with a double click opening the step's window, and lit tiles from What you need. Keep all of it working with `MomentMap`: a click on a tile selects it through BP's shared selection, a double click calls `onRead`, and What you need's picks light `MomentMap`'s tiles as they lit the old Map's. Where BP built it differently from `source/readerSelection.diff.txt`, BP wins.

## Part 3: tests

The build page opens on the List; Map draws `MomentMap`; picking a tile shows its Details; double-click opens its window; switching back to the List keeps the selection.

## Part 4: check

`npm test`, `npm run lint`, `npx tsc --noEmit`. Playwright: open each fixture's build page, switch to Map, pick a tile, at 1440 and 390.
