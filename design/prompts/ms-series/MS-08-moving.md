# MS-08 · Moving boxes and tiles

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** After MS-07b has merged. Read the README (Decisions 15, 16 and 17 especially), then `MODEL.md`: "Moving things" and "The order the canvas can never break". Look at `05-moving.png` and `04-order-and-two-way.png`. Pull main. Branch `ms-08-moving`. Commit at the end of every part. Open one pull request titled `MS-08 map moving`.

Drag a box, swap two boxes, move a tile between boxes, drag a tile in from Sources, and do all of it by keyboard. The rule for this prompt is **constrain, then explain**: a dragged thing can only settle somewhere allowed, so a maker never makes a move the map then has to refuse. Reasons are given when someone lingers on a place that's blocked, not as a message after every drop.

## What exists now

- MS-03: `allowedDrops(layout, measure, facts, moving)` returns every candidate place with `allowed`, `reason` and `result`; `allowedTileSlots`; `orderRefusal`.
- MS-01: `insertNode`, `swapNodes`, `moveTile`, `placeTile`, `splitBox` with `newTiles`.
- MS-07b: one layout on screen (the preview is drawn in place of the stored layout), the bar and ··· menu table, readouts that say what they measure, containers that never repeat.

Confirm each in Part 0.

## Part 0: plan

The README's audit file and plan. Decide between `@dnd-kit/core` (already a dependency) and plain pointer events for the canvas, and say why. Whatever is chosen, places come from `allowedDrops`, never from a library's own collision logic.

## Part 1: dragging a box

1. Press on a box's head and move 4 px to start. The box lifts: a copy follows the pointer at its own size, slightly raised (the composer's existing lifted-tile shadow, if it has one; otherwise none). Where the box was, nothing is drawn yet.
2. At the start, call `allowedDrops` once for the box. Only **allowed** places are offered:
   - **Edges** where it can be inserted: a 4 px `t.evidence` bar along that edge, shown only near the pointer (within 120 px), so the canvas isn't covered in bars.
   - **Boxes** it can swap with: a dashed `t.evidence` outline when the pointer is over them.
3. **The map follows the pointer.** The nearest allowed place within reach (the nearest edge bar, or the box under the pointer if a swap is allowed) is the current target, and the canvas draws its `result` in place of the layout, as MS-07b draws previews. Moving the pointer changes the target; the map updates at once, with no animation.
4. **Blocked places don't take the drop.** Over a place whose candidate is refused, the target stays the last allowed one, and that place is dimmed. After the pointer rests on it for 600 ms, its reason appears by the pointer once ("Ship comes after Route", from MS-03's sentences). Moving on clears it.
5. **Release** applies the current target with an announcement ("Refund rules moved to the right of Classify."). With no target (the pointer never reached an allowed place, or it's outside the canvas), the box goes back and nothing changes.
6. The box keeps its explanation, notes, style and contents.

## Part 2: swap

Releasing over a box whose swap is allowed swaps them (`swapNodes`). Sessions that ran side by side can always swap; sessions in sequence can't, so their boxes are never offered as swap targets, and resting on one shows why after 600 ms ("Tile 7 uses tile 3, so S3 can't sit above S1.").

## Part 3: tiles

1. **Out of a box:** a tile's places are boxes of its own session (it joins in build order) and box edges (a new box is split there for it). Boxes of other sessions aren't offered; resting on one shows "Prompt 4 is in Session 2. This box holds Session 1." The last tile of a box doesn't lift: the press shows "Remove the box instead" under the pointer once.
2. **From Sources:** drag a tile row onto the canvas with the same places. Dropping on the right or bottom quarter of a box of its session splits that box and places the tile in the new half in one step (`splitBox` with `newTiles`), as `MODEL.md` describes.
3. Tiles inside a box keep their order and their indents; MS-10 owns reordering within a box.

## Part 4: keyboard

With a box or tile selected:

- M picks it up. Arrow keys move through the **allowed** places in reading order, and the map draws each one's result as it's reached. Blocked places are skipped; the first time a key skips one, its reason is announced.
- Enter drops; Escape puts it back.
- Every move announces where it went in plain words.
- Picking up and dropping is one undo step.

## Part 5: tests

- Box drags on `supportInbox`: S2 beside S1 allowed and applied; S1 below S3 never offered, and resting on it shows its reason after 600 ms; swap S1 and S2 applied; S3 never offered as a swap target for S1.
- While dragging, every box and tile id appears in the DOM exactly once (the lifted copy is `aria-hidden` and has no id).
- Tile drags: tile 5 is never offered S1's box; tile 2 into a new box split beside S1's box lands in build order; the last tile doesn't lift.
- From Sources: placing an unplaced tile splits correctly.
- Keyboard: pick up, a skipped blocked place is announced once, drop, undo.
- 200 random allowed drops on `fiftyTiles`: `orderRefusal` stays null and every tile is placed once.
- Drag start on `fiftyTiles` under 50 ms (MS-03's number); report it.

## Done when

- Boxes and tiles move by pointer and keyboard, and can only settle in allowed places.
- Reasons appear when someone rests on a blocked place, or skips one by keyboard, and never as a message after a drop.
- Only one layout is drawn at any moment.
- `npm test`, `npm run lint` and `npx tsc --noEmit` pass.
