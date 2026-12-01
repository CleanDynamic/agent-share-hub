# CS-02 · The build page draws the composer's List

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** After CS-01 has merged. Read the README (Decision 1), `CONNECTIVITY.md` sections 4b and 8, and inventory tables 1 and 3. Look at `01-build-page-list.png`, `page-list.png`, `02-build-page-map.png` and `09-build-page-widths.png`. Pull main. Branch `cs-02-build-page-list`. Open one pull request titled `CS-02 build page list`.

A reader sees the build exactly as the builder laid it out in the composer: parts, sessions, colours, every kind of tile, read-only.

## Part 0: plan

The README's audit file and plan. List what `BuildSteps.tsx` draws today in its List (its `StepsList`, session heads, the "Paste in" panels, the Result) and what each piece does, so nothing a reader relies on is lost. Anything the composer's List has no place for (for example "Before you send it") moves into the step's window in CS-04: list it.

## Part 1: `BuildList` read-only

`BuildList` can already be drawn with no maker callbacks (`StepTile.tsx` does it for one tile). Add a read-only mode for the whole List, as a prop (`reader`) or a context, whichever matches the code:

- No drag handles, no reorder, no colour buttons, no rename, no Add session or Add part rows, no "Add a prompt to this session" box, no suggestions to Accept or Dismiss.
- Part heads (`WorkstreamHead`) and session heads (`SessionHead`) keep their fold, their colour, their count and their date, with no maker controls (their files already say a reader's head is drawn without `ops`).
- Tiles keep their kind lines, titles, the notepad layer (CS-01), Response, Uses chips, titled box rows, code wells, check status, tool facts, footers and the builder's colours.
- The tile's `···` stays (CS-05 fills it). Until CS-05, it holds Copy only, so a reader can still copy a prompt as they can today.
- Selection works as in the composer: click selects (accent green ring, filled badge), double click or Enter opens the step's window (CS-04).

## Part 2: the build page uses it

In `BuildSteps.tsx`, the List side of the existing `Segmented` List | Map switch renders `BuildList` in read-only mode with the build's steps, groups, `making` (parts and colours, through `listPartsOf` and `GroupLabelsProvider` as the composer does) and results. The Map side stays `ReaderMap` (shown when `readerSeesMap(making)`), which already draws `StepTile`.

Above the List: the build summary line ("4 sessions · 9 steps · 1 file", from the facts the page already has) with the switch at its right, as `01-build-page-list.png` draws it.

Keep what the page links to: `#node-<id>` still selects and scrolls to the step (inventory table 5).

## Part 3: titled boxes open the notepad

A titled box row on a tile (`BoxRow`, Synth 09) opens the read-only `Notepad` on the build page: the field's name in green, the box's title, the text, the count and Copy, sized to the text, as `page-notepad.png` shows. `BuildSteps.tsx` already imports `Notepad` for titled boxes: reuse that wiring.

## Part 4: what moved

Every piece of the old List that has no place on a tile is listed in the report with where CS-04 puts it in the step's window. Remove the old List's components only when nothing else uses them; otherwise list them under `Dead code seen`.

## Part 5: widths

Follow README Decision 7, reading the tier the page already reads (`BETWEEN`, `useMinWidth`, `useIsPhone`):

- **1280 and up, and 1024 to 1279:** the List and the Details panel. A click selects and Details follows; Enter, a double click or "Open Step 4" in Details opens the window.
- **768 to 1023:** one column. Details is not drawn. A click or Enter on a step opens its window straight away; closing returns focus to the same tile.
- **Under 768:** `BuildList`'s phone tiles (number, kind and `···` on one line, the title under it, the key text on the notepad layer cut to one line). A tap opens the window as its phone sheet. The post group is folded.

Tests: at each tier, which control opens the window and whether Details is drawn.

## Part 6: check

Add `?shot=page` to the dev page (title block stand-in, the List, the Details panel). Playwright: open a build, see parts and sessions, select a step, open it with Enter, switch to Map and back. `npm test`, `npm run lint`, `npx tsc --noEmit`. Screenshots in both themes at 1440, 1180, 900 and 390 wide, compared with `09-build-page-widths.png`.
