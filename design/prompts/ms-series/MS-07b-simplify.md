# MS-07b · Fewer controls, heights from contents, one layout on screen

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** After MS-07 (pull request #531, "MS-07 map shaping tools") has merged, and before MS-08. Read the README (Decisions 15, 16 and 17 especially), then `MODEL.md`: "Shaping the canvas" and "Keeping freedom from turning into clutter". Pull main. Branch `ms-07b-simplify`. Commit at the end of every part. Open one pull request titled `MS-07b map editor: fewer controls, heights from contents`.

MS-07 built every shaping tool, plus three answers given during its run (heights by what's drawn, working handles, a key scheme with Shift for the left and top edges). Looking at it running, the editor asks makers to do too much: they manage heights by arithmetic, they have up to six ways to change one width, two layouts are drawn on top of each other while dragging, and boxes are wrapped in up to three borders that repeat one name. This prompt removes all of that. After it, a maker decides three things: which boxes sit side by side, how wide they are, and what each says. The map works out height, alignment and order.

## What exists now

From pull request #531. Confirm each in Part 0, and use the names you find.

- `src/pages/site/compose/mapShaping.ts`: `MAP_SHAPING_COPY`, `splitAt`, `stepCut`, `mergeOf`, `edgeChain`, `altAllowed`, `snapEdge`, `moveEdges`, `BoxSide`, `sideEdge`, `keyMove`, `spanOf`, `evenOutOf` (widths in a row, drawn heights in a column), `matchOf(…, axis: "width" | "height", …)`.
- `src/pages/site/compose/MapShaping.tsx`: `useShaping`, which draws the edges, the eight handles (side handles move one edge, corner handles two), the split layer and the `Readout` ("534 px · 370 px, 584 px").
- `useMapEditor.ts` keeps a `preview` layout; `MapCanvas.tsx` draws it at 60% over the real layout, during drags and on hover of Span, Even out and Match.
- Keys: Ctrl or Cmd with → ← ↓ ↑ moves the right and bottom edges; with Shift, the left and top edges. Shift+↓ on a top edge makes the box above taller and pushes this box down.
- `mapGeometry.ts` now gives each box's content height; `moveEdge` accepts the edge under the last box of a `down` split.
- `MapCanvas.tsx` draws every region as a frame with a name tab, so a session with one box shows a frame titled "S3 · Draft and send" round a box titled "S3 Draft and send", inside a dashed "Part B" frame.

## Part 0: plan

The README's audit file and plan. List every caller of `matchOf` with `"height"`, of `evenOutOf` on a `down` split, of `moveEdges` with a height edge, and of the top, bottom and corner handles, so Part 2 removes them all and nothing else.

## Part 1: one layout on screen

1. **Drawing a preview** means drawing the preview layout **in place of** the stored one, at full strength. `MapCanvas` takes `layout = editor.preview ?? editor.layout`. Remove the 60% layer and anything that draws two layouts at once.
2. **During a drag** (an edge, a handle, a split cut), the canvas shows only the result as it will be. Releasing applies it; Escape puts the stored layout back.
3. **On hover or focus** of Span, Even out or Match width, the result is drawn in place, the button stays highlighted, and the line under the floating bar reads "Preview. Click to apply." Leaving the button puts the stored layout back. No motion either way.
4. **Readouts say what they measure,** next to the pointer, in `MAP_SHAPING_COPY`:
   - a shared edge between two boxes: "534 | 370" (the two widths that trade);
   - one box's outer edge: "Width 534";
   - Add space below (Part 2): "Space 24".
5. Test: during a drag and during a hover preview, every box and tile id appears in the DOM exactly once.

## Part 2: heights come from contents

README Decision 15. A box is as tall as its contents; boxes side by side share their top and bottom edges (geometry already does this); the canvas is as tall as its rows.

1. **Remove from the editor:** the top, bottom and corner handles; Ctrl or Cmd with ↑ and ↓, with or without Shift; Match height; Even out on a `down` split (Even out now only evens widths, in a row); height edges as drag targets on the canvas. Remove the code, copy and tests these leave unused, including the height branch of `matchOf` (it becomes `matchWidth`) and the top-edge trading in `keyMove`.
2. **Keep one way to add room:** "Add space below" and "Remove space" in the box's ··· menu. Each press changes the box's `sizes` entry in its `down` parent by one step of 24 px (`MAP_GRID.gutter`), from 0 to 240. Remove space at 0 is not offered. A box with no `down` parent gets space through the nearest `down` ancestor that holds it. This is the only stored height.
3. **Keep** `moveEdge`'s `down` path (Add space uses it) and the content height in geometry. Update the README's Decision 3 comment on `sizes` (already done in the README; check the code's doc comment says the same).
4. **Stored maps:** a stored `sizes` value above 240 is clamped when read (`mapLayoutOf`), and values are rounded to 24 px steps. Test both.

## Part 3: one way to do each thing

README Decision 16.

1. **Pointer:** the gutter drag, and the left and right handles on a selected box where that edge can move. No other handles.
2. **Keyboard:** Ctrl or Cmd with → or ← moves the right edge (→ grows the box, ← shrinks it); add Shift to move the left edge. One grid column per press. Refused moves are refused whole, with their reason, and announced.
3. **Alt drag** stays as MS-07 built it.
4. **Match** becomes "Match width", in the ··· menu, offered with two or more boxes selected.

## Part 4: a floating bar that fits the selection

The bar shows what's useful for what's selected, with everything else in its ··· menu. Order and words exactly:

| Selected | On the bar | In ··· |
| --- | --- | --- |
| One box | Split, Even out (only when it has a neighbour in its row), Remove | Span, Add space below, Remove space, then the groups later prompts add |
| Two or more boxes | Merge (only when `mergeOf` allows it; otherwise not shown), Even out | Match width |
| A region (MS-09) | Open frame | the style group (MS-12) |

Later prompts add their buttons to ···, not to the bar, unless their prompt says otherwise. A control that can't act isn't shown on the bar; in ··· it's shown disabled with its reason as its description.

## Part 5: containers never repeat

README Decision 17. Only the drawing changes; the stored tree keeps its regions.

1. **A session region holding exactly one box** draws no frame: the box's own head (the S badge, name, harness) already says it. Its tab, selection and Open frame move to the box's head: clicking the S badge selects the region.
2. **Two nested regions enclosing exactly the same boxes** (a part with one session, like Part B) draw one frame, with both names on its tab: "Part B · S3 Draft and send". Selecting the tab selects the outer region; its ··· menu offers both regions' actions, each named.
3. **No name twice in one nest:** when a box sits directly inside a frame whose tab already names its session, the box head shows only what the tab doesn't (the box's own title or explanation), never the session name a second time.
4. Part frames are drawn with a 1.5 px solid line, as `01-finished-map.png` draws them; session frames, where they still appear, with a 1 px line. No dashed frames: dashes mean a `tests` line or an outline.
5. Test on `supportInbox`: Part B's tab reads "Part B · S3 Draft and send"; no element text "Draft and send" appears twice inside Part B's frame; S1 and S2 have no session frames.

## Part 6: tests and checks

- Update the MS-07 tests to the new rules; delete only the ones whose behaviour this prompt removes, and list them in the report.
- `MapShaping.test.tsx`: no top, bottom or corner handles; ↑ and ↓ do nothing with Ctrl; Add space below and Remove space step by 24 and stop at 0 and 240; Match width only.
- The bar table above, row by row.
- `npm test`, `npm run lint` and `npx tsc --noEmit`. Then open `/dev/map-sandbox` in a browser, drag a gutter and a handle, and attach one screenshot of each to the pull request.

## Done when

- Only one layout is ever drawn; readouts say what they measure.
- No control changes a height except Add space below and Remove space.
- Each width change has one pointer way and one keyboard way.
- The bar matches the table; nothing on it is disabled.
- No frame repeats a box, and no name appears twice in one nest.
