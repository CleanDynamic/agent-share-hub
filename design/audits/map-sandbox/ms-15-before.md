# MS-15 before: cleanup, audits and end-to-end tests

Run on `claude/new-session-5y7tk3` (the session's branch; the prompt names `ms-15-cleanup`), from main at `74c27ed` (MS-14 merged in #540).

## Assumptions

| Prompt says | Found |
| --- | --- |
| `tileLinksOf`, `sessionOfTiles`, `tileName` are used by the sandbox | `tileLinksOf` and `tileName` are imported by `mapLines`, `mapOrder`, `mapFile`, `MapCanvas` and the dev page. `sessionOfTiles` is imported only by its test, but `sessionMapModel` calls it. All three stay. |
| `layoutSessionMap`, `SESSION_MAP_SIZES`, `SessionMapColumn`, the panel and their recipes may be unused | None of them is. `layoutSessionMap` (and through it `SESSION_MAP_SIZES`) draws the Builds page's Maps (`mapsModel.ts`, SV-12). `SessionMapColumn` is the head over the editor in the composer and over the canvas on the build page. `SessionMapPanel` is drawn beside the Architecture view. What is unused is the old sessions drawing inside `SessionMapColumn` (`Drawing`, `Legend`, the direction switch, its Fit), drawn only when neither an editor nor a canvas is given: by `useDevMap` and tests. |
| `making.map.direction` is no longer used by the Sessions view | True. But the Architecture view reads it (`MapViews direction={mapSettings.direction}` into `layoutArchitecture`), so it is still read and still written. `readerMapDirection` has no caller but its test. |
| The phone well from `ReaderMap` (Prompt 22) | MS-13 replaced it with `MapStack`. Nothing of it is left in `ReaderMap`, `mapRecipes` or the phone build. |
| `DevMap.tsx` and its route | `DevMap.tsx` has no route: it is `useDevMap`, the map in five `/dev/kit` composer mirrors (Sandbox, Links, References, Moving, Motion demos). It draws the old sessions drawing, which no product page draws any more. |
| The map editor is its own chunk, like `SessionMapPanel` and `ArchitectureMap` | No. `SandboxPage` imports `MapEditor` and `useMapEditorFor` statically, so the editor is in the composer's chunk. `ReaderMap` is already lazy on the build page. |
| e2e tests "against the dev fixtures" | The composer and the build page need a database. The map's own dev page, `/dev/map-sandbox`, draws the real `MapEditor` (maker) on the `supportInbox` fixture; the reader test draws `ReaderMap`, the build page's map, on the same page. Dev-fixture specs live in `e2e/audit/` under `playwright.audit.config.ts`, which starts Vite itself. |
| `audit:contrast` and `audit:themes` list `/dev/map-sandbox` | Yes: `ms05-map-maker-*` and `ms05-map-reader-*` in `e2e/audit/support/harness.ts`. |
| `npx tsc --noEmit` | Checks nothing: the root `tsconfig.json` has `files: []` (MS-11's report). Also run with `-p tsconfig.app.json` and reported. |

## Every `Dead code seen` and `Questions` entry from the series

| From | Entry | What MS-15 does |
| --- | --- | --- |
| MS-00/01 Q1 | Span out of a row inside a frame is refused | Left for Miles. |
| MS-00/01 Q2 | A merge keeps the first box in tree order's id | Left for Miles. |
| MS-00/01 Q3 | A region with an unreadable `of` keeps its child | Left for Miles. |
| MS-02/03 Q | A collapsed box's padding | Left for Miles (MS-12 settled Collapse; the question of padding stays). |
| MS-02/03 Q | A narrow Across box drawn stacked | Left for Miles. |
| MS-02/03 Q | Sentences in place of `tileName`'s kind words | Left for Miles. |
| MS-02/03 Dead | A second `tileName` in `useBuildActions.tsx` | Kept: it is used (Remove's sentences) and its rules differ (no file name). Left for Miles whether to merge them. |
| MS-04 Q (3) | Lines inside a box; the Grid's middle column; ports through notes | Left for Miles. |
| MS-05 Q | `useDevMap` still draws the old map: move it now or in MS-15? | Moved: `useDevMap` draws the composer's Sessions view as it is now, the map editor on the fixture, writing nothing. |
| MS-05 Q | Fit to screen keeps the column's full height | MS-13 answered (Fit only when wider). Nothing to do. |
| MS-05 Q | The panel beside the reader's canvas on wide screens | Left for Miles. |
| MS-05 Dead | `readerMapDirection` passed to `SessionMapColumn` by `ReaderMap` | Removed, with the `direction` prop. |
| MS-05 Dead | `SessionMapPanel`, `openInBuild`, `openTileInBuild` only used by the Architecture view | Kept: the Architecture view still draws them. |
| MS-05 Dead | `Drawing`, `Legend`, the direction switch used only by `useDevMap` and a column with no canvas | Removed, with their recipes, copy and tests. |
| MS-06 Q | Map steps in the build's history | Left for Miles. |
| MS-06 Q | More spots for Place on map | Left for Miles. |
| MS-06 Dead | `SessionMapColumn`'s `canvas` prop no longer used by the composer | Kept: `ReaderMap` uses it. |
| MS-06 Dead | `MapCanvas`'s single-id `selected` | Already gone. |
| MS-07b Q (2) | Harness alone in a box head; Even out when even | Left for Miles. |
| MS-07b Dead | `matchSize(…, "height")` | Removed: nothing calls `matchSize` at all now, so the function, `cantMatch` and their tests go. |
| MS-07b Dead | `geometry.content` read only by tests | Kept, as MS-07b Part 2 said. |
| MS-08 Q | Lines to a lifted box with no place | MS-08b answered (hidden while moving). Nothing to do. |
| MS-08 Dead | `swapBoxes`, `insertBox` unused | Removed, with their tests. |
| MS-08b Q | ··· menus don't close on Escape or after a radio choice | Checked in the e2e run and reported. |
| MS-08b Q (2) | Copy style carries the label; menu stays open | Left for Miles. |
| MS-10 Q (2) | Reorder inside a session; switching layouts keeps the order | Left for Miles. |
| MS-11 Q (3) | One suggestion per map; boxes that can't be joined; the counter counts lines | Left for Miles. |
| MS-11 Dead | `MAP_CANVAS_COPY.hidden` | Already removed. |
| MS-11 Dead | `npx tsc --noEmit` checks nothing | Kept as the prompt's command; also run against `tsconfig.app.json`. Left for Miles whether to change the root config. |
| MS-12 Q (2) | Region corners default; a reader's disclosure for the maker | Left for Miles. |
| MS-13 Q (2) | Exact measure of far boxes; read-only below 1024 | Left for Miles. |
| MS-13 Dead | `readerMapDirection` only used by tests | Removed with its test. `mapOf` still reads `direction`. |
| MS-13 Dead | `SessionMapPanel` used by `DevMap` and `SandboxPage` | `DevMap` no longer draws it (the composer's Sessions view has no panel); `SandboxPage` still does. |
| MS-13 Dead | The legacy drawing's own Fit, direction and legend | Removed. |
| MS-14 Q | `lineStyles` and the two-way `style` aren't in `MapLayout` | Checked: they are not in the type. Left for Miles (adding them is a feature, not cleanup). |
| MS-14 Q | Replace map drops hidden lines | Left for Miles. |

## Plan

- Part 0: this file -> verified by: review.
- Part 1: `useDevMap` draws the map editor; the old sessions drawing (`Drawing`, `Legend`, direction switch, `direction`/`selected`/`onSelect` props) goes from `SessionMapColumn`; `readingOrder`, `joinedSessions`, `stageDays`'s re-export, `readerMapDirection`, `matchSize`, `swapBoxes`, `insertBox` and the unused recipes go; their tests go with them -> verified by: `npm test`, the importer table in the report, `npm run lint`.
- Part 2: the map editor its own chunk (lazy, loaded when the Map view opens); the audits run -> verified by: `npm run audit:size` (chunk sizes), `audit:contrast`, `audit:themes`, `audit:perf`, `audit:motion`.
- Part 3: `e2e/audit/map-sandbox.spec.ts`, the seven flows on `/dev/map-sandbox` -> verified by: the spec passing.
- Part 4: the series' Done list, line by line -> verified by: the report.
