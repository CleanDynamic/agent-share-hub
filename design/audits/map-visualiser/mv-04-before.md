# MV-04 before

Checked against `main` at `b6f561c` (MV-03 merged, #605).

## Assumptions

| Premise | Found |
| --- | --- |
| MV-03 has merged | True: `MomentMap.tsx` draws file tabs through `EdgeTabs`, and `MapKey` draws the tabs' key above the frame ("MV-04 sets it under the bar"). |
| Tiles and boxes carry `data-tile-id` and `data-map-box` | Partly. `data-map-box` is on each box's ground. A step's card carries `data-tile-id` or `data-node-id` by kind (the composer's `StepTile`); the Map's own wrapper, `[data-tile-wrap]` with its `[data-compact]` card, is what is measured. |
| The Map is one grid | No: since MV-02 each stage is its own block (a single-session box, or a grid of lanes). Steps can only be level in neighbouring boxes inside one stage of lanes, so the line is only ever drawn there; the measure is the source's and does not care. |
| `lineInk` | The source's is two rgba literals. Tokens only: the canvas's `inkFor(canvas).line` (`t.text2`), which reads the paint's theme inside `canvasScope`. The middle circle is filled with the canvas paint (`canvasScope(canvas).background`). |
| The Map's zoom | Always 1 until MV-05 and MV-07. The measure divides by it anyway (`zoom`). |
| `MOMENT_MAP_COPY` | In `src/lib/build/mapMoments.ts` (MV-01). The bar's copy joins it there. |
| "Moment n of m" | The source's playing label. "moment" is code only (README Vocabulary), so it reads "Step n of m": a row's number is the step number its tiles show. |
| "At the same time: …" naming the steps | The source names sessions. The prompt says steps: it names the row's steps by title. |
| Picking | `useSharedSelection()` is null without the build page's provider (the unit tests); the Map then keeps its own pick, as `StepsList` does. |
| Start's play glyph | The source draws one. House rules: no icons inside labelled buttons, so Start is the word alone, on the brand `Button`. |
| Branch `mv-04-same-time` | This session must work on `claude/festive-gates-k9e6qx`; the work goes there. |

## Plan

- Part 1: `sameTimeLines` (pure, in `sameTime.ts`) and `SameTime` drawn in one SVG over the Map, re-measured on resize and on opening a tile -> verified by: `sameTime.test.ts` (two level steps in neighbouring boxes get one line; two steps in one box get none; not level, too close) and a `MomentMap.test.tsx` render with measured boxes.
- Part 2: `MapBar` above the frame: Start, Back, Next, Show all, "At the same time: …", Expand all / Collapse all, the hint, the key -> verified by: `MomentMap.test.tsx` (playing hides later rows, names a shared row, Show all; Expand all opens every tile; the key's two items).
- Part 3: picking: a click picks, row and file mates stay, the rest dim; double-click reads; Escape lets go -> verified by: `MomentMap.test.tsx`.
- Part 4: `npm test`, `npm run lint`, `npx tsc --noEmit`; screenshots of the launch fixture whole and with Start on its third row into `design/audits/map-visualiser/mv-04/`.
