# CS-05 · The piece menu

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** After CS-04 has merged. Read `CONNECTIVITY.md` section 4 ("The piece menu", "Origin and credit") and inventory table 4. Look at `03-piece-menu.png` and the open menu in `page-list.png`. Pull main. Branch `cs-05-piece-menu`. Open one pull request titled `CS-05 piece menu`.

One menu, the same items in the same order, on every piece of every size, everywhere pieces appear.

## Part 0: plan

The README's audit file and plan. For each item below, the function that does it today, if any.

## Part 1: `PieceMenu`

One component in `src/components/build/PieceMenu.tsx`, built on the composer's menu pieces (`MenuContent`, `MenuRow`, `menuSurface` from `src/pages/site/compose/`), taking `{ size: "build" | "part" | "session" | "step"; piece; build; viewerIsBuilder }`:

1. Copy (the prompt, or the piece's text in the order the List draws them)
2. Copy link (the piece's address, CS-06)
3. Comment on this <step | session | part>, or "Comment" for a build
4. Suggest an edit (the builder sees Edit)
5. Add to a draft (`AddToDraft.tsx`'s flow)
6. Save (`saved_items`, through the existing Save logic and `SaveMark`)
7. Rebuild from here (CS-09)

Items that don't apply to a size are left out, never greyed. Labels live in one `PIECE_MENU_COPY`. `WorkSize` from `src/lib/openbuilds/types.ts` is the size type.

## Part 2: where it goes

- The build page List: each tile's `···` (the read-only List from CS-02), each session head, each part head.
- The map (`StepTile` and the session `···` in `ReaderMap`).
- A quote or suggestion in a comment (CS-07 draws them; the menu goes on now wherever `StepStripTiles` or the tile appears).
- Attachments in OpenBuilds posts and replies: `PostStepMenu.tsx` converges on `PieceMenu`. Its "Reply on this step" becomes item 3 in a post; "Show replies on this step" stays as an extra item after a separator in a post only.
- Library items.

## Part 3: Copy, Save, Add to a draft

Wire the items that already have code behind them. Add to a draft keeps `attach.ts`'s rule: published work is referenced (`build_id` with `node_id`, `session_key` or `part_key`), drafts are copied as a snapshot, and copied nodes keep `source_ref`. Comment, Suggest an edit and Rebuild from here open the comment box or the composer as far as the code allows now; CS-07 and CS-09 finish them.

## Part 4: check

Dev page `?shot=menus`: the menu at each size and in each place. Tests: items and order per size; builder sees Edit. Playwright: open the menu with the keyboard on a tile, a session and a part. `npm test`, `npm run lint`, `npx tsc --noEmit`.
