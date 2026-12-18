# LC-03 before: one output, one colour, one name

Branch `lc-03-output-colour`, from `claude/ecstatic-galileo-wal0hw` (LC-00 to LC-02 in).

## Every place an output is drawn or named

| Place | File | Colour before (MV-03 `fileInk`) | Name before | LC-03 |
| --- | --- | --- | --- | --- |
| Tag on a tile's top and bottom edge (List) | `EdgeTabs.tsx`, tabs from `stepEdges.ts` `topTabsOf` / `bottomTabsOf` | yes | the step's title ("Homepage copy"), or the file's name | name is "Step 2 · Homepage copy" for a step's result (`outputNameOf`); a file keeps its file name; width stays cut at the tag's `nameCut` with "…" |
| Output item in its step | `BuildList.tsx` `OutputTile` | none | file name | title in the output's colour, 2px left edge, "Used in Step 2 and Step 5" at meta size; none of these when nothing uses it |
| Response line | `tileBodies.tsx` `ReplyBlock` (lean), `BuildList.tsx` | none | "Response" | label in the output's colour and "Used in …" beside it when a later step takes the step's result in |
| A later prompt or response naming a file | `BuildList.tsx` prompt text, `ReplyBlock` | none (plain words) | the file name as typed | `OutputProse`: a chip in the output's colour, `EdgeTabs`' tag style at its own size |
| Window Inputs and Outputs | `EdgeSections.tsx` rows (`RowTab`) | yes, same `row.order` | same `row.name` as the tag | follows the tag's new name; a reader's Inputs is headed "Paste before you send it" |
| Reader window Response heading | `FullPromptWindow.tsx` `ReplyField` | none | "Response" | "Used in …" chip in the output's colour beside the heading |
| "Before you send it" list in a reader window | `FullPromptWindow.tsx` (`before`) | none | "Before you send it" | not drawn when Inputs holds the same steps |
| Map visualiser tile edge tags and "Made" chips | `MomentMap.tsx` `MapTile`, `handoffOf` | tags yes (handoff colour); "Made" chip none | file name | unchanged: they are files, so they keep their file name (Decision 2) and colour, and "Used in" is already the tag's note. An output nobody uses stays an uncoloured "Made" chip |
| Map visualiser connectors | `MomentMap.tsx` | the map draws no connector from an output: the edge tag is the connection | | nothing to colour |
| Notifications, comment quotes | `commentPieces.ts`, `PieceView.tsx` | none | their own | not changed here: they name a piece, not an output (see Questions) |

## Decisions taken

- Decision 2 (file name when there is one, else step) is followed as the README recommends; it was not re-asked in this session.
- The prose chip matches files only, never a step name, so nothing in a sentence is turned into a chip by accident.
- A step's own files are not chips in its own words (the chip says "this goes somewhere later").

## Part 3 notes

Pictures in `design/audits/lc/lc-03/`: `c1-inputs` (List with the output item, tags and prose chip) and `m1-mv` (map visualiser) at 1440 and 390, Dusk and Exhibition. The other six reference pairs (c2-untitled, b1-step, b2-window, b2b-window, p2-map, m2-mv) were not filmed; the window change is covered by tests.
