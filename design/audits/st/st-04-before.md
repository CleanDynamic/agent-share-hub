# ST-04 before: every way in

Written with ST-02's, ST-03's and ST-05's files. "How a step opens today" is `st-00-before.md`, part 2, checked against main at `8c3c58652`: unchanged.

| Way in | Before | Now, for a reader |
| --- | --- | --- |
| A card in the List, below 1024 | a tap opens the window | a tap opens the viewer |
| A card in the List, 1024 and up | a click selects, a double-click opens the window | a click opens the viewer; focus, or the pointer resting 120 ms, selects |
| Enter on a focused card | opens the window | opens the viewer |
| A piece inside a card (6.2) | selects the piece | unchanged; opened, it is its step with the piece's window above |
| A tile on the Map, desktop | a click picks, a double-click opens the window | the double-click opens the viewer |
| A tile on the Map, phone | a tap opens the window | the tap opens the viewer |
| Details' Open, a session window's step row, a link in the build's post | the window | the viewer |
| A session or a part | its window | unchanged |
| A step in a post, a comment's quote or suggestion, an OpenBuilds attachment | no window; a link to the build | a press or Enter opens the viewer on that step of its build; the link stays |
| The same, from a draft | no window | unchanged: a reader cannot open a draft |
| The composer and the sandbox | `FullPromptWindow`, `PartWindow` | unchanged |

## Assumptions

- **A press on the card is not a press on its controls.** Menu, Copy, Show all, chips and links keep their jobs; neither does the end of a drag that selected words open it.
- **The phone Map opens on one tap today** and has no selected state there, so one tap stays.
- **The prompt says a draft's snapshot opens the step window "as today".** Today it opens nothing, so nothing is what stays.
- **A build is read only when its step is pressed,** through the read the pieces share (`useBuildReader`).

## Plan

- Part 1, the build page -> verified by: `stepViewer/st04.waysIn.test.tsx` ("the build page's List") and the walks.
- Part 2, the Map -> verified by: `e2e/step-viewer/ways-in.spec.ts` at 390 and 1440.
- Part 3, steps carried elsewhere -> verified by: `st04.waysIn.test.tsx` ("a step carried elsewhere").
- Part 4, maker mode -> verified by: `st04.waysIn.test.tsx` ("maker mode is untouched").
