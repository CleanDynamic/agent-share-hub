# MS-10 before: inside a box

Run on `claude/ms-10-inside-a-box-kct97i` (the session's branch; the prompt names `ms-10-inside-a-box`), from main at `f632d14` (MS-09 merged in #535).

## Assumptions

| Prompt says | Found |
| --- | --- |
| The floating bar gets Stack, Across, Grid (the composer's `Segmented`), and a 2 or 3 columns control | README Decision 16 puts every control a later prompt gives the bar into its ··· menu, apart from Show. So Layout and Notes side are radio items in the box's ··· menu (`MoreItem` gains `checked`), not a `Segmented` on the bar. |
| MS-02 returns the width Across needs | Yes: `slotsOf(box, width, measure, "across")` gives `{ ok: false, needs }`, and `geometryOf` records it in `narrow` while drawing the box stacked. |
| Widen applies `moveEdge` first, if the neighbours have room | `moveEdges` and `sideEdge` in `compose/mapShaping.ts` (MS-07) wrap `moveEdge` for a box's right or left edge; used with `strict`, so a widen is whole or refused with its reason. |
| `allowedTileSlots` (MS-03) gives the allowed positions | Yes, in `mapOrder.ts`. But `orderFacts` chains every tile of a session to the one before it, so inside a box of one session no tile can ever move: every other slot is refused. Reorder is only possible among tiles with no session (or a Result beside tiles it isn't made from). Built as the prompt says; the board's "tiles 7 and 8 ran together" can't happen with today's facts. See Questions. |
| Indented tiles get the thin bracket from `canvasRecipes` | `canvasRecipes.ts` has no bracket. `INDENT_BRACKET` is added there; `INDENT_STEP` (24) already lives in `mapGeometry.ts` and `slotsOf` already indents Stack tiles by level. |
| "A title one step smaller" | `TILE_TITLE` is 15/600. On the map an indented tile's title is 13 (`textStep.meta`) with the same 20 px line, through `TileVariant.level`, so a tile's height doesn't change with its level. |
| Show: a checkbox per part the tile has (MS-00's table "What a tile can show") | On the map the cards only switch the text part and a prompt's attachments (`useShows`). Settings and Picture were never drawn. `tilePartsOf(step)` decides what is offered, and only parts the card can draw in place are offered: see Differences. Settings rows use `LIST_BOX` and `listRow` (README Decision 14). |
| Notes: `notes[tileId]`, drawn in the notes column with a leader | `slotsOf` places notes only when `notesSide` is set, and `MapCanvas` already draws them and their leaders. A note moved with `moveTile` travels (`tileDress`), but into a box whose notes are Off it wasn't drawn: the box now takes Right when a note arrives and it has no side. |
| "Enter on a selected box, then E" edits the title | Enter on a box already enters it (its first tile). E on a selected box edits the title; the ··· menu holds Edit title and Add or Edit explanation for the keyboard as well. |
| The composer's existing inline text field and its limits display | The map's field is `ExplanationField` (MS-09); the composer's `RenameField` has no limits display. `ExplanationField` takes a limit and a placeholder and shows "n left" in its last 20 characters, and is used for titles, explanations and notes. |
| Text boxes: `tiles: []` | Already allowed by the types and by `mapLayoutRefusal`; `orderRefusal` only reads tiles, so a text box takes part in no order check. `addTextBox` puts one above a node (or above everything). Tidy (MS-12) doesn't exist yet. |
| "Add note" on a tile's floating bar | Decision 16: in the tile's ··· menu on the bar. The Show checkboxes stay on the bar. |

## Plan

- Part 0: this file -> verified by: reading it against the code.
- Part 1: `setBoxLayout`, `setNotesSide`, `widenFor`; Stack, Across, Grid 2 and 3, Notes side in the box's ··· menu; the Widen offer -> verified by: `mapInside.test.ts` (layouts keep build order, Grid 3 fills row by row, widen), `MapInside.test.tsx` (Across offers Widen and widens, one undo step).
- Part 2: `reorderTile`, `slotIndexAt`, `nextSlot`; the line on a drag inside the tile's box (`useMoving`'s `within`), Alt and the arrows -> verified by: `mapInside.test.ts` (only allowed slots, refusal sentence), `MapInside.test.tsx` (Alt arrow announces).
- Part 3: `indentTile`; Tab and Shift Tab, a drag right or left by a step; the bracket and the smaller title -> verified by: `mapInside.test.ts` (max depth, first tile, order unchanged), `MapInside.test.tsx` (Tab).
- Part 4: `tilePartsOf`, `settingsRowsOf`, `toggleShow`; checkboxes on a tile's bar; Settings, Files and Picture drawn inside the card -> verified by: `mapInside.test.ts`, `MapInside.test.tsx` (offers only what it has, rows inside the card, the box grows).
- Part 5: `setTitle`, `setNote`; title, explanation and note fields, the placeholder for the maker only -> verified by: `mapInside.test.ts` (limits), `MapInside.test.tsx` (saves, reader mode shows no placeholder).
- Part 6: `addTextBox`; Text in the toolbar -> verified by: `mapInside.test.ts` (added, ignored by `orderRefusal`, moved), `MapInside.test.tsx`.
- Part 7: `npm test`, `npm run lint`, `npx tsc --noEmit`.
