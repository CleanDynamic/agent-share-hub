# MS-14 before: the map file

Run on `claude/new-session-e1e2j4` (the session's branch; the prompt names `ms-14-map-file`), from main at `4761b1c` (MS-13 merged in #539).

## Assumptions

| Prompt says | Found |
| --- | --- |
| `toMarkdown` in `portable.ts` turns a build into a document a model can act on; no uuid leaves the site | Yes. It works on a `PortableBuild` (the record tree), not on the composer's `Step`s, so `forChat` follows its rules (stable numbers, no ids) without calling it. |
| `buildfile.ts`: nothing silently dropped, bounded named repairs | Yes, both principles are in its header. `mapFile.ts` copies them. |
| `useBuildFileDrop.ts`: window-level, `defaultPrevented` lets a nearer handler win, size checked before the read | Yes, all three. `useMapFileDrop` is written the same way, without the node-type registry the Build File needs. |
| `OPENBUILDS_EXTRACTOR.md` kept true by `buildfileDocuments.test.ts` | Yes. Here the document is `forChat`'s output, so the test is `mapFile.examples.test.ts` over the two example files. |
| `REF_KIND` names kinds | Yes, `postRefs.ts`. It has no Result: a Result isn't a `Step`. "Result" comes from `MAP_FILE_COPY`. |
| `tileLinksOf` gives Uses, with "made by" and "tests" verbs | `TileVerb` has `tests` but no "made by". The example says "made by n" for a File or Code tile that uses another tile's output, and for a Result (its `from`). That is what `forChat` writes; every other link is the plain number. |
| `canBeSimultaneous` | On `OrderFacts` (`mapOrder.ts`). For the fixture it gives 15 tile pairs, not the example's six: `3 and 5`, `1 and 6`, `5 and 7` and others have no chain between them, and `7 and 8` (the example lists it) are one session, so not allowed. The code wins. A Result has no session in `OrderFacts`; the file puts it in its step's session, so a pair inside one session (8 and 9) is left out. Session pairs: `boxesCanBeSimultaneous` says S1 and S2 can't be (3 uses 4), so "S1 and S2" is not listed. |
| `Step.number` numbers tiles | For steps. A Result has no number (its tile shows a tick). The example calls the Result tile 9, so Results are numbered on after the last step's number, in order (`fileNumbers`). |
| Harness label | `sessionMapFor(...).sessions[].app` gives "Claude Code" and "Cursor" for the fixture, as the example says. |
| `workstreamLabel` gives "Part A" | Yes (with `part_labels: "letters"`); `sessionMapFor(...).parts[].label` holds it, `.name` the maker's name. `Frame:` takes either. |
| `splitBox`, `insertNode`, `orderProblems`, `orderRefusal`, `twoWayRefusal`, `slideToLevel`, `twoWayProblems`, `mapLayoutRefusal` | All exist with those names. `splitBox` refuses two sessions in one box when given `sessionOf`, so the parser calls it without, the way it means to. |
| Geometry needs a `Measure` | `parseMapFile` is pure, so it takes the canvas's measure when the editor has one, else `MAP_FILE_MEASURE`, the canvas's own estimates (tile 120, head 48, notes 200). |
| `MapLayout` holds `lineStyles` and a two-way `style` (README Decision 3, 18) | Neither is in `mapLayout.ts`: MS-08b did not add them. The file format has no line style, so nothing here needs them. |
| `modalRecipes.ts` | It is `modalRecipes.tsx`. The window is `SmallWindow` from `removePieces.tsx`, the composer's small window built on it. |
| Copy to clipboard says it through `announce` and a short toast | `announce` is `useAnnounce()`. The composer's copy toast is `buildHistory.notify(sentence, { undo: false })` (`copySetup`), so the page passes `notify` to `MapEditor`. |
| The map's column is "Sources" | It is "On the map" (README Decision 13). The left-out line says "the list on the left", as `removeBody` does. |
| The build's slug and the maker's handle | Not given to `MapEditor`. `SandboxPage` has `build.slug` and the profile's `username`; it passes them. |
| MS-01's random layout generator | Inline in `mapLayout.test.ts`, not exported. The examples test seeds its own (the same mulberry32) on the 50-tile build. |

## Plan

- Part 0: this file -> verified by: review.
- Part 1: `src/lib/build/mapFile.ts`: the format's types, `MAP_FILE_COPY`, the reader (`readMapFile`) -> verified by: `mapFile.test.ts` (header, rows, items, columns, settings, two-way, ignored text).
- Part 2: `forChat` and `writeMapFile` -> verified by: `mapFile.test.ts` (snapshot of the fixture's file, no `Step.text` in it, no uuid or email, simplified note).
- Part 3: `parseMapFile`: size, repairs, refusals, fixes, left out, final checks -> verified by: `mapFile.test.ts` (every repair, refusal and fix listed).
- Part 4: `useMapFileDrop.ts`, the toolbar's Copy for chat and Open file, paste -> verified by: `MapFile.test.tsx` (drop, wrong kind, too big before reading, nearer handler, clipboard, download name, paste).
- Part 5: the check window and Replace map -> verified by: `MapFile.test.tsx` (lists, Replace, Cancel, undo).
- Part 6: `mapFile.examples.test.ts` -> verified by: the example map, the guide's example per fixture, round trips, sloppy variants.
- Part 7: the component tests above, then `npm test`, `npm run lint`, `npx tsc --noEmit`.
