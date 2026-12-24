# VW-00 before: the viewers as they stand, the comment box, and what the six new viewers read

Read on main at `15271d41`. **PV-05 and ST-03 have merged** (PV-00 to PV-07 and ST-00 to ST-05 are all on main), so the series can run.

Short paths: `media/` is `src/components/post/media/`, `step/` is `src/components/build/stepViewer/`, `win/` is `src/components/build/`, `social/` is `src/components/social/`, `build/` is `src/pages/site/build/`, `lib/` is `src/lib/build/`. A number after a path is its line.

## Assumptions

### 1. The frame and panels

| What | Where | As it stands |
| --- | --- | --- |
| The way in | `media/MediaViewer.tsx` (`useMediaViewer`) | A Radix dialog; `useIsPhone` picks the phone's or the desktop's layout at 768 |
| The desktop frame | `media/DesktopFrame.tsx:96` (props), 203 (stage), 224 (counter), 233 (arrows), 236 (Close), 239 (panel) | Shared by both viewers. The panel is an `<aside>` 400 wide, 24 inside, `t.surface`, a 1 px `t.hairline` left rule, scrolling as one column |
| The phone frame | `media/PhoneFrame.tsx:23` | Shared by both. A vertical track and the round Close |
| PV's panel | `media/DesktopViewer.tsx:113` (`Lines`), 133 (`ActionBar`) | Byline, caption 17 on 24, step line; Rebuild, Like, Save, Share; the build's comments |
| PV's phone block | `media/PhoneViewer.tsx:43` (`PillRow`), 64 (`Caption`), 259 (the block) | Caption, step line, pills, comment box, on the shade |
| ST's panel | `step/DesktopStepViewer.tsx:29` (`Lines`), 45 (`StepBar`), 64 (`BuildBar`), 108 (conversation) | Place line, title, links, actions, the step's conversation |
| ST's phone block | `step/PhoneStepViewer.tsx:32` (`StepPills`), 54 (`StepBlock`), 70 (`ResultBlock`), 120 | Title, place line, links, pills, comment box |
| ST's card | `step/StepCard.tsx` | The step in the picture's place, or the Result |
| ST's sheet | `step/ConversationSheet.tsx` | 72% of the screen, holds the conversation |
| ST's items | `lib/stepViewer.ts` (`stepViewerItemsOf`) | Numbered steps in List order, then the Result |
| The measures | `media/viewerRecipe.ts`, pinned by `viewerRecipe.test.ts` | `VIEWER_PHONE`, `VIEWER_DESKTOP`, `STEP`, `VIEWER_TIMING`; no colour |

**How the panel's height eases:** `PanelLines`, `media/DesktopFrame.tsx:43`. On a change of item the old lines fade over the first half and the new over the second, while the box animates from the old lines' height to the new over `VIEWER_TIMING.panel` (260 ms, `STANDARD`). Under reduced motion it is immediate. VW-01 can keep it as it is.

**Where today differs from the one panel** (VW-01 changes these; VW-00 leaves them): pills 40 high with 20 icons, to 38 and 18; bar icons 22 on 44 targets, to 21 on 48; the title 17 at 600, to 19 at 650; PV's panel has no title and no count heading of its own zone.

### 2. The comment box today

| Where | Path | Grows? | Its Post |
| --- | --- | --- | --- |
| The build page and every `Comments` | `social/Comments.tsx:533` (`Composer`, private), on `ReferenceBox` (`social/commentControls.tsx:61`) | No. Two rows, and the reader drags the corner (`resize: vertical`) | A separate outline `Button` beside it, 675 |
| A step's conversation in the step viewer | the same `Composer` | No | The same. It is drawn **below** the comments when `scope` is set (498) and above them for the build |
| A reply, and an edit | `social/Comments.tsx`, `InlineBox` (its buttons at 1031) | No | "Post reply" and Cancel under it |
| The two viewers' phone foot | `media/viewerControls.tsx:37` (`CommentBox`), on `TextBox` | No. One row | A separate button beside it |
| The step window | `win/stepWindowKit.tsx:134` (`StepConversation`) | Draws no box: a Comment button that goes to the page's | |
| OpenBuilds, desktop | `src/pages/site/openbuilds/ReplyBox.tsx:356` | No. Three rows, dragged | Its own footer |
| OpenBuilds, phone | `src/pages/site/openbuilds/PhoneReplyBar.tsx:192` | Yes, to `FIELD_MAX_LINES` (5), by script | A round send |
| A suggestion's words, an output's text | `social/CommentWork.tsx:109`, 287 | No | Part of the composer |
| Older surfaces | `src/components/comments/ThreadedComment.tsx:143`, `src/components/article/comments/CommentThreadCard.tsx:230`, `src/components/content-detail/PrimitiveCommentDrawer.tsx:626` | No | Outside this series |

**Already in the repo:** a growing text area with the line being typed kept in view, `src/pages/site/compose/growingArea.tsx` (`growTo`, `keepCaretInView`, `useGrowingArea`). VW-01 should build `GrowingCommentBox` on it rather than write a second one.

### 3. Suggestions (VW-02)

- `lib/useThis.ts`: `USE_THIS_COPY` 22, `pairSuggestion` 93, `versionsOf` 132 (two or three versions, marked, and merged when they can be), `mergeWords` 218, `choicesOf` 229, `resultOf` 235, `creditPayload` 252. `markChanges` is `src/lib/social/work.ts:221`.
- `src/pages/site/compose/UseThisPanel.tsx` and `useUseThis.tsx` are the composer's. **Use this writes nothing from a page a reader sees.** Every button goes to `/compose/<build>?use=<id>`: `social/Comments.tsx:422`, `src/components/post/AttachedStep.tsx:151`, `src/pages/site/compare/ComparePage.tsx:66`, and OpenBuilds' compare window. `SandboxPage.tsx:507` reads the address and opens the panel; the write is one composer history step, the credit in the payload, then the suggestion marked used.
- So VW-02's bar has a choice to carry (`both`, `only`, `mine`) and no address that carries it: `?use=` names the suggestion only.
- `USE_THIS_COPY` has "Use this" and "Keep mine", and has no "Keep my later edit", "Current" or the reference's "Step 6 changed after @tom suggested this." (`threeLine` is longer).
- A suggestion can also change tiles of the group (`tileVersionsOf` 304, `planOf` 338). The reference draws no such suggestion.

### 4. Outputs (VW-03)

| Kind the data can hold | Where | Drawn today by |
| --- | --- | --- |
| Picture, video, audio, file: `MediaKind` | `lib/types.ts:74` | `win/MediaFigure.tsx:273`, 296, 315 (the browser's own audio controls), and a name for a file |
| Text and markdown documents | document nodes; `FileKind`, `lib/graph.ts:417` | The file tile (`win/tileBodies.tsx:172`) and `win/PartWindow.tsx` |
| Code | code nodes | `win/CodeReader.tsx` |
| Output kinds a step names | `lib/outputKind.ts:28`; `OUTPUT_TYPES`, `lib/graph.ts` | Their tiles |
| Attachments | `lib/attachments.ts:19` | Chips on the prompt |
| A comment's output (`media_path`, `media_kind`) | `OutputView`, `social/CommentWork.tsx:412` | Picture, video, or a link. Its kind is never audio (`mediaKindOf` 66), so audio is a file link |

- **Signed sources:** `signedMediaUrl` (`lib/media.ts:444`, one hour), kept by a query in `src/components/gallery/cardMedia.ts:439`; OpenBuilds signs its own (`src/lib/openbuilds/media.ts:38`).
- **HTML is stored as `text/plain` on purpose** (`lib/media.ts:148`, 207), so storage never serves a page that runs.
- **Nothing draws a PDF's pages and nothing draws a waveform.** There is no PDF library, and the series adds no dependency. VW-03 needs the README's fallback (a picture of the first page where one exists) for a PDF.

### 5. The live result (VW-04)

- `RESULT_KINDS` `lib/graph.ts:4086`, `resultLinkOf` 4112 (http and https only), the deployed detail 4134, `resultFactsOf` 4156, `resultOpenWord` 4205; `usesOf` 648, `madeByOf` 668.
- `ResultFrame` (`build/ResultFrame.tsx:18`, used at `build/BuildPage.tsx:337`) **is not a web frame**: it is a chip, a date and a border round evidence.
- The deployed link is `win/tileBodies.tsx:408` to 423: the host and "Deployed app".
- **The fixture's result (`N[26]`) says `kind: "deployed"` and holds no `url` and no `uses`**, so nothing on today's fixture can open the live result. The walk adds both.

### 6. Code (VW-05)

- `payload.source`, `filename`, `language`, `tool`, `made_by`.
- **A build can hold two versions of one file, which Decision 7 says it cannot.** `payload.based_on` names the version a file was changed from: `codeVersionsOf` (`lib/codeVersions.ts:25`), `laterVersionsOf` 55, `codeInsideOf` (`lib/codeInside.ts`: earlier, difference, used in, later), `lineDiff` (`lib/lineDiff.ts:21`), `codeViewOf` (`lib/codeReader.ts`). `win/CodeReader.tsx:60` already draws them. VW-05 should read `based_on` first and fall back to the same file name.
- The fixture's `iht.ts` has no earlier version. The walk adds one.

### 7. Rebuilds (VW-06)

- `lib/rebuild.ts`: `ChangeSet` 141, `matchNodes` 384, `changeSet` 582, `rebuildMarks` 724, `serialiseChangeSet` 1026.
- `src/hooks/useRebuildDiff.ts` is the **composer's** hook. The read page works its counts out in `build/BuildPage.tsx:477` to 513 and draws `RebuildsBody` (1271) and `RebuildsPanel` (1586).
- `src/pages/site/compare/ComparePage.tsx`, at `/b2/:slug/compare/:otherSlug` (`src/App.tsx`), pairs steps with `matchSteps` (`lib/compare`), **not** with `changeSet`. The two can disagree on which steps changed.
- **`changeSet` counts a copied reference as a change.** `forkBuild` points every reference in a copied payload (`uses`, `made_by`, `based_on`) at the copy's own nodes (`lib/fork.ts:161`), and `fieldChanges` (`lib/rebuild.ts:800`) compares the raw values. On the walk's rebuild, where three steps differ, it reports 22. Decision 8 rests on this function, so VW-06 needs the comparison to follow the pairs `matchNodes` already made. The fixture stores references as a real rebuild does and expects three, so the walk will catch it.

### 8. Dataset samples (VW-07)

- `DatasetFacts` `lib/sourceTiles.ts:116`, `datasetOf` 168, `datasetSampleShown` 293; `lib/datasetReader.ts`; `win/DatasetReader.tsx:55` already draws a `SampleTable`.
- **The row count is `record_count`, not `rows`** (`lib/sourceTiles.ts:174`). The fixture stores `rows: 240`, which nothing reads, so the panel's "240 rows" would not show from it; the walk's own rows add `record_count`.
- **A sample is at most 5 lines** (`DATASET_SAMPLE_MAX`, 104). The film shows 20.
- **A sample can be private** (`sample_public`). `datasetSampleShown` must be asked before the viewer opens one.

### 9. Running an artifact (Decision 5)

**The prompt says there is no `sandbox=` frame. There is one, hidden:** `src/lib/codeRunner.ts:39` sets `sandbox="allow-scripts"` on a `srcdoc` frame to run a code block's JavaScript in the older article editor (`src/components/article/blocks/CodeBlock.tsx`). It is never shown and its document has no CSP. The other frames hold video embeds or the site's own preview. No separate origin serves user content.

**Decided since:** a separate address, a second Netlify site serving `artifact-frame/`, named by `VITE_ARTIFACT_FRAME_URL` (series README, Decision 5).

What Decision 5 needs that does not exist:

1. **A place the page can run from.** `netlify.toml:40` is the site's CSP, Report-Only until it is made enforcing. A `srcdoc` or `blob:` frame takes its parent's CSP, and `script-src 'self'` with hashes would then stop an artifact's own inline scripts. `frame-src https:` also leaves out `blob:`. So it works today and stops the day the header is enforced, unless the artifact is served from a separate origin.
2. **A restrictive CSP for the framed document:** no network, no forms, no nested frames.
3. **The stored text read back and passed through the secret scan before it is shown.** The scan can run in the browser (`src/lib/secrets/scan.ts`, over `supabase/functions/_shared/secrets/kinds.ts`); nothing reads a stored output back through it.
4. **A picture of the artifact** for the fallback. An HTML output holds none.

### 10. The walks

- The prototypes were laid over the page by script and the walks drove them through `window.OV`, `SG` and `PK`. None of that is kept: the real viewers are pressed, swiped and clicked.
- **The page does not number 22 steps** (`design/audits/st/st-00-before.md`, section 1). The walks name steps by node and count none.
- The films' recording for the video (`design/audits/vw/walk/`) is not in the repo; `record-walkthrough.mjs.txt` makes it.
- The five-viewers walk is one film of five viewers built by five prompts, so it becomes one test per section and size, each with its own switch.
- Parts not drawn yet have no selector. `e2e/viewers/shared.ts` names them, as PV-00 and ST-00 did, and the prompt that draws a part uses the name or changes it there.

## Plan

- Part 0: this file -> verified by: `npm test`.
- Part 1: `PANEL`, `BLOCK`, `COMMENT_BOX` and one group per new viewer in `viewerRecipe.ts`. Nothing reads them yet, so nothing on screen changes -> verified by: `viewerRecipe.test.ts` pins them to the reference README, and its "names no colour" test.
- Part 2: the three walks and their fixture move to `e2e/viewers/` and drive the real viewers, each skipped until its prompt -> verified by: `npx playwright test e2e/viewers --list`, a run that skips with its messages, and a search that no file under `src/` names the fixtures.
