# MV-08 · Saving the editor's changes to the draft

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** After MV-07 has merged. Read the README (decision 8) and how the composer saves `making` today (`setMapLayout` and friends in `src/lib/build/making.ts`, and the history `SandboxPage` uses for Undo and Redo). Pull main. Branch `mv-08-saving`. Open one pull request titled `MV-08 save Map edits`.

The source keeps editor changes in component state. Here they save to the draft.

## Part 0: plan

The README's audit file and plan. Name the function the composer uses to change `making` and record history, and how it autosaves.

## Part 1: one write path

Each editor action becomes one call through the composer's existing path, using MV-01's writers: a move writes `map_moments`; alignment, picture, picture size, fill, title and description write `map_boxes[sessionKey]` (a box's title stays in `sessions_meta[sessionKey].title`, where the composer keeps it); background writes `map_canvas`. Zoom is the viewer's own and isn't saved. A picture goes where the composer keeps other uploaded pictures for the draft; report where that is.

## Part 2: undo

Every saved Map edit is one step of the composer's Undo and Redo, labelled in its words ("Moved Step 9 later", "Changed Session 3's fill"), in a `*_COPY` object.

## Part 3: tests

Each action changes `making` as expected and nothing else; Undo restores the previous `making` exactly; reloading the composer shows the saved Map; the build page shows the same Map after Post.

## Part 4: check

`npm test`, `npm run lint`, `npx tsc --noEmit`. Playwright: edit, reload, see the edit; Undo, see it gone.
