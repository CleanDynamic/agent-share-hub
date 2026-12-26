# RP-07 plan

Written against `318527d7` (RP-06 on this branch). The reader writes nothing new: it reads a build, its comments and its counts, all of which are there today. Repost shows when `repostsLive()` says so.

## What is there today

- **The step viewer shows one step at a time**, with a panel from 768 (`ViewerPanel`) and a block on a phone. Its card draws a step in full, but as its own card, not as the build page's tile.
- **A session opens as a window** on the build page: its facts, its goal, what it had to work with, and its steps as rows. Nowhere can its steps be read one after another in full. (`src/lib/build/sessionReader.ts` is that window's facts, so the reader's own files say `sessionViewer`.)
- **`PieceView` draws one step's tile** from a view already read, and `StepsFullContext` opens it. An open tile has its prompt and its response whole, and every line of a file it made. It still leaves out some of what it holds: a command shows two lines of what it printed, a plan its first two items, a code step no code, a dataset no sample.
- **RP-05's `CopyReader`** opens a copy of someone's session in one scroll. Its own notes say a session is to be read there and here in the same column.
- **Comments are read for a build, or for one step** (`CommentScope`). A comment can be on a session (`session_key`), and the tiles count those.
- **A session's card in a post** links to the session on the build page, and each step on it to that step there.
- **The browser's Back leaves the page** while a viewer is open. No viewer has an entry of its own.
- **`keepPlace`** (RP-06) holds what is being read where it is while something above it changes height.

## Assumptions

1. **One reader and one column.** `SessionScroll` draws a session's head and its open steps. The reader uses it for a build's session and `CopyReader` for a copy of one. A copied step or build stays as it is.
2. **Each step is its own region with its own `PieceView`**, so it can be named, drawn in any order, and have a row under it (RP-08).
3. **What "in full" adds is said once**, by a context the reader sets (`StepReading`). The build page, posts and the composer don't set it, so their tiles don't change.
4. **The fold is one rule**: over 200 lines, the first 40 and the last 20. The command window keeps its own 10 and 6. Show all stays open for the visit and has no Show less, as an open step has none.
5. **"Session 3 of 8" uses the build page's own numbers.** A session with no steps has nothing to read, so Previous and Next pass over it.
6. **The current step is the last one that starts above the reading line.** At the very end it is the last step. A step that was asked for is the current one until the reader scrolls, even where the page is too short to bring it to the top. Where nothing scrolls, it is the first, or the one asked for.
7. **Next starts at the top. Previous returns to where you were** in that session on this visit, or to its top.
8. **Result, after the last session, opens the step viewer on the Result**, over the session. Close comes back to the end of the session. A build with no result has no Result button.
9. **Back closes one layer.** Each open layer adds one entry to the browser's history, and takes it away again when it closes another way. The address doesn't change. The comments' sheet and the list of steps count as layers.
10. **A choice from the list glides** for as long as the viewers' own slide, and jumps under reduced motion.
11. **The build's title in the panel is a link** to the session on the build page, which closes the reader when you are already there.
12. **Without the columns for comments on a session**, the session's Comment is on its first step, as it is on the build page today.
13. **A press on a step's tile does nothing in this prompt.** RP-08 makes its number open the step viewer.

## Plan

| Part | What changes | Verified by |
|---|---|---|
| 1 | `src/lib/build/readSession.ts` (the sessions, the step being read); `src/components/build/sessionViewer/`: `SessionViewer`, `SessionBar`, `SessionScroll`, `BuildViewers` (which viewer is open over which); `CopyReader` takes the column | `readSession.test.ts`, `SessionViewer.test.tsx`, `CopyReader.test.tsx` |
| 2 | `SessionSteps` (the list and its search); `backLayers.ts` (Back closes one layer); places kept for the visit | `SessionViewer.test.tsx`, `backLayers.test.ts` |
| 3 | `stepReading.tsx` (the context, `LongLines`); `BuildList.tsx` and `tileBodies.tsx` ask it; `useDrawOrder.ts`; `keepPlace` | `stepReading.test.tsx`, `useDrawOrder.test.ts`, the slow walk |
| 4 | `useSessionActions.ts`; `ViewerPanel` and `ViewerBlock`'s pills; `CommentScope` takes a session; `StepViewerBuild` says who built it | `SessionViewer.test.tsx`, `Comments.test.tsx` |
| 5 | `openSession` in `pieceMenuModel.ts`, `PieceMenu`, `BuildSteps`; `Original` and `SessionFace` open the reader through `BuildViewer` | `pieceMenuModel.test.ts`, `Original.test.tsx`, `BuildSteps` tests |
| Checks | `e2e/reposts/rp-07.spec.ts`, scenes `21`, `22`, `24`, a build with sessions of 1, 3 and 80 steps, pictures at 1440, 1180, 900 and 390 in both themes | the walk |
