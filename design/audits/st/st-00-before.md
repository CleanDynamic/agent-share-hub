# ST-00 before: how a step opens, what its window shows, what the viewer needs

Read on main at `75c08c0`. PV-05 has merged (`src/components/post/media/viewerRecipe.ts`, `PhoneViewer.tsx` and `DesktopViewer.tsx` are on main, and so are PV-06 and PV-07), so the series can run.

Short paths: `build/` is `src/pages/site/build/`, `compose/` is `src/pages/site/compose/`, `win/` is `src/components/build/`, `media/` is `src/components/post/media/`, `lib/` is `src/lib/build/`.

## Assumptions

### 1. The page numbers 19 steps, not 22

The most important finding. Since WD-11 (Decision 20) code a step made is its maker's output, not a numbered step (`sitsOffSteps` in `lib/graph.ts`, `stepGroupsOf` in `lib/stepGroups.ts`). The example build's head line reads "8 sessions · 1 agent · 19 steps · 24 Nov–1 Dec". `design/reference/step-viewer/source/steps.json` and both films count 22, because `make-steps.py.txt` holds its own number table. By the prompts' rule the page's numbering wins.

| `steps.json` | The page |
| --- | --- |
| 1 to 6 | 1 to 6 |
| 7, `src/engine/iht.ts` | 6.3, an output of Step 6 |
| 8, 9, 10 | 7, 8, 9 |
| 11, `tests/edge-cases.test.ts` | 9.2, an output of Step 9 |
| 12 | 10 |
| 13, the gifts code | 10.2, an output of Step 10 |
| 14 to 22 | 11 to 19 |

TR-02 will move made files inside their steps too, so the total will drop again: the tests and the walk read the page's numbering and write no total down.

A file a step made (3, 5, 12, 15) is still a numbered step, and it also has a place in its maker's group (3 is also 2.2).

### 2. How a step opens today

- **A step card in the List.** `clickStep` (`compose/BuildList.tsx:659`) selects, and also opens when `openOnClick` is set. `build/BuildSteps.tsx:957` sets it to `!detailsShown`, and `detailsShown` is `!phone && tier !== "stacked"` (l. 600). So:
  - phone, and any width below 1024: one tap or click selects and opens;
  - 1024 and up: a click selects (Details shows the step), a double-click opens (`BuildList.tsx:1763` for a prompt; l. 2317, 2455 and 2521 for the other tiles).
- **A piece inside a card** (6.2, 6.3) has a press of its own: at every width it only selects the piece (`compose/BuildList.tsx:948`, `1123` and `1188`: a nested tile, an attachment, an output), and the middle of Step 6's card is 6.2. A press on Step 6 is a press on its head, its title or its text.
- **Which window.** `openStep` (`build/BuildSteps.tsx:746`) selects, then opens `FullPromptWindow` when `windowPrompts` (`win/FullPromptWindow.tsx:192`) holds the step, and `PartWindow` for every other kind.
- **A tile on the Map.** `BuildSteps.tsx:1055` gives `MomentMap` `onRead={openStep}`, `onPick` at 1024 and up, and `clickReads` below it. One press opens below 1024; at 1024 a click picks and a double-click opens (`build/MomentMap.tsx:925`). `ReaderMap` (l. 1057) is drawn only when no session can be placed, and does the same through the same two handlers. The Map inside the picture viewer (`media/ViewerMap.tsx`) opens the step's window above that viewer.
- **A step carried in a post or a comment.** `src/components/post/AttachedStep.tsx` and `src/components/social/CommentWork.tsx` draw it with `PieceView` (`win/PieceView.tsx:154`). It opens no window: its link goes to `/b2/<slug>#node-<id>`, where the build page selects the step at 1024 and up, or opens its window below 1024. An OpenBuilds attachment is the same `AttachedStep`.
- **A link in the build's own post** opens the step's window with Back to the post (`fromPost` in `BuildSteps.tsx`).
- **Previous and Next in reader mode.** `neighbours` (`win/FullPromptWindow.tsx:197`) and `windowNeighboursOf` (`lib/windowPlace.ts`) move through every step in List order **including the pieces nested in steps** (6, 6.2, 7). The viewer moves through numbered steps only.

### 3. What the reader window shows, and its place in the viewer

`FullPromptWindow` in reader mode, in order (`RefinedBody`, l. 653):

| Section | Where it is read | Place in the viewer |
| --- | --- | --- |
| Eyebrow, "6 · Prompt" | `windowEyebrowOf` | Card head: number badge, kind |
| Title | `stepTitle` | Bottom block or panel title |
| Place line, "Session 3 · Claude Code · 25 Nov 2026 · 1 of 3" | `windowPlaceLineOf` | Place line. Its "1 of 3" counts the session's steps; the viewer's "Step 6 of 19" counts the build's |
| Previous and Next | `neighbours` | Swipe, arrows |
| Credit line | `CreditLine`, `win/stepWindowKit.tsx:80` | No place yet |
| Gaps line | `GapsLine`, l. 397 | No place yet |
| Inputs, under "Paste before you send it" | `InputsSection`, `win/EdgeSections.tsx:173`; `BeforeYouSend`, `build/BeforeYouSend.tsx:85` | Sent with it (Decision 2) |
| Attachments strip | `ReaderAttachmentStrip`, `win/AttachmentStrip.tsx:191` | Sent with it as chips; the pictures themselves have no place yet |
| Prompt, word count, Copy | `RefinedTextBox`, l. 327 | Card's prompt box; Copy is an action; the word count has no place yet |
| Message meta line | `MessageMetaLine`, `win/AttachmentStrip.tsx:181` | Card head |
| Response, and its "Used in" | `ReplyField`, l. 411 | Card, under the prompt; Used in |
| Part of | `PartOfSection`, `win/PartWindow.tsx:625` | Nested pieces are not items: the window opened above the viewer keeps it |
| Outputs | `OutputsSection`, `win/EdgeSections.tsx:197` | Made, Used in |
| Model, harness, day | `PromptFacts`, l. 458 | Card head (model), place line (harness, day) |
| Model settings, what the harness added, Variables | `PromptReaderSections`, `win/readerSections.tsx:156` | Card (Decision 2): effort in the head, variables in the box; the rest has no place yet |
| Output shape | `ShapeRead`, l. 364 | No place yet |
| "n words the reader changes" | `changesLine` | No place yet |
| Conversation | `StepConversation`, `win/stepWindowKit.tsx:132` | Sheet or panel |
| Comment count in the footer | `WindowCommentCount`, `win/stepWindowKit.tsx:108` | Pills or panel heading |
| Edit, Suggest an edit | `EditAction`, `win/stepWindowKit.tsx:181` | Pills or action bar |
| Back to the post | `FromPostNote`, `win/PartWindow.tsx:639` | No place yet |

`PartWindow` in order (the body is at l. 834 to 893): the same header, credit, Inputs, `Runs when`, cost lines, `TileBody` (l. 280), field rows (l. 196), Outputs, Part of, conversation, footer. Its bodies by kind:

| Kind | What it draws | Place in the viewer |
| --- | --- | --- |
| Code | `CodeReader` (`win/CodeReader.tsx:60`): the code, its file name, its versions and what changed | Card's code block; the versions have no place yet |
| File | `FileTileBody`: name, what it is, size, download | Card's file frame; the download has no place yet |
| Check | what was tested, passing, the result, runs, on fail, test cases | Card; on fail and earlier runs have no place yet |
| Agent, team | instructions, when it runs, starts, models, tools, helpers, answer shape, where it is defined | Card (instructions, runs); the rest has no place yet |
| Decision | questions, answer, certainty, called from, reads | Card (question, answer and its share); the rest has no place yet |
| Manual | `ManualTileBody`: its lines and its picture | Card; the picture has no place yet |
| System prompt | `SystemPromptTileBody` | Card's prompt box |
| Tool, repository, dataset, retrieval | their own bodies | Card, in the hairline box; the reference draws only the tool, as one line |

**`No place yet`**, all of it. By Decision 2 each goes under the Response in the card, drawn by the component the window draws it with today, in this order, and only when it has something in it:

1. The gaps line, the output shape, the changed words, what the harness added.
2. `Runs when`, cost lines and field rows.
3. The kind's own extra facts: code's versions, a check's on fail and runs, an agent's or a team's helpers, tools, answer shape and where it is defined, a decision's called from and reads.
4. Pictures: attachments and a manual step's picture. A file's download.
5. The credit line.

Two are not placed there: the word count is left out (the text is there in full), and Back to the post is Close, because the viewer opened from the post closes onto the post.

### 4. What the viewer needs, and where it is read today

- **Numbers.** The page uses neither `stepNumberOf` directly. It draws `step.number` from `buildSteps` (`lib/graph.ts`), and a piece inside a group from `stepGroupsOf` with `shownNumberOf` (`lib/stepGroups.ts`).
  - `src/lib/notifications/stepNumbers.ts:29` goes through the same groups and agrees with the page.
  - `lib/rebuildStored.ts:97` counts nodes in tree order, nested ones included. It does not agree with the page and must not be used here.
- **Uses and made by.** `usesOf` and `madeByOf` (`lib/graph.ts:553, 571`). The Map draws its lines from `Step.uses` and `madeByOfNodes` (`lib/mapMoments.ts:253`, files and code). `handoffOf` (`build/MomentMap.tsx:111`) turns those into "from" and "used in", but in Map moments, not step numbers.
- **What the window's Inputs leave out.** `tabOfUse` (`lib/stepEdges.ts:80`) finds a use's step among the numbered steps, so a use of made code (6.3) is dropped, and `src/engine/iht.ts` reads "Made here" in Step 6's window although five steps use it. The Map does draw those lines. The viewer follows the node tree (Decision 4), so it shows them.
- **Comments.** `useBuildComments` (`src/hooks/useBuildComments.ts`) reads the build's comments; `usePartCommentCounts` counts them by `node_id` through `countComment` (`src/lib/social/work.ts:282`), suggestions apart from the rest, deleted ones not at all.
- **The Result.** `readerResults` (`lib/readerSteps.ts:822`): the top-level `result` nodes, each named by its `summary`, then its `url`. A build can have several, or none.
- **The actions.** `win/pieceMenuModel.ts` orders them; `win/pieceActions.tsx` carries them; `build/BuildPage.tsx:800` fills in comment, suggest, edit, rebuild and save. Copy is the List's (`copyTextOf`, `build/BuildSteps.tsx:118`; `pieceCopy`, l. 923).

### 5. The parts the reference clones, as components

| Part | Component | Can it be drawn alone? |
| --- | --- | --- |
| Number badge | `NumberBadge`, `compose/tileRecipes.tsx:139` | Yes |
| Prompt box | `KeyText`, `compose/tileRecipes.tsx:228` | Yes. It has the tile's left margin unless `flush` on a phone |
| Response line | `RESPONSE_WORD`, `RESPONSE_LINE`, `compose/tileRecipes.tsx` | Styles, not a component, and the line is cut to one row. The viewer takes the colours and wraps |
| Code block | `CodeLines`, `src/components/code/CodeLines.tsx:40` (the window's; `CodeBlock` is the post editor's) | Yes. Its size comes from `style` |
| File chip | `OutputChip`, `build/EdgeTabs.tsx:77` | Yes: a name and an ink from `fileInk(order, theme)` |
| Comment box | `Composer`, `src/components/social/Comments.tsx:416` | No, it is private. `TextBox` (`commentControls.tsx:20`) is exported and `PhoneViewer`'s own `CommentBox` (`media/PhoneViewer.tsx:59`) is built from it, but posts to the build only. ST-02 gives that box a step |

### 6. Icons

`MobileIcon` has `copy`. It has no `suggest`; its `compose` is the same pencil, and `Glyph` has `pencil`. Use `MobileIcon`'s `compose`. No new icon is needed.

### 7. Smaller differences

- `SentWithSection` no longer exists. The WD and LC series replaced it with `InputsSection` and `OutputsSection` (`win/EdgeSections.tsx`).
- Two kind words differ: `steps.json` says "Connection" and "Done by hand"; the page says "Tool" and "Manual step" (`windowKindOf`).
- The sessions start folded, so the walk opens Session 3 before pressing Step 6's card.
- At 1440 a single click on a card only selects today. The desktop walk presses once, as the reference does, so ST-04 has to make that press open the viewer before the desktop walk can pass on the page.

## Plan

- Part 0: this file -> verified by: read against the code at the lines given.
- Part 1: a `STEP` group in `viewerRecipe.ts` with every step measure in the reference -> verified by: `viewerRecipe.test.ts`, each measure against the README, and the existing test that the recipe names no colour.
- Part 2: the reference walk moves to `e2e/step-viewer/film.spec.ts` as a phone test and a desktop test that drive the real viewer, each skipped until its layout is drawn -> verified by: `npx playwright test e2e/step-viewer --list` lists both, and a run skips both with their messages.
