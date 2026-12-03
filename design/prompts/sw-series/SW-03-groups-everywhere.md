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
| Map | The instruction tile only, with its number. Its footer counts gain "3 sent with it" and "2 outputs" in the footer's own style, nothing at zero |
| Strip (feed cards) | The instruction tile only, key text cut at one line, counts as the map |
| Phone tile | The instruction tile, then its tiles as phone inner tiles, as SW-02 draws them in the List. In a feed card on a phone, as the strip |

"A tile carries no more than its counts" (4b) decides the compact variants: the tiles sent with a step are counted, not drawn. Opening the step shows them.

## Part 2: references and snapshots

- **A reference to a step is a reference to its group.** A quote, suggestion, attachment or saved item that names a step's instruction `node_id` reads the whole group from the live build. One that names a tile inside a group (Step 2.3) draws that tile, with its place line "Part of Step 2".
- **Snapshots carry the group.** Where a piece is stored as a snapshot (comment suggestions, post attachments of a draft, Add to a draft), the snapshot of a step holds the instruction and the tiles sent with it, in order, within the existing size limits (`post_attachments_snapshot_size`). Outputs are referenced, not copied. If a snapshot would pass the limit, keep the instruction and name the rest ("and 3 more sent with it"). Old snapshots of one tile read as before.
- **Suggest an edit** on a step lets the builder edit the instruction and the tiles sent with it, each in its own tile, as CS-07 draws one piece. A suggestion still covers one step.
- **Use this, rebuilds** (CS-08, CS-09) apply a suggestion or rebuild from a step to the whole group, paired tile by tile through `matchNodes`. Credit follows README Decision 14: "Suggested by" on each tile the suggestion changed. In a rebuild, a tile that moves from one group to another is marked Moved.

## Part 3: menus and addresses

- The piece menu (CS-05) on a group acts on the whole step: Copy copies the prompt, then each tile sent with it in order under its kind, in the order Copy for AI uses. Copy link copies the step's address.
- A tile inside a group gets the piece menu with size `step` acting on that tile alone, plus "Open Step 2" after a separator. Add it to `pieceMenuModel.ts` and `PIECE_MENU_COPY` as a contextual extra, the way CS-05 adds "Show replies on this step" for posts, so the seven items keep their order.
- Addresses (CS-06), by README Decision 12: `#node-<id>` of an instruction scrolls to the group and selects it, as CS-06 does for a step. `#node-<id>` of a tile inside a group scrolls to the group and selects that tile: at 1024 and up Details shows it; under 1024 its window opens, with Back reading "Back to Step 2". No new address form.
- Comment counts: a step's footer counts are the sum for the group; each tile's window shows its own.

## Part 4: phone

At 390 wide check each place in table 5: a Home card strip, a comment quote, a post attachment, the Library row, the build page. A group on the build page List uses SW-02's phone tiles; everywhere else uses the strip with its counts, and a tap opens the step's window as the phone sheet, with "Sent with it" and "Output" as its sections. Nothing scrolls sideways and no inner tile is narrower than the phone tile's minimum.

## Part 5: check

Tests: the variant rule table; a snapshot of a group and of a group over the limit; an old one-tile snapshot; Copy order for a group; addresses of an instruction and of an inner tile. Dev page `?shot=everywhere&build=grouped`: every place in table 5 with Step 2 of the fixture. Screenshots at 1440, 1180, 900 and 390 in both themes into `design/audits/sw/sw-03/`. `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`.
