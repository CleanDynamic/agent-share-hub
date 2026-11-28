# MS-08b before: lines that stay out of the way, and lines the maker can style and label

Run on `ms-08b-lines`, branched from MS-08's branch (`claude/ms-08-moving-5p015x`, pull request #533) with main at `27c3750` (the MS-08b prompt, README Decision 18) merged in. #533 hasn't merged yet, so this prompt's premise ("after MS-08 has merged") isn't met; the pull request is stacked on #533's branch so its diff is only MS-08b, and moves to main when #533 merges.

## Assumptions

| Prompt says | Found |
| --- | --- |
| `mapLines.ts`: `MAP_LINES_COPY`, `MapLine` (`id`, `from`, `to`, `dashed`, `hidden`), `mapLinks(steps, files, layout, results)`, `hiddenCount`, `MapRoute`, `routeLines(geometry, lines, layout)`, `BEND_PENALTY`, `LANE_SPACING` | All there. `MapLine` also has `linkIds`, `sentences`, `label` (its accessible name: the sentences as one text) and `inner`. Because `label` is already the accessible name, the maker's label is read from the style, never from `MapLine.label`. |
| `MapCanvas.tsx` works out `lines` and `routes` from the layout it draws, and draws them with the two-way arrows in one SVG | Yes: `mapLinks` and `routeLines` memoised on the drawn layout and geometry; `Lines` draws polylines, two-way `<line>`s and notes' leaders in one `aria-hidden` SVG with `pointerEvents: none`. |
| MS-08: the lifted copy follows the pointer; the map draws the target's result; places from `allowedDrops` | Yes (`useMoving`). Since MS-08's review, over a blocked place or no place the stored layout is drawn and the lifted box's place is `visibility: hidden`. `routeLines` still routes to its tiles: the bug this prompt opens with, reproduced by `MapLinesEditor.test.tsx` ("lifting S1 … leaves no line ending where S1 was"), which fails: `p1>f2:uses starts at a drawn tile`. |
| MS-07b's drags: split cut, edge, handle | `useShaping` keeps `splitting` and `dragging` in its own state; neither is exposed. Part 2 exposes whether a drag is under way. |
| Line selection doesn't exist yet | Right: nothing selects a line. `useMapEditor.selected` holds node and tile ids, and drops any id the layout doesn't hold. |
| `contrast` in `src/lib/theme/luminance.ts`; MS-05's fill check | Yes; `canvasRecipes.test.ts` checks every fill tint on every preset. Part 5 adds the same for line colours. |
| `MapLayout` per Decision 3 | It has no `lineStyles`, and `twoWay` entries have no `style`. Part 5 adds both. `mapLayoutOf(making)` is given only `making`, so it can't know which links exist; dropping a style whose link no longer exists is done where the build is known (`fromStorage`), and reported. |
| Phones (MS-13) | MS-13 hasn't run: the build page's phone map is still the old session map (`ReaderMap`'s `PhoneMap`). Part 6 adds the words a tile carries on a phone (`lineWords`) and uses them in tile descriptions now; MS-13 draws them. |
| Copy style (MS-12) | Not built. Part 5 builds it for lines. |

## Plan

- Part 0: this file, the shared editor test harness (`mapEditorTestSupport.tsx`) and the failing test -> verified by: `MapLinesEditor.test.tsx` failing.
- Part 1: `routeLines` takes the tiles drawn on screen and skips a line with an end not among them; routes cached by geometry, lines and drawn set -> verified by: `mapLines.test.ts` (lifted box, collapsed box, out-of-range tile, removed tile; every route's ends on drawn slots), `MapLinesEditor.test.tsx`.
- Part 2: the canvas hides lines and two-way arrows touching the moving thing, draws the rest at 40 % with no labels during any drag (moving, split cut, edge, handle); bars and reasons above lines; the copy carries no lines -> verified by: `MapLinesEditor.test.tsx` (lift S1, release, Escape, a gutter drag).
- Part 3: after routing, each crossing line tries the other gutters and keeps a route that removes a crossing for at most 80 px more; inner lines untouched; bundling after -> verified by: `mapLines.test.ts` (timing on `fiftyTiles`, 50 random moves, inner lines).
- Part 4: a line or two-way arrow is selectable (9 px hit stroke, click, Shift adds), drawn 2 px wider in `t.evidence` with its floating bar; L cycles a tile's lines, Enter selects -> verified by: `MapLinesEditor.test.tsx` (selection).
- Part 5: `lineStyles` and two-way `style` stored (Decision 18); the bar (sentence, Label) and ··· (Colour, Thickness, Copy style, Paste style, Reset style); labels placed off boxes, tiles, labels and tabs; six colours at 3:1 on every background; dashes only for `tests` -> verified by: `mapLines.test.ts` (placement), `canvasRecipes.test.ts` (contrast), `mapLayout.test.ts` (read, refuse, round trip), `MapLinesEditor.test.tsx` (bar, undo, save).
- Part 6: the build page draws styles and labels as set; `lineWords` for phones; tile descriptions carry labels -> verified by: `MapCanvas.test.tsx` (reader), `mapLines.test.ts` (`lineWords`).
- Part 7: `npm test`, `npm run lint`, `npx tsc --noEmit`, `npm run audit:contrast`; screenshots mid-drag and after the drop on `/dev/map-sandbox`.
