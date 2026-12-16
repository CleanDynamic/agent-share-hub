# WD-09 checks

Pictures: `design/audits/wd/wd-09/tile-<dusk|exhibition>-<1440|1180|900|390>.png`, the fixture's Step 1 group on the List, beside `design/reference/step-windows/proposed/dataset-tile.png`. Filmed by `e2e/wd/film-dataset-tile.spec.ts`.

Not filmed: the Map (the one body is shared, covered by tests), a quote of the dataset in a comment, and the bottom tab; WD-04's tabs are unchanged.

Differences from the reference: the picture counts "240 tickets"; the tile says "240 rows", as the window's Structure line does, because no unit is stored. Description is one line, cut from the end, as drawn.

| Check | Result | Note |
|---|---|---|
| Tile line 2 equals the window's Structure line | Holds | Both read `structureLineOf` |
| Access on the tile equals the window's Access | Holds | Public with terms reads "Public · CC BY 4.0" on the tile only, as the prompt says |
| Old dataset shows description and format, no access | Holds | tests in `BuildList.sources.test.tsx` and `wd09.dataset.test.ts` |
| Download and Copy never carry a private sample | Holds | `wd09.dataset.test.ts` |
