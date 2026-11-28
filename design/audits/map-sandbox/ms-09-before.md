# MS-09 before: sessions and parts, frames, opened frames, outlines

Run on `claude/ms-09-sessions-parts-rhocn9` (the session's branch; the prompt names `ms-09-sessions-and-parts`), from main at `a972691` (MS-08 merged in #533).

## Assumptions

| Prompt says | Found |
| --- | --- |
| MS-07b decides which frames to draw in one place | `drawnFrames(layout)` in `src/lib/build/mapLayout.ts` (frames, `heads`, `around`). `MapCanvas.tsx` reads it for the tabs, the box heads and the frame head height. Reused everywhere here. |
| `openRegion`, `frameRegion` with `proposal` | Both in `mapLayout.ts`. `frameRegion`'s failure carried `proposal` only; it now also carries `moved` (the number of boxes the proposal moves), and a proposal keeps the framed boxes' own order. |
| `allowedDrops` accepts a region id | It took a box id and every `insertNode` and `swapNodes` call already takes any node, so a region id worked for the places but offered its own boxes as targets. Those are now left out, and a result that nests a frame in a frame of its kind, or takes a session out of its part's frame, is refused with the tree's reason. |
| A frame's tab selects its region; the S badge does where there is no frame | Yes (MS-07b), with the pointer only. The a11y guard allowed it "until MS-09". The keyboard's way is now the Sources row (selects the region where it exists and moves the focus to the canvas), after which M and Ctrl or Cmd with the arrows act on it. |
| Part 1.4: a region's outer edges resize like a box | `sideEdge` and `neighboursAt` work for any node id, so the handles and the keys now accept a region. A session region holding one box draws no frame but still has 16 px of inset, so its handles sit 16 px outside the box. |
| Part 1.5: a shared explanation field, built here if MS-10 hasn't | MS-10 hasn't. `ExplanationField.tsx` and `setExplanation(layout, id, text)` in `mapLayout.ts` are the shared pieces. |
| Part 2: the boxes "stay exactly where they are" | In the tree, yes (same boxes, order, tiles). In pixels a frame's 16 px inset and head go with it, so the boxes shift by up to that much. |
| Part 4: an outline per session or part from `layout.outlines` | `MapCanvas` drew a dashed rectangle round each box. Replaced by `outlineOf` in `mapLines.ts`. `startFromBuild` also stores outlines for a session whose Result sits outside its region, so an outline is drawn round boxes not enclosed by a drawn frame of the same key. |

## Plan

- Part 0: this file -> verified by: reading it against the code.
- Part 1: tabs select, drag and resize their region; Open frame on the bar, both regions named in ··· for a shared tab; the explanation line -> verified by: `MapRegions.test.tsx`, `mapRegions.test.ts` (`allowedDrops` with a region id).
- Part 2: Open frame, the message, Outline in it -> verified by: `MapRegions.test.tsx` (open, undo).
- Part 3: Frame and Outline in Sources, proposals in place -> verified by: `mapRegions.test.ts` (`framePlan`), `MapRegions.test.tsx`.
- Part 4: `outlineOf` and its drawing -> verified by: `mapRegions.test.ts` (`outlineOf`), `MapRegions.test.tsx`.
- Part 5: the tests named in the prompt; `npm test`, `npm run lint`, `npx tsc --noEmit`.
