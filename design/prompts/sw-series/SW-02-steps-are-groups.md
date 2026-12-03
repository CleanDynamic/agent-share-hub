# SW-02 · A step is a group

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** After SW-01 has merged. Read the README (Decisions 1 to 3) and `design/audits/sw/inventory.md` tables 2, 3 and 7. Pull main. Branch `sw-02-step-groups`. Open one pull request titled `SW-02 steps are groups`.

A builder who sends a prompt with a dataset, a repository link and a screenshot presses Enter once. Today the List numbers those as four steps. After this prompt they are one step, Step 1, holding four tiles, Step 1.1 to 1.4, and what came back follows as Step 1.5 and on. Each tile is still its own tile, drawn exactly as today, with its own window.

**This prompt changes behaviour, not the look.** The tile, the inner tile, the number badge, the notepad layer and the menus are drawn by the recipes CS-01 and CS-02 left. Nothing gets a new colour, size, radius, outline or spacing.

## Part 0: plan

The README's audit file and plan. Name the nesting store you will use (table 2) and every kind that cannot nest today with the reason. If a kind the README groups (dataset, repository, file, picture, pasted code, link, output) cannot nest, write the migration that lets it (written, not applied) and keep that kind as its own step until it is applied.

## Part 1: the model

A pure function in `src/lib/build/` beside `buildSteps`, `stepGroups(tree)`: for each top-level step of a session, the instruction tile, the tiles sent with it (its nested tiles and, for a prompt, its attachments in `attachments_at` order), and its outputs (its Result and the files it made), each with its number: the step's number for the group, and `n.k` for each tile in that order, by README Decision 15: the same scheme agents, teams and their prompts already use, so `stepGroups` and `graph.ts`'s `readStep` give one number to each piece and never two. A step with nothing sent with it and no outputs is a group of one and keeps its single number. Manual steps and checks are never grouped (`nestRefusal` refuses them as a parent; add that if it does not).

Step numbers count groups, so a build whose four tiles become one step renumbers the steps after it. The map's numbering, `#node-<id>` addresses, place lines (README Decision 10: "Step 6 · Prompt · 2 of 3 in Session 4 · …"), What you need and every count read from `stepGroups`. Tests: a group of four, a group with outputs, a lone prompt, a manual step after a group, renumbering, an old build with no nesting reads as today.

## Part 2: the List

- **Numbers.** A group's head shows "Step 1" in the existing number badge. Each tile inside shows its `1.2` in the badge's text, the way an agent inside a team shows "3.1". A lone step is unchanged.
- **No line per tile.** Today each tile inside a step reads "Attached to the step above" (`NEST_LIST_COPY.sentWith`), the same line on every tile. Inside a group it goes: the number badge (1.2) and the "Sent with it" and "Output" labels say it once. A tile's window keeps "Part of Step 2" (Part 4).
- **The group's line.** The instruction tile's place line follows README Decision 10. It carries no "sent with it" count here: the tiles are drawn right under it (Decision 11). Nothing else is added to the tile.
- **Order inside.** The instruction first, then the tiles sent with it, then the outputs, each as the inner tile CS-02 draws. A thin label in the existing inner-tile label style separates them: "Sent with it" and "Output", only when the group holds both.
- **Selection.** Selecting the group selects the instruction tile (`SELECT_RING`). Selecting a tile inside selects that tile only. Enter or a double click opens that tile's own window.

## Part 3: making and undoing a group

- `NEST_LIST_COPY.sendWithAbove` reads "Send with Step 2" (the step's number), and `ownStep` reads "Send separately". Same control, same place, same behaviour.
- **Sent together.** Where the List has a choosing mode (table 7), choosing two or more tiles of one session offers "Sent together" in the choosing bar when exactly one of them is a prompt or a trigger. It nests the others in it in the order they were chosen. On a computer with no choosing mode yet, add it to the tile's `···` menu as "Choose" (the same mode the phone uses), not as a new design.
- **Drop.** Dropping a tile onto a step offers "Send with Step 2", "Add to Session 2 setup" and "Its own step", in the List's existing drop menu if there is one, else in the tile's menu after the drop.
- The step's `···` menu gains "Send separately", which splits the group back into one step per tile in the same order.
- Every move is announced through the List's live region ("Sent with Step 2", "Sent separately") and can be undone with the List's existing undo.

## Part 4: the windows

The instruction's window (`FullPromptWindow` in both modes, `PartWindow` for a trigger) gains a section after the prompt, in the window's own section recipe: "Sent with it", one row per tile (kind, name, its one-line fact), each opening that tile's window. The tile's window gains a place line row "Part of Step 2" that opens the instruction's window. Back and Next between steps (the phone sheet, the arrows in the composer) move between groups, not tiles.

## Part 5: words

In this pull request, not later (README Decision 9):

- `design/prompts/cs-series/CONNECTIVITY.md`: the Step row in "A build and its pieces" reads "One instruction sent to the session's harness, with the tiles sent with it and the outputs that came back. Numbered Step 1; a tile inside it is Step 1.2 | A group of nodes, headed by the instruction's `node_id`". The README's vocabulary (Step 1.2, Sent with it, Output, Setup, Built in this session) joins its word tables, and "sub-step" and "attachments" (on screen) join "Words that are out".
- The comment label (CS-07) and notification words (CS-11) say "Step 1.2" for a tile inside a group; both work the number out when shown.

## Part 6: the map

README Decision 19.

- Send with Step n, Sent together, Send separately and a drop write `making.map_layout` in the same save and the same undo step as the List: the grouped tile's id leaves its box; freed tiles join the group's box after the instruction, in order.
- `mapLayoutOf` reads a stored id that is now inside a group as its group's tile. It is never drawn as "Removed from the build" and never left unplaced, so a reader never loses a tile.
- The map numbers groups and their tiles from `stepGroups`, in its own forms ("S2·3", "S2·3.1", README Decision 11 of the MS series).
- MS-10's Show: Files draws the tiles sent with a prompt and its outputs inside its map tile, numbered, as the List draws them (`tilePartsOf` offers Files when a step has any). Without Files the tile shows its counts (SW-03).
- The map file (`mapFile.ts`) writes each tile's id beside its number and reads by id first; a file whose ids don't match reads by number and adds one line: "The steps were renumbered since this file was made."
- Tests: grouping and separating keep every tile on a reader's map; one undo restores both the List and the map; an old layout naming a now-grouped id; an old map file read by number with the line.

## Part 7: phone

Under 768 the List's phone tiles hold the group the same way: the instruction tile, then its tiles as phone inner tiles, numbers as above. A tap opens the tapped tile's window as the phone sheet; its Back returns to the List at the group. A long press on a tile starts choosing as today, and the choosing bar offers Sent together. Check at 390 wide in both themes.

## Part 8: check

Tests for every part. Dev page: an agent's instructions and a team's agents keep the numbers they have today; a prompt with tiles sent with it inside a team's agent numbers one level further; `?shot=groups&build=grouped` before and after Sent together. Playwright: group four tiles with the keyboard, undo, Send separately. Screenshots at 1440, 1180, 900 and 390 in both themes into `design/audits/sw/sw-02/`, and the map (`/dev/map-sandbox`, a grouped fixture added beside `supportInbox` in `src/dev/fixtures/mapSandbox.ts`) before and after Sent together. `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`.
