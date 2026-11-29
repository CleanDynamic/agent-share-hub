# MS-12 before: style and helpers

Run on `claude/ms-12-style-helpers-msksia` (the session's branch; the prompt names `ms-12-style-and-helpers`), from main at `a1203e9` (MS-11 merged in #537).

## Assumptions

| Prompt says | Found |
| --- | --- |
| `MapStyle` (`fill`, `border`, `corners`) and `collapsed` are stored on boxes and regions | Yes, in `mapLayout.ts` (Decision 3), read by `styleOf` and `dressOf`. Nothing sets them yet. |
| The six swatches come from `canvasRecipes` | `MAP_FILLS` (`mapLayout.ts`) lists the six; `fillFor(fill, background)` in `canvasRecipes.ts` gives each one's colour on a background, and `boxStyle` already draws fill, border and corners. A box with no fill is drawn grey (`DEFAULT_FILL`). |
| The floating bar gets a style group, Copy style, Paste style and Collapse | README Decision 16 puts every control a later prompt adds to "the floating bar" in its ··· menu instead. So Fill, Border, Corners, Copy style, Paste style and Collapse are ··· items, each set as radio items (`MoreItem.checked`). The menu gains group headings and a swatch beside a fill's name. |
| The toolbar's Background opens a small menu | The toolbar has no Background yet. A menu (`@radix-ui/react-dropdown-menu`) would take the hex field's keys for typeahead, so it is a popover (`@radix-ui/react-popover`, already a dependency, as `ToolPicker` uses it). |
| The app's existing hex normaliser | `normaliseHex` in `src/lib/theme/partColour.ts`: `#RGB`, `RGB`, `#RRGGBB` or `RRGGBB` to `#RRGGBB`. |
| `inkFor` flips on a light background (MS-05) | Yes: `luminance > 0.35` takes noon's ink, else dusk's. `canvasRecipes.test.ts` checks every fill on every preset (tile text 4.5:1, titles 3:1); that check moves into `canvasReadable(background)` so the hex field and the test share it. |
| Readers see the same background | `ReaderMap.tsx` draws `MapCanvas` with the stored layout, whose `background` and `dotGrid` the canvas already paints. |
| Numbers already work (MS-06) | `badgeOf` in `MapCanvas.tsx`: Session `S<n>·<position>`, Part `<workstreamMark>·S<n>·<position>`. An agent's children ("50.1") are drawn by `InnerCard` in `BuildList.tsx` with `step.number` in every scheme: they don't follow the scheme. |
| `orderRefusal` | `mapOrder.ts`. `mapOrder.ts` imports `mapLayout.ts` at run time, so `tidy` in `mapLayout.ts` can't import it back: it takes the check as a function (`help.refusal`), which the editor builds from `orderRefusal` (through `editor.check`). |
| `linkGutters` and bends | Routes come from `routeLines` (`mapLines.ts`, which also imports `mapLayout.ts`); `tidy` takes a `bends(layout, link)` function for the same reason. |
| Geometry gives collapsed boxes one line and neighbours the height | `geometryOf` draws a collapsed box or region as its head's height only and lays nothing out inside; `drawnFrames` walks nothing inside a collapsed region. `MapCanvas` doesn't draw the collapsed line yet; its measure returns the box's full head. |
| Ranges use an en dash | The app does: `readerSteps.ts` ("steps 4–5"), `BreakageView.tsx`. `SessionMapPanel.tsx` writes "Stages 1 to 3". The map follows the en dash. |
| Map options (the head menu) | `MapOptionsMenu` in `SessionMap.tsx` (Show on build page, Remove map), fed by `MapControls` from `SandboxPage.tsx`. |
| `startFromBuild` | `mapStart.ts`, ids made from the build's keys (`m-box-<key>`, `m-session-<key>`, `m-part-<key>`, `m-result-<id>`). |

## Plan

- Part 0: this file -> verified by: reading it against the code.
- Part 1: `setStyle` in `mapLayout.ts`; the ··· menu's Fill (six radio swatches named "Green fill"), Border, Corners, Copy style and Paste style (one undo step for every selected box) -> verified by: `mapLayout.test.ts` (setStyle), `MapStyle.test.tsx` (fill, border and corners save and draw; paste across three boxes is one undo step).
- Part 2: `canvasReadable` in `canvasRecipes.ts`; the toolbar's Background popover (four named swatches, a hex field through `normaliseHex`, Dot grid) -> verified by: `canvasRecipes.test.ts` (every fill on every preset and on accepted custom colours; a refused colour), `MapStyle.test.tsx` (preset, hex accepted, hex refused, dot grid; the reader's canvas paints it).
- Part 3: `mapNumbers` in `mapStart.ts`, the canvas reading it, and an agent's children following the scheme ("S8·5.1") -> verified by: `mapStart.test.ts` on `fiftyTiles` in every scheme.
- Part 4: `tidy` in `mapLayout.ts`; the toolbar's Tidy with its preview, Apply and Cancel -> verified by: `mapLayout.test.ts` (each rule, order never changed, skipped steps, the count), `MapStyle.test.tsx` (preview, Apply is one step, Nothing to tidy).
- Part 5: `setCollapsed`, `collapseAll`, `openAll`; the collapsed line (title, "4–6", "3 tiles"); Collapse and Open in the ··· menu, Collapse all boxes and Open all on the toolbar; a reader's disclosure -> verified by: `mapLayout.test.ts`, `MapStyle.test.tsx` (collapse, open, neighbours take the height), `MapCanvas.test.tsx` (a reader opens one with no write).
- Part 6: `restartFromBuild` in `mapStart.ts`; Map options' Start from the build, its question and one undo step -> verified by: `mapStart.test.ts` (notes, styles, explanations, outlines kept), `MapStyle.test.tsx` (asks, applies, undo restores).
- Part 7: the tests above, `npm test`, `npm run lint`, `npx tsc --noEmit`, `npm run audit:contrast`.
