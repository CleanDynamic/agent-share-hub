# MS-08b · Lines that stay out of the way, and lines the maker can style and label

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** After MS-08 (pull request #533, "MS-08 map moving") has merged, and before MS-09. Read the README (Decisions 3, 10, 16 and 18 especially), then `MODEL.md`: "Lines". Look at `08-lines.png`. Pull main. Branch `ms-08b-lines`. Commit at the end of every part. Open one pull request titled `MS-08b map lines: quiet while moving, style and labels`.

Dragging a box today leaves its lines behind. In the screenshot from MS-08's run, S1 is lifted and the arrows 1 to 2 and 2 to 3 still float in the empty space where it was, the line from 4 runs into nothing, and the line to Agent 7 starts from an empty area. The amber insert bar and a refusal sit on top of all that. This prompt makes lines quiet while something moves and tidy once it lands. It also lets the maker style and label any line, so the lines can carry meaning instead of just existing.

## What exists now

Confirm each in Part 0, and use the names you find.

- `src/lib/build/mapLines.ts`: `MAP_LINES_COPY`, `MapLine` (with `id`, `from`, `to`, `dashed`, `hidden`), `mapLinks(steps, files, layout, results)`, `hiddenCount`, `MapRoute`, `routeLines(geometry, lines, layout)`, `BEND_PENALTY`, `LANE_SPACING`.
- `MapCanvas.tsx` works out `lines` and `routes` from the layout it's drawing (since MS-07b, the preview when there is one), and draws them with the two-way arrows in one SVG layer.
- MS-08: during a drag the lifted copy follows the pointer and the map draws the result of the nearest allowed place in place of the layout; places come from `allowedDrops`.
- MS-11 (later) adds Hide, the hidden-links counter and moving a line's middle segment. This prompt adds line selection, which MS-11 builds on.

## Part 0: plan

The README's audit file and plan. Reproduce the screenshot's problem first: a test that lifts S1 on `supportInbox` and asserts no line is drawn with an end inside an area where no tile is drawn. Watch it fail.

## Part 1: no line ever ends at nothing

1. **A line is drawn only when both its ends are drawn.** `routeLines` takes the set of tile slots actually on screen and skips any line whose end isn't among them. This covers the gap a lifted box leaves, a collapsed box, a box scrolled out of the drawn range (MS-13), and a tile removed from the build.
2. **Routes are worked out for the layout that's drawn,** every time it changes, including every drag frame, never from an older geometry. Cache by layout so a pointer move that keeps the same target doesn't route again.
3. A test for each case in point 1, asserting every drawn route's first and last points lie on the edges of drawn tile slots.

## Part 2: lines while something moves

While a box, region or tile is lifted (MS-08), and while a split cut, edge or handle is being dragged (MS-07b):

1. **Lines touching the moving thing are hidden,** along with its two-way arrows and their labels. Nothing marks where they were. They come back, re-routed, the moment it lands or goes back.
2. **Lines between other boxes stay,** drawn for the layout on screen (the target's result over an allowed place; the stored layout over a blocked one). Where the target result opens a gap for the moving box, lines route around that gap as if a box were in it, so the drop doesn't reshuffle them a second time.
3. **Lines are quieter during any drag:** every remaining line drops to 40% opacity and labels are hidden, so insert bars, swap outlines and reasons read clearly. Full strength returns on release. No animation either way.
4. **Insert bars and reasons sit above lines,** never under them.
5. The dragged copy carries no lines.
6. Tests: lift S1 on `supportInbox`: no line touches S1's tiles, the 4 to 3 and 3 to 7 lines are gone, 4 to 5 and 6 to 5 are still drawn at 40%. Release on an allowed place: every line is back at full strength and routed for the new layout. Escape: the same, for the old layout.

## Part 3: tidier lines after any change

So moving boxes around never leaves a tangle:

1. **Fewer crossings.** After routing, try each line's other allowed gutters and keep a route that removes a crossing without adding more than 80 px of length. Run it once per layout, within the time `routeLines` already has (MS-04's 30 ms on `fiftyTiles`); report the number.
2. **Short links inside a box stay short.** Two tiles one directly under the other in the same box keep the short drop line inside the box (MS-04's inner line), never a route out through the gutter.
3. **Parallel lines keep their order** along shared gutters (MS-04's bundling), recomputed after every change.
4. Test: on `fiftyTiles`, 50 random allowed moves never increase crossings by more than the move's own lines need, measured against routing the same layout from scratch.

## Part 4: selecting a line

1. A drawn line is selectable: a 9 px invisible hit stroke over its route, with the pointer cursor. Clicking selects it, drawing it 2 px wider in `t.evidence`, and shows its floating bar. Escape or clicking the canvas clears it.
2. Keyboard: with a tile selected, L cycles through the lines that touch it; Enter selects the current one. Its accessible name is its sentences ("Prompt 3 uses Prompt 4"), then its label if it has one.
3. A two-way arrow is selectable the same way.
4. MS-11 adds Hide and middle-segment moving to this selection. It doesn't build its own.

## Part 5: style and label

README Decision 18 gives the stored shape. On the line's floating bar (Decision 16's rule: few on the bar, the rest in ···):

| On the bar | In ··· |
| --- | --- |
| The line's sentence, then **Label** | Colour, Thickness, Reset style |

1. **Label.** An inline field on the line, up to 40 characters, plain text. It's drawn as a small chip in the canvas's own colour (so the line looks cut where the label sits), 11.5 px, in the line's colour, on the line's longest straight segment that lies in a gutter, centred on it. On a vertical segment the chip sits beside the line, never rotated. A label that would overlap a box, a tile, another label or a frame tab moves along its segment, then to the next longest segment; if nowhere fits, it's drawn at the line's start with a short leader, and nothing is hidden. Empty means no label.
2. **Colour.** The six swatches as radio buttons with names ("Green line"): Ink (the default, `inkFor`), Grey, Green, Amber, Blue, Violet. The line, its arrowhead and its label take the colour. Every colour is checked against every canvas background with `contrast` from `src/lib/theme/luminance.ts` and must reach 3:1, the same check MS-05 runs for fills; a colour that fails a background is changed until it passes, never left out. Readers see the same colours.
3. **Thickness.** Thin (1 px), Regular (1.3 px, the default), Thick (2 px), Heavy (3 px). Arrowheads scale with it.
4. **Dashes keep their meaning.** A `tests` line is always dashed and nothing else ever is; style changes colour, thickness and label, never the dash.
5. **Two-way arrows** take the same label, colour and thickness. Their default colour stays `t.evidence`, and their default label is none (the boards' "same time" becomes a label the maker can add).
6. **Copy style and Paste style** (MS-12) work on lines too: a line's style pastes onto other selected lines. Build the copy here if MS-12 hasn't run, and MS-12 reuses it.
7. Each change is one undo step and saves through `setMapLayout`.

## Part 6: where styles and labels show

1. **Build page:** labels and styles exactly as the maker set them.
2. **Phones** (MS-13): lines become words on each tile ("Uses Prompt 4"). A label joins them: "Uses Prompt 4: feeds the rules". Colour and thickness don't apply.
3. **Accessibility:** each tile's description includes the label with its line's sentence.
4. **Map file** (MS-14): see the README's Decision 18. MS-14 reads and writes line styles and labels; nothing to build for it here.

## Part 7: tests and checks

- Parts 1 to 3 as written.
- Selection by pointer and keyboard; the bar and ··· contents as in the table.
- Label placement: never overlaps a box, tile, label or tab on `supportInbox` and `fiftyTiles` with a label on every line; the fallback leader appears when needed.
- Every colour on every background passes 3:1.
- `tests` lines stay dashed whatever the style; no other line is ever dashed.
- Styles and labels survive save and reload (`mapLayoutOf` round trip), show on the build page, and become words on a phone.
- `npm test`, `npm run lint`, `npx tsc --noEmit` and `npm run audit:contrast`. Then on `/dev/map-sandbox`, drag S1 and attach a screenshot mid-drag and one after the drop.

## Done when

- No line is ever drawn with an end where nothing is drawn.
- While something moves, its lines are hidden and the rest are quiet; on release every line is back and tidy.
- Any line or two-way arrow can be labelled, coloured and thickened, readably on every background, and shows the same for readers.
- `npm test`, `npm run lint`, `npx tsc --noEmit` and `npm run audit:contrast` pass.
