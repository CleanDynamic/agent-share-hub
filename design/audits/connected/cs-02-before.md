# CS-02 plan

## Assumptions (checked at `bd17e91` on main)

- **CS-01 has not merged.** Main stops at CS-00 (`bd17e91`); `KeyText` and `KEY_TEXT_LAYER` are not in `tileRecipes.tsx`. The prompt says it runs after CS-01. CS-02 does not need the layer to work: the List's tiles are drawn as the composer draws them today, and the layer arrives for the build page with CS-01 because both draw the one tile. The pictures in `design/audits/connected/cs-02/` therefore show key text without the notepad layer.
- `BuildList` can be drawn with no maker callbacks (`StepTile.tsx`, `ConnectedDemo.tsx` do): yes, but not "read only" as a whole. Before this prompt it still drew the Rename, Move, Duplicate, Remove and Colour rows in a tile's `···`, the "Add a prompt" box in an empty build, and the suggestions to Accept or Dismiss. `reader` removes them.
- `BuildSteps.tsx` imported `Notepad` for titled boxes: yes, for `step.boxes` (Synth 08, `payload.text_boxes`). The composer's `BoxRow` (Synth 09) reads `step.boxTitles` (`payload.box_titles`), a different field. Both are rows on the tile in reader mode now.
- `useWidthTier`, `BETWEEN`, `useMinWidth`, `useIsPhone` are in `src/components/shell/useMinWidth.ts`; `BuildView.tsx` reads `BETWEEN.stack` (1024) and `BETWEEN.full` (1280).
- "The Details panel": the composer's is `DetailsPanel.tsx`, written for a maker's selection. The build page has none; its side column is What you need. CS-02 adds `ReaderDetails.tsx` (kind line, title, key words, harness, model, uses, "Open Step n") at the top of the side column from 1024 up.
- `#node-<id>` is read in `BuildPage.tsx` and scrolled to through `stepDomId(id)` = `step-<id>`. Tiles in reader mode carry `id="step-<id>"` and parts `id="step-<partKey>"`, so every caller (BuildPage, `StepsNeed`, `PhoneBuild`, Before you send it) keeps working.
- `npx tsc --noEmit` checks nothing in this repo (`tsconfig.json` has `files: []`); the check that means something is `npx tsc -p tsconfig.app.json --noEmit` (30 existing errors in the map modules, none in a file this prompt touches).

## What `StepsList` drew in its List, and where each piece goes

| Piece (old `BuildSteps.tsx`) | What it did | Now |
| --- | --- | --- |
| Heading `4 sessions · 6 prompts` with List \| Map | the build's facts, the switch | kept, above the List |
| `CostStrip` (audience reader) | the build's cost line when the maker shows it | kept, above the List |
| `SessionJump` (3 or more sessions) | chips that scroll to a session | kept; scrolls to the composer's session head |
| `StepCard` (prompt) | head `Step 4 · Prompt` with a type chip, the words (4 lines, "Read all"), Copy, "Paste in" panel, titled boxes, files, Response, "Used in" | the composer's tile; Copy is in the tile's `···`; Enter, double click or Details' "Open Step 4" opens the window; titled boxes are rows that open the notepad |
| "Paste in" rows (`Inputs`, `PasteRow`) | what a prompt takes in, with a link to the step that made it | **moves to the step's window (CS-04)**; the tile's Uses chips stay |
| "Attach" / "Put CLAUDE.md in your project" / "Import workflow into n8n" rows, Download links | where a file goes and its download | **moves to the step's window (CS-04)**; What you need keeps its Download |
| "Save what this step gives you as …" (`SaveLines`), "made in step 1" (`MadeFileRow`) | where a made file is kept | **moves to the step's window (CS-04)** |
| "Before you send it" | what to change before sending | already drawn by `FullPromptWindow`'s `renderBefore`; no longer also on the tile |
| `ReaderFacts` (Model settings, Variables, Limits, Output and destination, Sample run, a check's method, reviewer, scoring, model tested, evidence, a tool's permissions, plan, setup, alternatives, a dataset's columns, a repository's licence and more) | every optional detail, as rows on the tile | **moves to the step's window (CS-04)**; the composer's tile draws only its footer facts |
| `ComparisonBlock`, `EvalHarnessBlock`, a decision's label set, candidates and limit | pipeline detail | **moves to the step's window (CS-04)** |
| `CheckBlock` (description, criteria, failure notes) | the check's text on the tile | **moves to the step's window (CS-04)**; the tile keeps status and "Pass criteria" |
| `ContainerCard`, `InnerCard` (agent, team), "The team these made", "Copy the team", `OutsideWarning`, runs line | the team and its agents | the composer's team tile (`team-agents`, runs line, `OutsideWarning`); "Copy the team" moves to the tile's menu with CS-05; the "Several at the same time" and "Again until …" lines move to the window (CS-04) |
| `SentWith` (tiles sent with a step) | nested tiles | the composer's inner tiles |
| `ChatHead` / `ReaderSessionHead` (session head with Setup, Started with, goal, runs when, facts, together, outputs) | the session's lines | the composer's `SessionHead` and `SessionLines`, fed the reader's audience (cost only when Show readers is on), the goal, "runs when" and the setup count. The **Setup** and **Started with** panels, and the output links, move to the session's window (CS-04) |
| `WorkstreamHead` parts, folded parts | part heads | the composer's `WorkstreamHead` with the part's fold, no `ops` |
| `ResultCard` (link, picture, file, trained model, "from step 5") | the Result | the composer's Result tile (`ListResultTile`); the trained-model line, the picture and its caption move to the Result's window (CS-04) |
| `NO_STEPS_COPY` "No steps in this session" | an empty session | "No steps yet." (the composer's `EMPTY.steps`) |
| A lone session's head ("Session 1 · ChatGPT") | the harness | not drawn when it has nothing to say (the composer's rule, `dividers`); the harness is in What you need and Details |
| Post links opening a part's window (`useReaderPostLinks`), `#node-` focus, `#session-`, `#workstream-` | addresses | unchanged: same state, same windows |

## Plan

- Part 0: this file -> verified by: read against the code above.
- Part 1: `reader`, `openOnClick`, `onCopyStep`, `outside` on `BuildListProps`; a `ReaderContext` in `BuildList.tsx` -> verified by: `BuildSteps.reader.test.tsx` ("BuildList, read only").
- Part 2: `StepsList` renders `BuildList` (`reader`) with the build's steps, groups, `making`, parts and results; the heading, switch and Map stay; `#node-` still selects and scrolls -> verified by: `BuildSteps.test.tsx`, `readerSessions.test.tsx`, `readerParts.test.tsx`, `BuildView.test.tsx`, and the Playwright run.
- Part 3: a titled box row opens the read-only `Notepad` on the build page -> verified by: `BuildSteps.reader.test.tsx` ("a titled box row opens the notepad").
- Part 4: the old List's components removed (`StepCard`, `ContainerCard`, `InnerCard`, `ResultCard`, `ChatHead`, `ReaderSessionHead`, `Inputs`, `PasteRow`, `SaveLines`, `MadeFileRow`, `StepHead` and their recipes), the tests that read them re-pointed or skipped with a note naming CS-04 -> verified by: `npx tsc -p tsconfig.app.json --noEmit --noUnusedLocals` shows nothing unused in `BuildSteps.tsx`.
- Part 5: `ReaderSelectionProvider` and `ReaderDetails` in `BuildView`'s side column from 1024; `openOnClick` below 1024 and on a phone -> verified by: `BuildSteps.reader.test.tsx` ("the build page at each width"), at 1440, 1280, 1180, 1024, 1023, 900, 768 and 390.
- Part 6: `?shot=page` in `ConnectedDemo.tsx`, `e2e/audit/cs-02-page.spec.ts`, screenshots in `design/audits/connected/cs-02/`.
