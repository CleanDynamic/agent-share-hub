# CS-05 plan

## Part 0: each menu item, and the function that did it before CS-05

Checked on disk at `dd2b2f0` on main (CS-04 merged).

| Item | Before CS-05 | Now |
| --- | --- | --- |
| 1 Copy | the build page: `copyStep` in `BuildSteps.tsx` (`StepsList`), through the List's `ReaderMenu` (a step only); `copyTextOf` is the text. A session or part had no Copy. | `PieceMenu` item `copy`; `StepsList` provides it for a step, a session (its steps' texts in List order) and a part |
| 2 Copy link | nowhere | `PieceMenu` writes `pieceAddress` (`/b2/<slug>`, `#node-`, `#session-`, `#part-`) through `copyText` (CS-06 makes `#session-`, `#part-` and `#comment-` land everywhere) |
| 3 Comment on this … | windows only: `StepWindowKit.onComment` (`BuildPage.tsx` `windowKit`); OpenBuilds: `PostStepMenu`'s "Reply on this step" | `PieceMenu` item `comment`, through `PieceActions.comment`; in a post it is Reply on this step |
| 4 Suggest an edit / Edit | windows only: `StepWindowKit.onSuggest`, `onEdit` | `PieceMenu` item `suggest` (a builder gets `edit` in its place) |
| 5 Add to a draft | OpenBuilds only: `AddToDraft.tsx` (`AddToDraftSub`, `AddToDraftButton`) over `addStepToDraft` | `PieceMenu` sub-menu through `useAddToDraft`; sessions and parts through the new `addPieceToDraft.ts` (`addSessionCopy` / `sessionCopyOf`, `source_ref` kept) |
| 6 Save | the anatomy tree's `SaveMark` (`ConnectionMarks.tsx`), `BuildConnections.save` built in `BuildPage.tsx` | `PieceMenu` item `save`; the page's Save logic moved to `useSavedPieces` (`src/hooks/useSavedPieces.ts`), now shared with the post and Library pages |
| 7 Rebuild from here | the page's Rebuild button (`/rebuild/<slug>`) and the session window's `onRebuild` | `PieceMenu` item `rebuild`; navigates to `/rebuild/<slug>` with `#node-`, `#session-` or `#part-` (CS-09 reads it) |

## Assumptions (checked at `dd2b2f0`)

- `MenuContent`, `menuSurface` are in `src/pages/site/compose/` (`ComposeMenu.tsx`, `refinedStyles.ts`). **`MenuRow` was not exported**: it was a private function in `BuildList.tsx`. It moved, unchanged, to `src/pages/site/compose/MenuRow.tsx`, and `BuildList.tsx` imports it.
- `WorkSize` is in `src/lib/openbuilds/types.ts`: `"build" | "part" | "session" | "step"`. Found as stated.
- The List's read-only tile menu was `ReaderMenu` (Copy only). Found; it now draws `PieceMenu`.
- A reader's session head and part head had no menu (`SessionHead` and `WorkstreamHead` draw a `···` for the maker only). Found. Each takes a `readerMenu` slot.
- `StepWindowKit` (CS-04) already carries `onComment`, `onSuggest`, `onEdit` and `onRebuild`; `PieceActions` reuses them rather than adding a second set.
- `saved_items` kinds are `part`, `session`, `step`; a `part` there is a node with children, not a workstream (`part_key`). A workstream part therefore has no stored Save, and no draft form of its own.
- `npx tsc --noEmit` checks nothing (`tsconfig.json` has `files: []`); the check that means something is `npx tsc -p tsconfig.app.json --noEmit`. It reports 30 errors on main before this change (map files); the count is unchanged.

## Plan

- Part 1: `PieceMenu`, `pieceMenuModel`, `pieceActions` -> verified by: `PieceMenu.test.tsx` (items and order per size; builder sees Edit).
- Part 2: the List tile, session head, part head; the map's tile and frame tab; `PostStepMenu`; Library -> verified by: `BuildSteps.reader.test.tsx`, `readerSessions.test.tsx`, `readerParts.test.tsx`, the post and Library suites.
- Part 3: Copy, Save, Add to a draft wired -> verified by: `PieceMenu.test.tsx`, `AddToDraft.test.tsx`.
- Part 4: `?shot=menus`, Playwright `e2e/audit/cs-05-menus.spec.ts`, `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`.
