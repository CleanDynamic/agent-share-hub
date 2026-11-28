# MS-09 · Sessions and parts: frames, opened frames, outlines

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** After MS-08 has merged. Read the README (Decision 17 especially), then `MODEL.md`: "How sessions and parts sit on the canvas" and "Grouping". Look at `06-sessions-and-parts.png` and `01-finished-map.png`. Pull main. Branch `ms-09-sessions-and-parts`. Commit at the end of every part. Open one pull request titled `MS-09 map frames and outlines`.

Regions are framed by default (`startFromBuild` makes them), and MS-07b already draws them so that no frame repeats a box and no name appears twice. This prompt lets the maker open a frame to interleave sessions, frame boxes again, outline loose boxes, and move or resize a whole region, all without bringing back the nesting MS-07b removed.

## The drawing rule this prompt keeps

From README Decision 17, as MS-07b built it:

- A session region holding exactly one box draws no frame; the box head stands for it.
- Two nested regions enclosing exactly the same boxes draw one frame with both names on its tab ("Part B · S3 Draft and send").
- No name appears twice in one nest.
- At most two frames are ever nested on screen: a part, then a session. After every action in this prompt, run the same rule again: an action that leaves a session with one box, or a part with one session, redraws as above.

## Part 0: plan

The README's audit file and plan. Confirm how MS-07b decides which frames to draw (the function and file), and reuse it everywhere here.

## Part 1: selecting and moving a region

1. A frame's tab selects its region. Where a region has no frame of its own (one box, or merged into a shared tab), its S badge or its part of the shared tab selects it.
2. The bar for a region holds Open frame (MS-07b's table); its ··· menu holds the region's other actions. For a shared tab, ··· names both regions ("Open Part B's frame", "Open Session 3's frame").
3. Dragging the tab moves the whole region, with MS-08's rules: only allowed places are offered, the map draws the result in place, blocked places explain themselves after 600 ms. Make sure `allowedDrops` accepts a region id.
4. A region's own outer edges resize it like a box (MS-07b: gutter drag and left and right handles; Ctrl or Cmd with arrows). Its contents keep their proportions.
5. The line under a frame's tab is the region's explanation, edited the way MS-10 edits a box's (build the shared field here if MS-10 hasn't, and reuse it there).

## Part 2: opening a frame

**Open frame** calls `openRegion`. The boxes stay exactly where they are and become loose siblings, so another session's box can be moved between them. Announce "Session 2's frame is open. Its boxes stay where they are." Then:

- Each of that session's boxes shows its session in its own head (S badge, name), since no tab says it any more.
- The same message offers **Outline** as a button, so membership can stay visible as a line instead of a frame.

## Part 3: framing again

In Sources, each part and session row gets two buttons, Frame and Outline, with accessible names "Frame Session 2" and "Outline Session 2". Frame is shown pressed when the region exists.

1. If the session's boxes already form a rectangle, `frameRegion` wraps them at once.
2. If they don't, the canvas draws the `proposal` in place of the layout (MS-07b's preview), with a bar: "Frame Session 2 by moving 1 box?" and Frame and Cancel. Nothing is stored until Frame. If the proposal would break the order, Frame isn't shown and the bar gives the reason instead.
3. A part frame can hold only whole sessions of that part, framed or not. Framing a part whose boxes are interleaved with another part's draws the proposal the same way, or gives the session that's in the way.
4. After framing, the drawing rule runs: a framed session with one box still draws no frame of its own; the region exists, and its button stays pressed.

## Part 4: outlines

1. **Outline** toggles the session's or part's key in `layout.outlines`.
2. An outline is a right-angled line hugging all of that session's or part's boxes, 8 px out from them, running through the gutters, redrawn whenever a box moves. Compute it in a pure function `outlineOf(geometry, boxIds)` in `mapLines.ts`: the boundary of the union of the boxes' rectangles grown by 8 px, simplified to right angles. Boxes that don't touch get one closed outline per touching group, joined by a dashed connector through the gutters.
3. Part outlines are dashed and session outlines solid; both quieter than frames. Both are `aria-hidden`; the box heads carry membership in words.
4. An outline is never drawn round boxes that a frame of the same region already encloses: a framed region shows its frame, an open one may show its outline, never both.
5. Outlines never stop anything moving.

## Part 5: tests

- Open a session frame: no box moves; each box head now shows its session; undo brings the frame back.
- Interleave: with S1 and S2 open, move S2's first box beside S1's last box; MS-08's rules still apply (placing it above tile 3's box when 3 uses 4 isn't offered).
- Frame again: when boxes form a rectangle it frames at once; when they don't, the proposal is drawn in place, moves the fewest boxes, and stores nothing until Frame.
- Drawing rule after each action, on `supportInbox` and `fiftyTiles`: no session frame round a single box; one shared tab where a part and a session enclose the same boxes; never more than two frames nested; no element text appearing twice within one frame's head and its boxes' heads.
- `outlineOf`: two touching boxes give one right-angled loop; two apart give two loops and a connector; no segment is diagonal; no outline crosses a box; a framed region draws no outline.
- A part frame is refused, with the session in the way, when another part's box sits inside it.

## Done when

- Frames open and close, outlines follow loose boxes, and regions move and resize, with MS-08's rules.
- The screen never shows a frame round a single box, a name twice in one nest, or more than two nested frames.
- `npm test`, `npm run lint` and `npx tsc --noEmit` pass.
