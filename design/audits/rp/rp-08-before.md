# RP-08 plan

Written against `52c1e50c` (RP-07 on this branch). Comments with work in them are stored by RP-02's `build_comment_work` and `add_build_comment`, which are applied. Everything here still works where they are absent: the boxes then have no Attach work, and comments read as they do today.

## What is there today

- **The step viewer's row** is Suggest an edit (or Edit), Rebuild from here, Copy and Save in the panel, and Comment, Suggest an edit, Rebuild from here and Save on a phone. It has no Repost and no `...` menu.
- **Its place line** ("Step 4 of 15 · Session 3 · Claude Code") is plain words. The only link a context line knows is the whole line (VW-06's suggestion viewer).
- **`BuildViewers`** already keeps two layers at most, and goes back to a session from a step opened inside it. Only the Result uses it so far.
- **`SessionScroll`** already takes a row to put under each step (`under`). A press on a step's tile there does nothing.
- **The session's conversation** is the session's only. A step's own comments can be read only in the step viewer.
- **A comment box** is one of three: `Composer` (the build's page and every panel and sheet), the phone viewers' `CommentBox`, and the box under a comment for a reply (`InlineBox`). `Composer` can hold a quote, a suggestion or an output. None can hold the writer's own work.
- **A comment is inserted straight into `build_comments`** from the browser. The scan for keys is in the browser and reads the words, and a suggestion's or a text output's. It stops nothing else.
- **RP-05 has everything a piece of work needs**: `AttachWorkMenu`, `useOwnWork`, `OwnWorkInBox`, `OwnWorkTile`, `DraftStaysPrivate`, `CopyReader`, `attachedWork` and `checkBeforeSending`. The check takes a post or a reply.

## Assumptions

1. **The `...` menu is the piece menu**, limited to the five things the prompt names, in the piece menu's own order: Copy link, Discuss in a space, Add to a draft, Watch, Rebuild from here. Copy, Save, Comment and Suggest an edit are in the row already.
2. **Discuss in a space** closes the viewer and opens the page's own Start a post. Where the viewer was opened from a post there is no such page, so the window `RepostProvider` already holds opens it.
3. **Rebuild from here** goes where the row's button went, signed in or out.
4. **On a draft** (its builder only) the row stays Edit and Copy, with no `...`: none of the five applies.
5. **The phone's block keeps VW's shape**: context line, title, meta, pills. The `...` is beside the title, and there are five equal pills. Picture 20 draws the block a little differently; where they differ, VW wins.
6. **Only "Session 3" is the link** in the place line, underlined, with the session's real address. The rest of the line stays plain. A new tab opens the build page at the session.
7. **A step's number is the way into the step viewer from a session.** A press anywhere else on the tile does nothing, so text can be selected and links in it work.
8. **Back from a step returns to the same line**, because the session under it never went away.
9. **In a session, a comment goes to one place at a time**, and the box says which. What is typed for the session and for each step is kept apart for as long as the viewer is open. Closing the viewer ends it, as today.
10. **Going to another session** puts the conversation back on the session.
11. **Under each step there is no number at nought.** Repost is there only while reposts are live.
12. **Your own work in a comment is a build, a session or a step**, which is what the table takes. A part is refused in the menu's words, as in RP-05.
13. **Attach work isn't offered beside a quote, a suggestion or an output**, and those aren't offered once a piece is in the box. It isn't offered on Edit: a comment's words can be edited, its pieces can't.
14. **A reply to a comment can carry work too.** Its box is a comment box.
15. **The server's check runs before a comment is written when it carries a draft's piece.** It reads the words and the piece. The browser's own scan stays as it is.
16. **A signed-out reader sees no Attach work.** The box asks them to sign in, as today.
17. **A piece that has gone** says so where it stood, in RP-05's words.

## Plan

| Part | What changes | Verified by |
|---|---|---|
| 1 | `stepItems.ts`, `useStepActions.ts`, `StepViewer`, `StepMenu` (new); a `menu` on `ViewerItemDescription`, drawn by `ViewerPanel` and `ViewerBlock`; `RepostWindow` closes with Back; `discuss` on `Reposts` | `st02.phone.test.tsx`, `st03.desktop.test.tsx`, `rp-08.spec.ts` |
| 2 | `ViewerContext` takes a link inside its words; `StepViewerPlace` carries its session's key; `BuildViewers` passes the two ways through; `SessionScroll` opens a step from its number | `SessionViewer.test.tsx`, `stepViewer.test.ts`, `rp-08.spec.ts` |
| 3 | `StepFoot` (new) under each step; the session's conversation changes to a step's and back; what is typed is kept for each | `SessionViewer.test.tsx`, `Comments.test.tsx`, `rp-08.spec.ts` |
| 4 | `useCommentWork` and `CommentWorkPieces` (new) in `Composer`, `CommentBox` and `InlineBox`; `src/lib/social/commentPieces.ts`; `addComment` writes with `add_build_comment`; `checkBeforeSending` takes a comment; the comment shows its pieces | `commentPieces.test.ts`, `comments.test.ts`, `Comments.test.tsx`, `rp-08.spec.ts` |
| Checks | `e2e/reposts/rp-08.spec.ts`, scenes `20` and `23`, pictures at 1440, 1180, 900 and 390 in both themes; a comment with a draft's piece read as someone else and signed out | the walk |
