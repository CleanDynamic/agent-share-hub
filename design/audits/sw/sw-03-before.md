# SW-03 plan

## Assumptions (checked at `27ac847` on main, 7 December 2026)

- SW-02 has merged: `27ac847` is the merge of PR #570. `stepGroups`, `stepGroupsOf`, `groupPlaces`, `pieceLabel`, `parentNumberOf` and `STEP_GROUP_COPY` are in `src/lib/build/stepGroups.ts`.
- The List draws a group through `SentWithList` (`BuildList.tsx`); the map draws the same tile through `StepTile` with `TileVariantContext` `variant: "map"`, and today draws the tiles sent with a step too (inventory table 5). The variants map is `TileVariant` in `BuildList.tsx`, not in `tileRecipes.tsx`: the rule table goes in `tileRecipes.tsx`, as the prompt asks, and `BuildList.tsx` reads it.
- The feed strip is `StepStripTiles` (`components/vision/StepStripTiles.tsx`), fed by `tilesOf` (`components/post/postCardModel.ts`) from `CardNode` rows. `CardNode` has `parent_id` but not `made_by`; `NODE_COLUMNS` (`lib/openbuilds/cardWork.ts`) gains `made_by:payload->>made_by` so the strip can count outputs.
- A comment's snapshot is `PieceSnapshot` (`lib/social/work.ts`), cut to text, model and tool. `copyOf` (`components/build/savedPiece.ts`) already reads a step snapshot's `children` as nodes, so a snapshot that keeps the group's tiles as `children` is drawn by the same List with no new drawing code.
- `changedSince` compares the snapshot's title, text, model and tool with the live piece's: an old one-tile snapshot is therefore compared with the instruction only, which is what the prompt asks.
- `matchNodes` (`lib/build/rebuild.ts`) pairs nodes by carried identity, then structure under paired parents. Pairing a snapshot's tiles with the live group's goes by node id first (a snapshot keeps the ids), then by kind and order: the comment side has no `BuildNode` rows, so `groupChanges` pairs on what a snapshot holds and says so.
- `toMarkdown` (`lib/build/portable.ts`) labels each node by its path ("1.2"). `PortableNode` gains `step`, the page's number, beside `path`.
- `pieceMenuModel.ts` has the seven items and `PIECE_MENU_COPY.showReplies` as the post extra.
- `serialiseChangeSet` speaks in node types and titles ("Changed the prompt 'x'"); it has no move lines.
- Line up steps (`lineUpOf`, `postModel.ts`) works on `StepEntry` (top-level steps only).
- The session runs on branch `claude/clever-wright-j45yg0` (the environment's branch), not `sw-03-groups-everywhere`.

## Places (inventory table 5)

| Place | Variant | Receives | Gets the group from |
| --- | --- | --- | --- |
| Composer, List | `ListTile` (`list`) | the live tree's steps | `stepGroups` (SW-02, unchanged) |
| Build page, List and phone | `ListTile` (`list`), phone tiles | reader steps | `outputsOfFiles` and the steps' `sentWith` (SW-02, unchanged) |
| Map | `variant="map"` | a live `Step` | the step's `sentWith` and attachments; outputs passed in |
| Comment quote or suggestion | `list` through `PieceView` | the snapshot, or the live slice | the snapshot's `children` with roles; `groupChanges` for Changed since |
| OpenBuilds attachment | `list` through `PieceView` | the snapshot or a node id | as a comment's quote |
| Library | `list` through `PieceView` | a saved snapshot | as a comment's quote; `groupChanges` for the edited note |
| Use this, suggestion editor | `list` through `PieceView` | the suggestion snapshot | `groupChanges` |
| Post card strip | `variant="strip"` (`StepStripTiles`) | `CardNode` rows | the rows' `parent_id` and `made_by`, counted |
| Line up steps | `tileBox` cells | `StepEntry` per build | groups of one per top-level step, counts per group |
| Home, Builds, Activity | none | — | no step drawn (unchanged) |

## Plan

- Part 0: this file -> verified by: read against the code above.
- Part 1: `GROUP_VARIANT_RULE` and `groupCounts` in `tileRecipes.tsx`; the map draws the instruction only with "3 sent with it · 2 outputs" in its foot; the strip cuts its title at one line and carries the same counts -> verified by: `tileRecipes.groups.test.ts`, map and strip render tests.
- Part 2: a step snapshot keeps its group (`children` with `role` and `at`), over the limit keeps the instruction and "and 3 more sent with it"; `groupChanges(snapshot, liveGroup)`; Changed since names what changed; an old one-tile snapshot is compared with the instruction only; the output picker lists a step's tiles under it -> verified by: `groupSnapshot.test.ts`, `commentPieces` tests.
- Part 3: Copy for a group in the order Copy for AI uses; `toMarkdown` labels by `step`; "Open Step 2" for a tile inside a group -> verified by: `portable` and `pieceMenuModel` tests.
- Part 4: attach picker and replies on a group or tile; Line up steps group by group; Δ lines in group numbers; Library's edited note from `groupChanges` -> verified by: `rebuild`, `postModel`, `libraryModel` tests.
- Parts 5 and 6: dev page `?shot=everywhere&build=grouped` with Step 2; screenshots at 1440, 1180, 900, 390 in both themes into `design/audits/sw/sw-03/`; `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`.
