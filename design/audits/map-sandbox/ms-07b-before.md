# MS-07b before: fewer controls, heights from contents, one layout on screen

Run on `claude/ms-07b-simplify-7iuk6u` (the session's branch; the prompt names `ms-07b-simplify`), from main at `f41aa38` (MS-07 merged in #531, then the MS-07b prompt itself).

## Assumptions

| Prompt says | Found |
| --- | --- |
| `mapShaping.ts` holds `MAP_SHAPING_COPY`, `splitAt`, `stepCut`, `mergeOf`, `edgeChain`, `altAllowed`, `snapEdge`, `moveEdges`, `BoxSide`, `sideEdge`, `keyMove`, `spanOf`, `evenOutOf`, `matchOf(…, axis)` | All there, with `splitShort`, `snapIgnore`, `edgeAt`, `sameTree`, and the private `drawnHeights` (Even out in a column and Match height). |
| `MapShaping.tsx`: `useShaping` draws the edges, eight handles, the split layer and the `Readout` ("534 px · 370 px, 584 px") | Yes. The handles come from `sideEdge` on four sides, a corner where both its sides can move. |
| `useMapEditor.ts` keeps `preview`; `MapCanvas.tsx` draws it at 60% over the real layout | Yes: `MapCanvas`'s `preview` prop and its `Preview` component, `PREVIEW.opacity` in `canvasRecipes.ts`. The editor's `geometry` is only the geometry of the layout it holds (`drawn.layout === layout`), so drawing the preview in place needs the canvas to keep reporting the stored layout's geometry, or the bar and the shaping layer vanish during a preview. Part 1 keeps the stored geometry and reports the drawn one separately. |
| Keys: Ctrl or Cmd with the arrows; Shift for the left and top edges; Shift+↓ on a top edge trades with the box above | Yes (`useShaping.onKey`, `keyMove`, `sideEdge`). |
| `mapGeometry.ts` gives each box's content height; `moveEdge` accepts the edge under the last box of a `down` split | Yes: `geometry.content`, and `moveEdge`'s `down` path takes `index` up to `children.length - 1`. |
| `MapCanvas.tsx` draws every region as a frame with a name tab, so a session with one box shows a frame round a box titled the same, inside a dashed Part B frame | Not quite. `framed()` already draws no frame for a session region whose child is one box (S1, S2). On `supportInbox`, S3's region holds two boxes (S3 and the Result), so Part B draws a dashed frame "Part B" and inside it a solid frame "S3 · Draft and send" round the same two boxes, whose heads say "S3 Draft and send" and "S3 Result" again. That is the repetition Part 5 removes. |
| Decision 3's comment on `sizes` | The README is updated; `mapLayout.ts`'s doc comment still says "each child's minimum height in px beyond its contents". Part 2 changes it. |

### Callers Part 2 removes

- `matchOf(…, "height")`: `useShaping`'s `tools` (the loop over `["width", "height"]`), and the tests "Match height makes the others as tall as the first…" and "refuses with the box in the way, and a box whose split runs the other way" (its `map-match-height` line).
- `evenOutOf` on a `down` split: `useShaping`'s `tools` (two or more boxes) through `drawnHeights`; test "Even out makes every chosen box as tall as the tallest…".
- `moveEdges` with a height edge: `useShaping`'s `dragMove` (gutter and handle drags), whose first line hands a lone height edge to `moveEdge`; tests "a height edge drags the box's extra height…" and the height drag in "after every tool".
- Height edges as drag targets: the layer maps every `geometry.edges` entry, height ones included; `edgeChain`, `snapEdge`, `edgeAt`, `sidesOf` and `Readout` each have a height branch. Nothing outside `MapShaping.tsx` and `mapGeometry.test.ts` reads a height edge, so `geometryOf` stops making them.
- Top, bottom and corner handles: `useShaping`'s `handles` (the 3 × 3 loop); test "a side handle drags that edge, a corner its two…".
- Ctrl or Cmd with ↑ ↓: `useShaping.onKey` and `keyMove`'s height branch (with `aboveName`, `tooShort`, `theRow`); test "with Shift, the left and top edges; ↓ and ↑ the bottom edge…".
- Split top and bottom's cut: `splitAt`'s `down` branch stores the cut as extra height with `moveEdge`, and `stepCut` steps it 8 px. That is a height a control sets, so Top and bottom now splits at once below the contents, storing nothing.

## Plan

- Part 0: this file -> verified by: reading it against the code.
- Part 1: the canvas draws `editor.preview ?? editor.layout`; the 60% layer goes; the editor keeps the stored layout's geometry while a preview shows; drags show only the result; hover or focus of Span, Even out and Match width draws in place, keeps the button highlighted and puts "Preview. Click to apply." under the bar; readouts "534 | 370", "Width 534", "Space 24" -> verified by: `MapShaping.test.tsx` (previews: every box and tile id in the DOM once during a drag and a hover preview; readouts).
- Part 2: no height controls; Add space below and Remove space in ···, 24 px steps from 0 to 240 through the nearest `down` ancestor; `mapLayoutOf` clamps and rounds stored `down` sizes; `matchOf` becomes `matchWidth` -> verified by: `MapShaping.test.tsx` (no top, bottom or corner handles; ↑ ↓ with Ctrl do nothing; Add space and Remove space), `mapLayout.test.ts` (clamp and round), `mapShaping.test.ts`.
- Part 3: one pointer way (gutter, left and right handles) and one keyboard way (Ctrl or Cmd with → ←, Shift for the left edge) per width change; Alt drag kept; Match width in ··· -> verified by: `MapShaping.test.tsx` (Shared edge, handles).
- Part 4: the floating bar and its ··· menu, row by row as the table says -> verified by: `MapShaping.test.tsx` (the bar).
- Part 5: one function decides which frames are drawn (`drawnFrames` in `mapLayout.ts`); merged tabs; no session name twice in one nest; part frames 1.5 px solid, session frames 1 px; the S badge and a frame's tab select the region -> verified by: `mapLayout.test.ts` (drawnFrames), `MapCanvas.test.tsx` (supportInbox: "Part B · S3 Draft and send", no "Draft and send" twice, no session frame for S1 or S2).
- Part 6: MS-07 tests updated, the removed ones listed; `npm test`, `npm run lint`, `npx tsc --noEmit`; screenshots of a gutter drag and a handle drag on `/dev/map-sandbox`.
