# MS-11 before: lines and two-way arrows

Run on `claude/new-session-h9rp6d` (the session's branch; the prompt names `ms-11-lines-and-two-way`), from main at `0e999db` (MS-10 merged in #536).

## Assumptions

| Prompt says | Found |
| --- | --- |
| Lines come from MS-04 (`mapLinks`, `routeLines`) | Yes, in `mapLines.ts`. A line's `id` is its first link's id; `hidden` is true when any of its `linkIds` is in `layout.hiddenLinks`; `routeLines` leaves hidden lines out. `hiddenCount` exists for the counter. |
| Clicking a line selects it; its floating bar shows its sentences and Hide | The repo copy of this prompt (edited by the MS-08b commit `27c3750`) says line selection "exists from MS-08b". It doesn't: MS-08b was never run (no `lineStyles`, no line selection, no `ms-08b-before.md`). The prompt as given to this session (the earlier text, with the 9 px hit stroke and L) is followed, so line selection is built here. Colour, Thickness and labels (MS-08b, Decision 18) are not built. |
| The editor's selection | `useMapEditor.selected` holds node and tile ids only, and every step keeps only ids the layout still has. A line or two-way arrow is not a node, so its selection is kept beside it in the new `useLines` (`MapLineTools.tsx`); choosing a line clears the editor's selection and choosing anything else clears the line. |
| The floating bar | `FloatingBar` in `MapEditor.tsx` takes a canvas rectangle; a line's bar uses the rectangle round its drawn points. |
| `linkGutters[id]` re-routes | `routeLines` already forces a line's path along `geometry.gutters[index]` when one exists, else falls back. Nothing set the key. |
| `layout.twoWay`, `isLevel`, `slideToLevel`, `twoWayRefusal`, `twoWayProblems` | All in `mapOrder.ts` (MS-03). `slideToLevel` moves the higher end down (extra space above it) or moves a box into the other's row; it refuses with "They can't be level without breaking the order." |
| Two-way arrows drawn level, 1.6 px, `t.evidence` | `MapCanvas`'s `Lines` already draws each level arrow with `LINES.twoWay` (1.6) in `LINES.twoWayColour` (`t.evidence`), arrowheads both ends, between the facing edges at the middle of the shared height; an arrow not level is not drawn. No accessible description yet. |
| The build's stages say which sessions ran side by side | `sessionMapFor(...).stages.stageOf`. `startFromBuild` puts sessions of one part in one stage side by side; the suggestion uses the same rule (same part, same stage). |
| The notice MS-06 built | `editor.problems` and `fix` in `useMapEditor.ts`, drawn as `map-problems` with one Fix. Two-way problems are listed already, but Fix removes every one, and the notice always says "The build changed:". |
| The build page | `ReaderMap.tsx` draws `MapCanvas` in reader mode; the canvas says the hidden count to screen readers only. |
| Support inbox facts: 1 and 4 can be level; 4 and 5, 3 and 4 can't | Yes (`mapOrder.test.ts`): 4 and 5 are one session, 3 uses 4. |
| `L` is free | `shortcuts.ts` binds no L. |

## Plan

- Part 0: this file -> verified by: reading it against the code.
- Part 1: `hideLine`, `showLine`, `showAllLines`, `MAP_LINES_COPY.hiddenCounter`; line hit strokes, a selected line's bar with its sentences and Hide; the toolbar counter with Show and Show all; the counter under the reader's map; L and Enter -> verified by: `mapLines.test.ts` (hide, show, show all), `MapLines.test.tsx` (select by click, Hide, counter, Show, Show all, L and Enter), `MapCanvas.test.tsx` (reader: hidden line not drawn, counter shown).
- Part 2: `middleSegment`, `gutterChoices`, `setLinkGutter`; dragging a selected line's middle segment over the gutters it could use, the arrows with a line selected, Reset -> verified by: `mapLines.test.ts` (stored gutter, route along its centre, right angles), `MapLines.test.tsx` (drag stores it, Reset removes it).
- Part 3: `twoWaySuggestion`, `addTwoWay`, `removeTwoWay`, `dismissTwoWay`, `fixTwoWay`; Arrow ▾ Two-way, the drag with marked ends, the Slide offer, the arrow's description, Remove, the suggestion, Fix per arrow -> verified by: `mapOrder.test.ts`, `MapLines.test.tsx` (1 and 4 added; Slide in one undo step; 4 and 5, 3 and 4 refused; suggestion once and dismissed; a move lists the arrow with Fix).
- Part 4: the tests above, `npm test`, `npm run lint`, `npx tsc --noEmit`.
