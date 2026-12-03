# SW-03 · Grouped steps everywhere a step is drawn

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** After SW-02 has merged. Read the README, CONNECTIVITY.md 4b ("One step tile, everywhere") and `design/audits/sw/inventory.md` table 5. Pull main. Branch `sw-03-groups-everywhere`. Open one pull request titled `SW-03 groups everywhere`.

A step now holds several tiles. Everywhere the CS series draws a step, it now draws the whole step: on the build page, on the map, in a comment's quote or suggestion, in an OpenBuilds post or reply, in Line up steps, on Home and Builds cards, in the Library and in Activity. The tile, its variants and its layers stay exactly as CS-01 left them.

## Part 0: plan

The README's audit file and plan, with one row per place in inventory table 5: the variant it draws (`ListTile`, `variant="map"`, `variant="strip"`, the phone tile), what it receives (a node id, a snapshot, a piece reference), and how it will get the group (`stepGroups` on a live tree, or the snapshot).

## Part 1: what each variant shows of a group

One rule per variant, in `tileRecipes.tsx` beside the variants map, so every place follows it without its own code:

| Variant | Shows |
| --- | --- |
| The List (`ListTile`), editor and build page | The whole group, as SW-02 draws it |
| Map | The instruction tile with its number, and "3 sent with it" and "2 outputs" in the footer's own style, nothing at zero. With Files ticked in MS-10's Show, the tiles sent with it and its outputs are drawn inside it, numbered (README Decision 19). On a phone the count is the default |
| Strip (feed cards) | The instruction tile only, key text cut at one line, counts as the map |
| Phone tile | The instruction tile, then its tiles as phone inner tiles, as SW-02 draws them in the List. In a feed card on a phone, as the strip |

"A tile carries no more than its counts" (4b) decides the compact variants: the tiles sent with a step are counted, not drawn. Opening the step shows them.

## Part 2: references and snapshots

- **A reference to a step is a reference to its group.** A quote, suggestion, attachment or saved item that names a step's instruction `node_id` reads the whole group from the live build. One that names a tile inside a group (Step 2.3) draws that tile, with its place line "Part of Step 2".
- **Snapshots carry the group.** Where a piece is stored as a snapshot (comment suggestions, post attachments of a draft, Add to a draft), the snapshot of a step holds the instruction and the tiles sent with it, in order, within the existing size limits (`post_attachments_snapshot_size`). Outputs are referenced, not copied. If a snapshot would pass the limit, keep the instruction and name the rest ("and 3 more sent with it"). Old snapshots of one tile read as before. Store each snapshot node with its role (`instruction`, `sent`, `output`) and its place in the group, inside the existing `snapshot` jsonb; no migration.
- **Suggest an edit** on a step lets the person suggesting edit the instruction and the tiles sent with it, each in its own tile, as CS-07 draws one piece. They can also add a tile to the group or take one out (swap the dataset, drop the screenshot): the suggestion box offers "Add a tile" and each tile's "Take out". A suggestion still covers one step; a change that reaches another step is offered as Rebuild from here (CS-07).
- **Changed since, for a group.** A quote or suggestion of a step compares its snapshot with the live group tile by tile, paired through `matchNodes`. It counts as changed when a tile was edited, added, taken out or moved within the group. The line names what changed, using the snapshot's numbers: "Changed since this comment · Step 2.3 edited, 1 tile added · See Step 2 now". A pure function beside `stepGroups`, `groupChanges(snapshot, liveGroup)`, returns the list; the comment and Use this both read it.
- **Old snapshots after grouping.** A snapshot made before SW-02 holds one tile and no roles. If its node now heads a group, compare it with the instruction only: tiles that SW-02's grouping put with it are not changes. It shows "Changed since" only if the instruction itself differs.
- **Use this on a group.** CS-08's three versions (the piece as it was, the suggestion, the piece as it is now) line up tile by tile in the group's order, read from `groupChanges`. A tile the suggestion added is marked Added and one it took out is marked Removed, in the marks CS-09 uses. The builder can take or leave each tile's change; what they take is one undo in the composer.
- **Outputs in a comment.** CS-07's "from Step 6 · Deploy" picker lists each step, then its tiles indented under it ("Step 2", "Step 2.4 · routing-plan.md"), so an output can come from the whole step or from one tile. The line under the output reads "from Step 2" or "from Step 2.4 · routing-plan.md", worked out from the stored `node_id` when shown. The picker on a phone is the site's phone menu with the same indent.
- **Use this, rebuilds** (CS-08, CS-09) apply a suggestion or rebuild from a step to the whole group, paired tile by tile through `matchNodes`. Credit follows README Decision 14: "Suggested by" on each tile the suggestion changed. In a rebuild, a tile that moves from one group to another is marked Moved.

## Part 3: menus and addresses

- The piece menu (CS-05) on a group acts on the whole step: Copy copies the prompt, then each tile sent with it in order under its kind, in the order Copy for AI uses. Copy link copies the step's address.
- **Copy for AI uses the page's numbers.** `toMarkdown` in `portable.ts` labels each piece with the number the page shows ("Step 2.3", README Decision 15) or its `pieceLabel` (Decision 17), never its storage path. The JSON keeps its path indices, since programs read them, and gains a `step` field with the page's number beside each path. A test: the markdown's "Step 2.3" is the piece the page calls Step 2.3.
- A tile inside a group gets the piece menu with size `step` acting on that tile alone, plus "Open Step 2" after a separator. Add it to `pieceMenuModel.ts` and `PIECE_MENU_COPY` as a contextual extra, the way CS-05 adds "Show replies on this step" for posts, so the seven items keep their order.
- Addresses (CS-06), by README Decision 12: `#node-<id>` of an instruction scrolls to the group and selects it, as CS-06 does for a step. `#node-<id>` of a tile inside a group scrolls to the group and selects that tile: at 1024 and up Details shows it; under 1024 its window opens, with Back reading "Back to Step 2". No new address form.
- Comment counts: a step's footer counts are the sum for the group; each tile's window shows its own.

## Part 4: what each place does with a group

- **OpenBuilds attach picker** (`AttachPicker.tsx`, CS-10). Choosing a step lists each step, then its tiles indented under it ("Step 2", "Step 2.4 · routing-plan.md"), as the comment's output picker does (Part 2). Picking the step attaches the whole group; picking a tile attaches that tile, drawn with "Part of Step 2". On a phone the picker is the site's phone menu with the same indent.
- **Replies on a step** (`PostStepMenu.tsx`'s Reply on this step and Show replies on this step, now the piece menu's post extra, CS-05). Replies on a step count and show those on the whole group; on a tile inside it, only that tile's. The reply's label reads "on Step 2" or "on Step 2.4", worked out when shown.
- **Line up steps** (`LineUpSteps.tsx`). Builds replied to a post line up group by group, read from `stepGroups`, with the tiles inside each group paired through `matchNodes`. A tile with no partner leaves an empty cell, never shifts the row. A build made before SW-02 lines up as groups of one, so it still lines up against a grouped build.
- **Rebuild cards** (Home, Profile, the source's Rebuilds list, `RebuildPost.tsx`, CS-13). `serialiseChangeSet` speaks in group numbers: "Δ Changed Step 2.3 tickets.csv", "Δ Added a tile to Step 2", "Δ Took a tile out of Step 2", "Δ Moved Step 3.2 to Step 2". The card's first Δ line, the rebuild page and Compare read the same lines. Δ lines already stored keep their words.
- **Library** (CS-13). A saved step gets the "edited" note when any tile of its group changes, is added or is taken out, read from `groupChanges`. A saved tile inside a step shows "Part of Step 2" and gets the note only when that tile changes.

## Part 5: phone

At 390 wide check each place in table 5: a Home card strip, a comment quote, a post attachment, the Library row, the build page. A group on the build page List uses SW-02's phone tiles; everywhere else uses the strip with its counts, and a tap opens the step's window as the phone sheet, with "Sent with it" and "Output" as its sections. Nothing scrolls sideways and no inner tile is narrower than the phone tile's minimum. Code inside an inner tile wraps or scrolls inside its own code block, never clipped at the tile's edge (today traceback and code tiles inside a group are cut off on a phone).

## Part 6: check

Tests: the variant rule table; a snapshot of a group and of a group over the limit; an old one-tile snapshot, including one whose node now heads a group and must not show Changed since; `groupChanges` for an edited, an added, a taken-out and a moved tile; a suggestion that adds a tile and one that takes one out, through Use this; the output picker choosing a step and a tile; the attach picker attaching a group and a tile; reply counts on a group and on a tile; Line up steps with a grouped and an ungrouped build; the Δ lines for an edited, added, taken-out and moved tile; the Library edited note for a group and for a tile; Copy order for a group; addresses of an instruction and of an inner tile. Dev page `?shot=everywhere&build=grouped`: every place in table 5 with Step 2 of the fixture. Screenshots at 1440, 1180, 900 and 390 in both themes into `design/audits/sw/sw-03/`. `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`.
