# LC-07 before: the maps say each thing once

The session's branch is `claude/quirky-cori-5m1coy` (the README's name would be `lc-07-maps`), from `main` with LC-00 to LC-06 merged.

## Which component is which map

| Map | Component | Where |
| --- | --- | --- |
| The composer's Map lens | `MapEditor.tsx` over `MapCanvas.tsx` (maker mode) | `/dev/kit/pages/sandbox?build=wd&lens=map` (added here: the WD fixture had no Map lens) |
| The build page's map | `MomentMap.tsx` (MV-06). `ReaderMap.tsx` (`MapCanvas` in reader mode, `MapStack` on a phone) where a view has no sessions to place | `/dev/kit/pages/connected?shot=page`, then Map |
| The map visualiser | `/dev/map-visualiser` draws the build page's `ReaderMap` (the reference's `m1-mv` to `m3-mv`); `&shot=map` draws `MomentMap` | `/dev/map-visualiser` |

`MapEditor` draws its tiles through `MapCanvas`, and `MapStack` is `MapCanvas` stacked, so providing the facts in `MapCanvas` covers the composer, the wide build page map and the phone's stack.

## Part 0: the composer's Map lens with the WD fixture

Pictures: `lc-07/composer-map-before-*.png` and `lc-07/composer-map-b-before-*.png` (1440 and 390, Dusk and Exhibition). Every line that repeats, or could, as LC-00 listed them:

| Line | Component and copy key | What already says it | Rule | Now |
| --- | --- | --- | --- | --- |
| Box head "S1 Ticket router Claude Code" | `MapCanvas.tsx` `HeadText` | | | the head. Before LC-07 it provided nothing to its tiles: `MapCanvas` gave a tile only `outputsShown` (LC-02) and its own number and title (`saidByStep`) |
| A step title equal to its one-step session's title (connected fixture: Session 1 and Step 1 "Brand brief", on `ReaderMap`) | `BuildList.tsx` `TileTitle` (`useTitleSaid`) | the box head or the frame's tab | R1, Decision 5 | drawn twice on the canvas (LC-04 did it on the List and on `MomentMap` only). LC-07: gone |
| "Generated with Claude Code" on an artefact | `renderers/artefact.tsx` | the box head's harness | R1 | not in the WD fixture; on the canvas it would have stayed, since no harness was provided. LC-07: the head provides it |
| "Ticket router" (Step 3's title) | `TileTitle` | the session's title, "Ticket router" | | stays: the session holds nine steps, so Decision 5 does not apply (R2) |
| "Code prompt · Claude Code" (Step 7's kind line) | `tileLines.ts` `typeLineOf` | the box head's harness | | stays: the List draws the same kind line under the same session head, and WD-12 to WD-14 named code this way. Listed under Questions |
| "3 attached · 1 output" (Step 1) | `tileRecipes.tsx` `groupCounts` | | R2 | stays: routing-plan.md (1.5) is not a tile on this map, so nothing else counts it |
| "TypeScript · 5 lines" (Step 7) | `codeReader.ts` `codeLineOf` | | R2 | stays: the map draws no code |
| "Passed 38 of 40 · since 2 Nov", no "Last used" | `CheckCard`, `TileFoot` | the since line | R1 | already right (LC-04: `SAID_SINCE` only where the since line is drawn) |
| "On the map: 9 of 9 placed" and the nine "placed" rows | `SessionMap.tsx` column | | | stays: the editor's list of what is placed, beside the canvas, not a repeat inside it |
| The lines 1 to 2 and 1 to 5, which carry routing-plan.md | `MapCanvas.tsx` `Lines` | | R4 | grey. LC-07: in routing-plan.md's colour |
| "routing-plan.md" in Steps 2 and 5's text | `BuildList.tsx` `OutputProse` | | R4 | plain words: the map's tiles had no file names (`names` was `{}`). LC-07: chips, as on the List |

Phone (390): the composer's map draws the same canvas at its minimum width with "Open on a wider screen to arrange the map." and scrolls sideways; nothing more repeats there.

## Part 1: one rule set

- **`MapCanvas`** works out, for each box, what its head or the frame's tab draws (`saidOfBox`): the harness its side line names, and the session's title with how many steps the session holds when the head or the tab draws the title. Every tile in the box gets it, in the drawn tiles and in the measuring layer (`MapSaidContext`), merged with LC-02's `outputsShown`. The head says no model or date, so neither is provided.
- **`MomentMap`** already provided its box head's harness, model, date, title and step count (LC-04). Unchanged.
- **`ReaderMap`** draws `MapCanvas` or `MapStack`, so it needs nothing of its own.
- Checked against R2: "8 lines" and "Last used 6 Oct 2026" stay on the build page's map, where no code and no since line is drawn; "1 output" stays wherever the output is not its own tile.

## Part 2: lay out again

- `MapCanvas` measures each tile as drawn (MS-05), so with the same facts in the measuring layer a slot is as tall as its tile after a removal, and the lines are routed from the new geometry.
- `MomentMap` is laid out by the browser, so tiles shrink on their own. Its same-time lines were measured again only when the whole Map resized: now each tile is watched too.
- A tile that is an output a later step takes in (`outputUseOf`, the List's reader) gets, on both maps: a 2px left edge in its colour (an overlay in `StepTile`, so the card keeps its size), its title in the colour, and "Used in Step 4" at the right of its kind line, on the kind line's own row (`MapUsedIn`), so it never makes the tile taller. On `MomentMap` it keeps clear of the chevron over the tile's corner (`headRoom`). The Response line keeps its coloured label and no longer says "Used in" a second time on the map.
- On `MapCanvas`, a line that hands an output on (uses, reads, or a check's tests) is drawn in the output's colour, with an arrowhead of the same colour (`MapLine.carries`, `takenOrderOf`). Calls, starts after, defined in and a Result's line keep the canvas's ink.
- The tiles on both maps now get the build's file names, so a made file is named and chipped as on the List.

## Part 3

Pictures in `design/audits/lc/lc-07/`, at 1440 and 390, Dusk and Exhibition: `composer-map`, `composer-map-b` (the lower half), `p1-map`, `p2-map`, `m1-mv`, `m2-mv`, `m3-mv`. Each of the five pairs is beside its Proposed picture (`*-proposed-vs-now.jpg`, Proposed on the left), and the composer's map beside its before (`composer-map*-before-vs-now.jpg`). `film.cjs` films them.

Differences from the Proposed pictures:

- **"Used in" is at the top right** on the build page's map, as LC-07 says, not under the tile as `p1-map` and `p2-map` drew it, and it reads "Used in Step 4" in the output's colour rather than a chip, as `m1-mv` and `m2-mv` draw it.
- **The fixtures moved on** since 15 December: in the map visualiser, iht.ts is now Step 6's output rather than a tile (WD-11), so it is a counted output ("1 attached · 1 output") and the numbers after it are one lower.
- **A connector and its tile are one colour place, drawn for their own ground**: a line on the canvas takes the canvas's ink theme (the Dusk value on the default dark canvas) and a tile takes the page's. With an Exhibition page on a dark canvas the line is the lighter Dusk value of the same colour, so it reads on the canvas (3:1); in Dusk they are the same value.
- **A prompt whose made file is not its own tile** (WD Step 1, routing-plan.md) wears no colour itself: its lines carry the file's colour, and "1 output" stays.
