# WD-04: Inputs and Outputs carried from the tile

Read `design/prompts/wd-series/README.md` (Decisions 6 and 7), `design/prompts/mv-series/README.md` (Decision 4, files are tabs) and the MV-03 code first. Look at `design/reference/step-windows/proposed/prompt-reader-with-tile.png`: the tile's three top tabs and one bottom tab are the window's Inputs and Outputs, in the same colours and order.

Pull request title: **WD-04 windows carry their tile's tabs**. Branch `wd-04-inputs-and-outputs`.

## Part 0

Plan file `design/audits/wd/wd-04-before.md`: every section in every window that names other pieces today, with its label and where it reads from: "Output of n" rows (audit B-02, found in 8 windows), Uses, Used by (`usedByOf` in `tileSections.ts`, `usedBy` in `readerSteps.ts`), Makes, Attached (`AttachedSection.tsx`), Sent with it, Part of (`SentWithSection`, `PartOfSection` in `PartWindow.tsx`), Goes into. Say for each whether the tile's tabs already carry the same pieces, and where they don't, why.

## Part 1: one reader of a step's ins and outs

`edgeStack.ts` (or the function MV-03 placed beside it) returns, for a step, its top tabs and its bottom tabs: the file, its colour, the step that made it and the steps that take it in. Make that the one function every window and every tile reads. Where a window today reads `usedBy`, `goesInto` or an attachment list to name a piece, it reads this instead. Where Part 0 found a piece the tabs don't carry (a dataset sent with a prompt is a tile in the group, not a file passed between steps), add it to the same function so the tile shows it as a tab and the window as a row, and say so in the report.

## Part 2: the sections

- **Inputs · n**, directly under the header. One row per top tab, in the tab's order: the tab at 20px high and 12px mono in its colour, then `1.2 · Dataset` at meta size under it, and "sent with the prompt" where it was sent with it. A reader's row opens that piece (its window, or at 1024 and up selects it in Details) and ends in a chevron. A builder's row ends in Remove. A builder's section head has "Add an input" on the right.
- **Outputs · n**, after the window's own content. One row per bottom tab: the tab, then "Used in Steps 2 and 5" (MV's `stepsNote`), or "Made here" when nothing takes it in.
- Delete the sections Part 0 listed. The words Output of, Uses, Used by, Makes, Attached and Goes into leave every window and every `*_COPY` they were in. "Sent with it" and "Part of Step n" stay where SW put them only if Inputs doesn't already say the same; say which you kept.
- The body's order everywhere: Inputs, content, Outputs, Facts, More details (Decision 6).

## Part 3: hover and focus agree

Pointing at or focusing a row in a window outlines the matching tab on the tile behind the window when the tile is in view (the composer's List, the build page at 1024 and up), and pointing at a tab on a tile outlines its row in an open window. Use the existing focus ring token; no new motion.

## Part 4: compare and check

Film the WD fixture's Step 1 and its dataset at 1440, 1180, 900 and 390 in both themes into `design/audits/wd/wd-04/`, each window beside its tile, beside `proposed/prompt-reader-with-tile.png`. Run A-06, A-12 and A-13. Tests: for every step in the fixture, the window's Inputs equal the tile's top tabs and its Outputs equal the bottom tabs, in order and colour; no window contains the text "Output of".
