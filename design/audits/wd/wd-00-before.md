# WD-00 before

Checked against `main` at `f9a9696` (MV-09 merged, #609). This session works on `claude/keen-franklin-q9e8t9`, the branch it was given, not `wd-00-foundation`.

## Assumptions

| Premise | Found |
| --- | --- |
| MV-09 has merged | True: `ee845af` and `d696330`, merged in #609 (`f9a9696`). |
| `EdgeTabs` and `edgeStack` exist and draw tabs on the List and the Map | True. `EdgeTabs` is `src/pages/site/build/EdgeTabs.tsx`; `edgeStack` is a module, `src/lib/build/edgeStack.ts` (`tabRows`, `tabsReach`, `EdgeTab`), not a function. The List draws them in `UsesTabs` (`BuildList.tsx`), the Map in `MomentMap.tsx`. |
| README Decision 7: the List and the Map read one function for their tabs | False today. The List builds its tabs in `UsesTabs` from `tabOfUse` and `takenOrderOf` (`BuildList.tsx`); the Map builds its own from `handoffOf` (`MomentMap.tsx`). Both draw with `EdgeTabs`. WD-04 needs the one function first; it should take it out of these two, not write a third. |
| Builder windows open at `sandbox?build=ca28&window=<kind>&question=<first\|review>` | True for agent, check, manual, team and tool, where an unknown `question` opens the first question. The session is the exception: it opens on its review for any `question` it does not know, so its first question is `&question=harness`. |
| Edit and reader windows open at `connected?shot=windows&window=<key>`, keys in `WINDOW_KEYS` | True. `edit-prompt` is `prompt-maker`, `edit-session` is `session`, and the readers are `prompt-reader` and `part-<kind>`. |
| `MODAL_WIDTH.standard` is 440, `PartWindow` 760 | True: every builder window and the prompt's reader window are 440, every `PartWindow` 760 (audit A-04). |
| `cleanExtras` and `registerCleaners` are in `tileExtras.ts`, the dataset cleaners in `sourceTiles.ts` | True. |
| A database check reads `node_type_registry`'s `fields` | No table has that name: the registry is `public.node_types`, its `schema.fields` (NS-P02). See step 4. |
| `areaStyle`, `FieldArea`, `RefinedTextBox`, `Notepad` | True, all four, in `modalRecipes.tsx`, `FullPromptWindow.tsx` and `src/components/brand/Notepad.tsx`. |
| `proposed.py` holds `PROMPT` and `LONG` | True. `PROMPT` is 35 words, as the reader picture says. `LONG` is 149 words; `proposed/prompt-builder-grown.png` labels it "163 words". The fixture keeps the words and its test says 149. |
| The proposed pictures say "Session 1 · Claude Code" | True; the prompt says Claude Code too, so the fixture's session is Claude Code (the SW fixture's Session 1 is Claude). |

## Part 0 step 2: the 40 windows

Every window still opens at its address and still matches its picture of 11 December 2026: same width, same height (each reference has 32 of margin round the window at scale 2) and the same pixels, to a mean difference under 0.6 of 255 for the 25 form and reader windows. The 15 progression windows differ by about 1% of their pixels, all in one band: the reference draws the question's heading focused, with the white box of finding F-10, which a headless browser's focus does not draw. Nothing else has moved. The Dusk 1440 pictures sit beside the references under Part 2.

| # | Window (`today/`) | Component today | File | Dev kit address (`/dev/kit/pages/…`, add `&theme=dusk`) | Width | Matches its picture |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `builder-edit-agent` | TileEditDialog › AgentEdit › AddAgentDialog › ProgressionWindow | `src/pages/site/compose/TileEditDialog.tsx` | `connected?shot=windows&window=edit-agent` | 440 | Yes |
| 2 | `builder-edit-check` | TileEditDialog › CheckEdit › AddCheckDialog › ProgressionWindow | `src/pages/site/compose/TileEditDialog.tsx` | `connected?shot=windows&window=edit-check` | 440 | Yes |
| 3 | `builder-edit-code` | TileEditDialog › CodeEdit › AddCodeDialog › ModalShell | `src/pages/site/compose/TileEditDialog.tsx` | `connected?shot=windows&window=edit-code` | 440 | Yes |
| 4 | `builder-edit-dataset` | TileEditDialog › DatasetEdit › AddDatasetDialog › ModalShell | `src/pages/site/compose/TileEditDialog.tsx` | `connected?shot=windows&window=edit-dataset` | 440 | Yes |
| 5 | `builder-edit-decision` | TileEditDialog › DecisionEdit › AddDecisionDialog › ModalShell | `src/pages/site/compose/TileEditDialog.tsx` | `connected?shot=windows&window=edit-decision` | 440 | Yes |
| 6 | `builder-edit-manual` | TileEditDialog › ManualEdit › AddManualStepDialog › ProgressionWindow | `src/pages/site/compose/TileEditDialog.tsx` | `connected?shot=windows&window=edit-manual` | 440 | Yes |
| 7 | `builder-edit-prompt` | FullPromptWindow, mode "maker" | `src/components/build/FullPromptWindow.tsx` | `connected?shot=windows&window=prompt-maker` | 440 | Yes |
| 8 | `builder-edit-repo` | TileEditDialog › RepoEdit › AddRepoDialog › ModalShell | `src/pages/site/compose/TileEditDialog.tsx` | `connected?shot=windows&window=edit-repo` | 440 | Yes |
| 9 | `builder-edit-result` | TileEditDialog › ResultEdit › AddResultDialog › ModalShell | `src/pages/site/compose/TileEditDialog.tsx` | `connected?shot=windows&window=edit-result` | 440 | Yes |
| 10 | `builder-edit-retrieval` | TileEditDialog › RetrievalEdit › AddRetrievalDialog › ModalShell | `src/pages/site/compose/TileEditDialog.tsx` | `connected?shot=windows&window=edit-retrieval` | 440 | Yes |
| 11 | `builder-edit-session` | SessionDialog › ProgressionWindow (review) | `src/pages/site/compose/SessionDialog.tsx` | `connected?shot=windows&window=session` | 440 | Yes |
| 12 | `builder-edit-system_prompt` | TileEditDialog › SystemPromptEdit › AddSystemPromptDialog › ModalShell | `src/pages/site/compose/TileEditDialog.tsx` | `connected?shot=windows&window=edit-system_prompt` | 440 | Yes |
| 13 | `builder-edit-team` | TileEditDialog › TeamEdit › AddTeamDialog › ProgressionWindow | `src/pages/site/compose/TileEditDialog.tsx` | `connected?shot=windows&window=edit-team` | 440 | Yes |
| 14 | `builder-edit-tool` | TileEditDialog › ToolEdit › AddToolDialog › ProgressionWindow | `src/pages/site/compose/TileEditDialog.tsx` | `connected?shot=windows&window=edit-tool` | 440 | Yes |
| 15 | `builder-new-agent-first` | AddAgentDialog › ProgressionWindow | `src/pages/site/compose/AddAgentDialog.tsx` | `sandbox?build=ca28&window=agent&question=first` | 440 | Yes |
| 16 | `builder-new-agent-review` | AddAgentDialog › ProgressionWindow (review) | `src/pages/site/compose/AddAgentDialog.tsx` | `sandbox?build=ca28&window=agent&question=review` | 440 | Yes |
| 17 | `builder-new-check-first` | AddCheckDialog › ProgressionWindow | `src/pages/site/compose/AddCheckDialog.tsx` | `sandbox?build=ca28&window=check&question=first` | 440 | Yes |
| 18 | `builder-new-check-review` | AddCheckDialog › ProgressionWindow (review) | `src/pages/site/compose/AddCheckDialog.tsx` | `sandbox?build=ca28&window=check&question=review` | 440 | Yes |
| 19 | `builder-new-code` | AddCodeDialog › ModalShell, ModalForm | `src/pages/site/compose/AddCodeDialog.tsx, src/pages/site/compose/ModalFrame.tsx` | `sandbox?build=ca28&window=code` | 440 | Yes |
| 20 | `builder-new-dataset` | AddDatasetDialog › ModalShell, ModalForm | `src/pages/site/compose/AddDatasetDialog.tsx, src/pages/site/compose/ModalFrame.tsx` | `sandbox?build=ca28&window=dataset` | 440 | Yes |
| 21 | `builder-new-decision` | AddDecisionDialog › ModalShell, ModalForm | `src/pages/site/compose/AddDecisionDialog.tsx, src/pages/site/compose/ModalFrame.tsx` | `sandbox?build=ca28&window=decision` | 440 | Yes |
| 22 | `builder-new-manual-first` | AddManualStepDialog › ProgressionWindow | `src/pages/site/compose/AddManualStepDialog.tsx` | `sandbox?build=ca28&window=manual&question=first` | 440 | Yes |
| 23 | `builder-new-manual-review` | AddManualStepDialog › ProgressionWindow (review) | `src/pages/site/compose/AddManualStepDialog.tsx` | `sandbox?build=ca28&window=manual&question=review` | 440 | Yes |
| 24 | `builder-new-prompt` | FullPromptWindow, mode "maker" (a prompt has no adding window: this is Step 3 of the bakery build) | `src/components/build/FullPromptWindow.tsx` | `sandbox?build=ca28&window=prompt` | 440 | Yes |
| 25 | `builder-new-repo` | AddRepoDialog › ModalShell, ModalForm | `src/pages/site/compose/AddRepoDialog.tsx, src/pages/site/compose/ModalFrame.tsx` | `sandbox?build=ca28&window=repo` | 440 | Yes |
| 26 | `builder-new-result` | AddResultDialog › ModalShell, ModalForm | `src/pages/site/compose/AddResultDialog.tsx, src/pages/site/compose/ModalFrame.tsx` | `sandbox?build=ca28&window=result` | 440 | Yes |
| 27 | `builder-new-retrieval` | AddRetrievalDialog › ModalShell, ModalForm | `src/pages/site/compose/AddRetrievalDialog.tsx, src/pages/site/compose/ModalFrame.tsx` | `sandbox?build=ca28&window=retrieval` | 440 | Yes |
| 28 | `builder-new-session-first` | SessionDialog › ProgressionWindow | `src/pages/site/compose/SessionDialog.tsx` | `sandbox?build=ca28&window=session&question=harness` | 440 | Yes |
| 29 | `builder-new-session-review` | SessionDialog › ProgressionWindow (review) | `src/pages/site/compose/SessionDialog.tsx` | `sandbox?build=ca28&window=session&question=review` | 440 | Yes |
| 30 | `builder-new-system-prompt` | AddSystemPromptDialog › ModalShell, ModalForm | `src/pages/site/compose/AddSystemPromptDialog.tsx, src/pages/site/compose/ModalFrame.tsx` | `sandbox?build=ca28&window=system-prompt` | 440 | Yes |
| 31 | `builder-new-team-first` | AddTeamDialog › ProgressionWindow | `src/pages/site/compose/AddTeamDialog.tsx` | `sandbox?build=ca28&window=team&question=first` | 440 | Yes |
| 32 | `builder-new-team-review` | AddTeamDialog › ProgressionWindow (review) | `src/pages/site/compose/AddTeamDialog.tsx` | `sandbox?build=ca28&window=team&question=review` | 440 | Yes |
| 33 | `builder-new-tool-first` | AddToolDialog › ProgressionWindow | `src/pages/site/compose/AddToolDialog.tsx` | `sandbox?build=ca28&window=tool&question=first` | 440 | Yes |
| 34 | `builder-new-tool-review` | AddToolDialog › ProgressionWindow (review) | `src/pages/site/compose/AddToolDialog.tsx` | `sandbox?build=ca28&window=tool&question=review` | 440 | Yes |
| 35 | `reader-check` | PartWindow, audience "reader" (TileBody) | `src/components/build/PartWindow.tsx` | `connected?shot=windows&window=part-check` | 760 | Yes |
| 36 | `reader-code` | PartWindow, audience "reader" (TileBody) | `src/components/build/PartWindow.tsx` | `connected?shot=windows&window=part-code` | 760 | Yes |
| 37 | `reader-dataset` | PartWindow, audience "reader" (TileBody) | `src/components/build/PartWindow.tsx` | `connected?shot=windows&window=part-dataset` | 760 | Yes |
| 38 | `reader-prompt` | FullPromptWindow, mode "reader" | `src/components/build/FullPromptWindow.tsx` | `connected?shot=windows&window=prompt-reader` | 440 | Yes |
| 39 | `reader-repo` | PartWindow, audience "reader" (TileBody) | `src/components/build/PartWindow.tsx` | `connected?shot=windows&window=part-repo` | 760 | Yes |
| 40 | `reader-session` | PartWindow, audience "reader" (SessionBody) | `src/components/build/PartWindow.tsx` | `connected?shot=windows&window=part-session` | 760 | Yes |

`builder-new-prompt` is not an adding window: a prompt has none. The audit filmed the maker's window on a saved prompt (Step 3 of the bakery build), and so does this row.

## Part 0 step 3: the reader windows the audit could not open (F-12)

`PartWindow` opened what `allParts(steps)` holds and the sessions, nothing else. Decided by Miles on 14 December 2026, after the first report: a built agent opens the agent's reader window, and a result gets a reader window of its own. Both are built (the follow-up commit), so this step now changes what a reader sees.

- **Agent step.** The WD build's Step 3 is an agent: `wd-agent`, and `sandbox?build=wd&window=agent-reader`.
- **Built agent.** The SW build's agent (`g10`, `part-agent`) is built by Step 2 (`made_by`), so it is not a step, and it opened nothing on the dev page or the build page (`BuildSteps` gave `PartWindow` only `steps={raw}`). `PartWindow` now takes `built` (`BuiltPiece[]`, from `view.built` on the build page, `builtBySession` on the dev page) and opens a built piece in the window its kind opens, with the place line `Agent · Built in Session 2 setup · Made by Step 2` (`PLACEMENT_COPY.builtInSetup`; "Built in this session" when its session has no number).
- **File.** A file is a step only when it is sent with one (`StepKind` "file", CA-04 P2). The WD build sends `categories.png` with Step 1 as 1.4: `wd-file`, and `window=file-reader`.
- **Result.** A result is not a step, so the build page's link, a Map click, its address and a quoting comment all set `part` to its node and opened nothing. `PartWindow` now takes `results` (`readerResults`, `view.results` on the build page) and draws a result's window: the place line is its output type (`resultTypeLine`, "Result · Deployed"), then the title, what it holds as its tile draws it (`ResultTileBody`: the link, the file, the pictures or the words), its caption, a trained model's line, and "Made by Step n" as a row that opens that step. Its footer has the comment count (`countsLine`), "Comment on this result" and Suggest an edit (Edit for the builder). Keys: `part-result` on the SW build, `window=result-reader` on the WD build.
- **A file's builder window** does not exist: `TileEditDialog` has no file case (Details edits a file), so the WD page has no `file-builder` state.

## Part 0 step 4: how a payload is stored and checked

From the browser to the database:

1. **Cleaned in the browser.** A tile's extra keys go through `cleanExtras(type, patch)` (`tileExtras.ts`): each key must have a cleaner registered for the type (`registerCleaners`), or it throws "That is not a field of this piece." The dataset's are in `sourceTiles.ts` (`description`, `use`, `format`, `record_count`, `columns`, `source`, `sample`, `licence`, `chunk_strategy`, `chunk_size`, `chunk_overlap`, `embedding_model`), and `datasetOf` reads them back. A prompt has no registered cleaner: its keys are written by their own setters in `composePrompts.ts` (`setPromptReply` writes `payload.reply`, at most `REPLY_MAX` 4,000).
2. **Written whole.** `upsertNode` (`nodes.ts`) upserts the row into `build_nodes` with the whole `payload`, after `checkRows` merges a node changed in another tab.
3. **Stored as it comes.** `build_nodes.payload` is `JSONB NOT NULL DEFAULT '{}'` (`20260823120000_build_record_core_schema.sql`). Its only trigger is `trg_build_nodes_touch_updated_at` (SV-19), which touches `updated_at`. No trigger, check constraint, RLS policy or function reads a payload's keys, or `node_types.schema -> 'fields'`.
4. **The registry is read, never enforced.** `node_types.schema.fields` is read by `generate-build-layers` (to describe a node) and by the MCP connector's vocabulary (`supabase/functions/mcp/vocabulary.ts`), and by the help-copy migration. TF-07 (`20261017110000_tf07_document_fields.sql`) added `made_by` to the `document` row only to keep the registry honest; its header says "The app does not wait for this: nothing reads these fields from the database."

**Answer.** A new key in a dataset's payload needs only a cleaner (`registerCleaners("dataset", …)`) and its reading in `datasetOf`. A new key in a prompt's payload (`reply_kind`) needs only the setter that writes it, since a prompt has no cleaner. Neither needs a migration, so WD-06 and WD-11 write none. Registering the new keys in `node_types.schema.fields`, as TF-07 did, would only keep the describers' vocabulary complete; it is optional and changes nothing the app does.

## Part 0 step 5: every place a dataset's facts show

WD-09 changes each one.

| Place | File | What it shows today |
| --- | --- | --- |
| The tile's body, List and Map | `DatasetTileBody` in `src/components/build/tileBodies.tsx` | The description and the facts line |
| The List's card | `DatasetCard` in `src/pages/site/compose/BuildList.tsx` | `PlainCard` with `DatasetTileBody` |
| The tile's facts line | `tileLines.ts` (`facts.push(format, columns, records)`) | "CSV · 4 columns · 240 records" |
| The reader's window | `TileBody` case "dataset" in `PartWindow.tsx`, with `DatasetTileBody` | The tile's body again, then `partFieldsOf` |
| The reader's facts | `readerFacts.ts` (`datasetOf`: Record count, Format, Use, Source, Licence, Columns, Sample) | Each filled fact as a row |
| The Map's inside | `mapInside.ts` (Format, Records) | Two rows |
| The builder's sections | `tileSections.ts` (`S("source" …)`, description, use, format, record count, columns, sample, licence, chunking) | One section per key |
| The builder's optional rows | `datasetRows` in `src/pages/site/compose/detailsOptional.tsx` | Summary and editor per row |
| The edit window's current values | `datasetCurrent` in `src/pages/site/compose/tileEdits.ts` | The fields the window starts from |
| The adding window | `AddDatasetDialog.tsx`, and `addDataset` in `graph.ts` (`recordCount` › `record_count`) | The form |
| The renderer | `src/components/build/renderers/data.tsx` (`record_count` and `format` lead as a stat row) | The stat row |
| A comment's quote, a post's piece | `postRefs.ts` (`REF_KIND.dataset` "Dataset") | The kind word |
| Signals | `signals.ts` (`dataset`: "add the dataset itself, not only a description of it") | A completeness hint |
| Copy (BP-02) | `buildWords.ts`: every string of three words or more that is not in `NOT_WORDS` is copied. `source`, `format`, `licence`, `use` and `version` are in `NOT_WORDS`; `sample` and `description` are not. | The description and **the sample rows** |
| Download (BP-02) | `portable.ts` (`toMarkdown`): the whole payload | Every key, **the sample rows included** |
| Import | `buildFileImport.ts` (`dataset` is an importable type) | What a build file carries |
| The dev fixtures | `detailsKinds.ts`, `grouped.ts` | The kit's dataset |

Copy and Download both carry `sample` as it is stored. Once samples are private by default (Decision 10), WD-06 or WD-09 must keep them out of both until the builder publishes them.

## Part 0 step 6: every text box in a window

WD-03 changes each one.

| Box | Where | Scrolls inside today |
| --- | --- | --- |
| `areaStyle` | `modalRecipes.tsx`: `minHeight` (at least 64), `resize: "vertical"` | Yes, once the text passes its rows: a textarea's own scroll |
| `FieldArea` | `modalRecipes.tsx`, over `areaStyle`; used in every form window (`AddCodeDialog`, `AddDatasetDialog` ×3, `AddRepoDialog` ×3, `AddResultDialog`, `AddSystemPromptDialog`, `AddToolDialog` ×2, `AddTeamDialog`, `AddAgentDialog` ×3, `AddCheckDialog` ×3, `DecisionFields` ×4, `EvalHarnessFields`, `SessionDialog`, `SandboxCard` ×3, `PromptContextFields`, `ReferenceGroupWindow`, `OpenRequestDialog`) and `FullPromptWindow` ×3 | Yes, the same |
| `RefinedTextBox` | `FullPromptWindow.tsx`: `areaStyle` with `height` 120 (42dvh on a phone), `overflowY: "auto"`, `resize: "vertical"` | Yes: the prompt scrolls inside a 120 box (the long state shows it) |
| The progression's text answer | `ProgressionWindow.tsx`: `areaStyle(phone, 5 or 6, { resize: "none" })` | Yes, a textarea of 5 or 6 rows |
| `typedArea` | `refinedStyles.ts`: `minHeight` 64, `resize: "vertical"`; in `SessionExtrasFields` ×2, `AgentSetupFields`, `EvidenceControl`, `RuntimeFields` ×3, `detailsOptional` | Yes |
| `MoreDetails`' box | `MoreDetails.tsx`: `resize: "vertical"` | Yes |
| `AgentRuntimeFields`' box | `typedField` with `minHeight` 72, `resize: "vertical"` | Yes |
| `PartWindow`'s text well | `PartWindow.tsx` (`part-text`): `maxHeight` 320, `overflow: "auto"` | Yes: a long manual step, instructions or code scroll inside 320 |
| `PartWindow`'s body | `PartWindow.tsx`: `maxHeight: calc(100dvh - 120px)` on the window | The window's own scroll, as Decision 3 wants (its margin is 60, not `WINDOW_TOP` 48) |
| `Notepad` | `src/components/brand/Notepad.tsx`: a window of its own for one long field; its editor `overflowY: "auto"` at `calc(100dvh - 64px)`, its reader at `70vh` | Yes, but it is the place a long field is read or written in full (opened from `FieldArea`'s expand, `readerSections.tsx` and the prompt's response) |

## Plan

- Part 0: this file; `WINDOW_KEYS` gains `wd-agent`, `wd-file` and `part-result` -> verified by: `src/pages/dev/WdDemo.test.tsx` (every state opens a dialog) and the pictures `connected-wd-agent-*`, `connected-wd-file-*`.
- Follow-up (Miles' decisions): a built piece and a result open in `PartWindow` -> verified by: `src/components/build/PartWindow.built.test.tsx` and the pictures `part-agent-*`, `part-result-*`, `wd-result-reader-*`.
- Part 1: `src/dev/fixtures/wd.ts` and `/dev/kit/pages/sandbox?build=wd` (`WdDemo.tsx`, `WD_WINDOW_STATES`) -> verified by: `src/dev/fixtures/wd.test.ts` (nine steps in one Claude Code session; 1.2, 1.3, 1.4 sent with Step 1; the words; routing-plan.md taken in by Steps 2 and 5; the datasets in today's keys, accepted by `cleanExtras`; the second dataset's link, licence and use) and `WdDemo.test.tsx` (the List, and every state opens a window).
- Part 2: every window above at 1440 and 390, Dusk and Exhibition, in `design/audits/wd/wd-00/` -> verified by: the filming script's log (every picture has its window open) and the side-by-side table below.
- Checks: `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`.

## Part 2: baseline pictures

Every window above, and every WD window state, at 1440 and 390, Dusk and Exhibition: 69 windows, 276 pictures, and after the follow-up three more windows (`part-agent`, `part-result`, `wd-result-reader`), 12 pictures in `wd-00/`, named `<window>-<dusk|exhibition>-<1440|390>.jpg`, each a full viewport (1440 × 900, 390 × 844). Every picture was checked to have its window open.

**What has changed since 11 December 2026: nothing, before the follow-up.** The 40 windows are the same size and draw the same pixels as `today/` (Part 0 step 2); the only difference is the focus box the references draw round a progression's first heading (F-10).

### The 40 windows beside `today/` (Dusk, 1440)

| Window | `today/`, 11 December 2026 | Main now |
| --- | --- | --- |
| `builder-edit-agent` | ![today](../../reference/step-windows/today/builder-edit-agent.jpg) | ![now](wd-00/builder-edit-agent-dusk-1440.jpg) |
| `builder-edit-check` | ![today](../../reference/step-windows/today/builder-edit-check.jpg) | ![now](wd-00/builder-edit-check-dusk-1440.jpg) |
| `builder-edit-code` | ![today](../../reference/step-windows/today/builder-edit-code.jpg) | ![now](wd-00/builder-edit-code-dusk-1440.jpg) |
| `builder-edit-dataset` | ![today](../../reference/step-windows/today/builder-edit-dataset.jpg) | ![now](wd-00/builder-edit-dataset-dusk-1440.jpg) |
| `builder-edit-decision` | ![today](../../reference/step-windows/today/builder-edit-decision.jpg) | ![now](wd-00/builder-edit-decision-dusk-1440.jpg) |
| `builder-edit-manual` | ![today](../../reference/step-windows/today/builder-edit-manual.jpg) | ![now](wd-00/builder-edit-manual-dusk-1440.jpg) |
| `builder-edit-prompt` | ![today](../../reference/step-windows/today/builder-edit-prompt.jpg) | ![now](wd-00/builder-edit-prompt-dusk-1440.jpg) |
| `builder-edit-repo` | ![today](../../reference/step-windows/today/builder-edit-repo.jpg) | ![now](wd-00/builder-edit-repo-dusk-1440.jpg) |
| `builder-edit-result` | ![today](../../reference/step-windows/today/builder-edit-result.jpg) | ![now](wd-00/builder-edit-result-dusk-1440.jpg) |
| `builder-edit-retrieval` | ![today](../../reference/step-windows/today/builder-edit-retrieval.jpg) | ![now](wd-00/builder-edit-retrieval-dusk-1440.jpg) |
| `builder-edit-session` | ![today](../../reference/step-windows/today/builder-edit-session.jpg) | ![now](wd-00/builder-edit-session-dusk-1440.jpg) |
| `builder-edit-system_prompt` | ![today](../../reference/step-windows/today/builder-edit-system_prompt.jpg) | ![now](wd-00/builder-edit-system_prompt-dusk-1440.jpg) |
| `builder-edit-team` | ![today](../../reference/step-windows/today/builder-edit-team.jpg) | ![now](wd-00/builder-edit-team-dusk-1440.jpg) |
| `builder-edit-tool` | ![today](../../reference/step-windows/today/builder-edit-tool.jpg) | ![now](wd-00/builder-edit-tool-dusk-1440.jpg) |
| `builder-new-agent-first` | ![today](../../reference/step-windows/today/builder-new-agent-first.jpg) | ![now](wd-00/builder-new-agent-first-dusk-1440.jpg) |
| `builder-new-agent-review` | ![today](../../reference/step-windows/today/builder-new-agent-review.jpg) | ![now](wd-00/builder-new-agent-review-dusk-1440.jpg) |
| `builder-new-check-first` | ![today](../../reference/step-windows/today/builder-new-check-first.jpg) | ![now](wd-00/builder-new-check-first-dusk-1440.jpg) |
| `builder-new-check-review` | ![today](../../reference/step-windows/today/builder-new-check-review.jpg) | ![now](wd-00/builder-new-check-review-dusk-1440.jpg) |
| `builder-new-code` | ![today](../../reference/step-windows/today/builder-new-code.jpg) | ![now](wd-00/builder-new-code-dusk-1440.jpg) |
| `builder-new-dataset` | ![today](../../reference/step-windows/today/builder-new-dataset.jpg) | ![now](wd-00/builder-new-dataset-dusk-1440.jpg) |
| `builder-new-decision` | ![today](../../reference/step-windows/today/builder-new-decision.jpg) | ![now](wd-00/builder-new-decision-dusk-1440.jpg) |
| `builder-new-manual-first` | ![today](../../reference/step-windows/today/builder-new-manual-first.jpg) | ![now](wd-00/builder-new-manual-first-dusk-1440.jpg) |
| `builder-new-manual-review` | ![today](../../reference/step-windows/today/builder-new-manual-review.jpg) | ![now](wd-00/builder-new-manual-review-dusk-1440.jpg) |
| `builder-new-prompt` | ![today](../../reference/step-windows/today/builder-new-prompt.jpg) | ![now](wd-00/builder-new-prompt-dusk-1440.jpg) |
| `builder-new-repo` | ![today](../../reference/step-windows/today/builder-new-repo.jpg) | ![now](wd-00/builder-new-repo-dusk-1440.jpg) |
| `builder-new-result` | ![today](../../reference/step-windows/today/builder-new-result.jpg) | ![now](wd-00/builder-new-result-dusk-1440.jpg) |
| `builder-new-retrieval` | ![today](../../reference/step-windows/today/builder-new-retrieval.jpg) | ![now](wd-00/builder-new-retrieval-dusk-1440.jpg) |
| `builder-new-session-first` | ![today](../../reference/step-windows/today/builder-new-session-first.jpg) | ![now](wd-00/builder-new-session-first-dusk-1440.jpg) |
| `builder-new-session-review` | ![today](../../reference/step-windows/today/builder-new-session-review.jpg) | ![now](wd-00/builder-new-session-review-dusk-1440.jpg) |
| `builder-new-system-prompt` | ![today](../../reference/step-windows/today/builder-new-system-prompt.jpg) | ![now](wd-00/builder-new-system-prompt-dusk-1440.jpg) |
| `builder-new-team-first` | ![today](../../reference/step-windows/today/builder-new-team-first.jpg) | ![now](wd-00/builder-new-team-first-dusk-1440.jpg) |
| `builder-new-team-review` | ![today](../../reference/step-windows/today/builder-new-team-review.jpg) | ![now](wd-00/builder-new-team-review-dusk-1440.jpg) |
| `builder-new-tool-first` | ![today](../../reference/step-windows/today/builder-new-tool-first.jpg) | ![now](wd-00/builder-new-tool-first-dusk-1440.jpg) |
| `builder-new-tool-review` | ![today](../../reference/step-windows/today/builder-new-tool-review.jpg) | ![now](wd-00/builder-new-tool-review-dusk-1440.jpg) |
| `reader-check` | ![today](../../reference/step-windows/today/reader-check.jpg) | ![now](wd-00/reader-check-dusk-1440.jpg) |
| `reader-code` | ![today](../../reference/step-windows/today/reader-code.jpg) | ![now](wd-00/reader-code-dusk-1440.jpg) |
| `reader-dataset` | ![today](../../reference/step-windows/today/reader-dataset.jpg) | ![now](wd-00/reader-dataset-dusk-1440.jpg) |
| `reader-prompt` | ![today](../../reference/step-windows/today/reader-prompt.jpg) | ![now](wd-00/reader-prompt-dusk-1440.jpg) |
| `reader-repo` | ![today](../../reference/step-windows/today/reader-repo.jpg) | ![now](wd-00/reader-repo-dusk-1440.jpg) |
| `reader-session` | ![today](../../reference/step-windows/today/reader-session.jpg) | ![now](wd-00/reader-session-dusk-1440.jpg) |

### The WD build's windows

Not in `today/`, so with no picture to compare: the states of `/dev/kit/pages/sandbox?build=wd&window=<state>` (filed as `wd-<state>`) and the two new `WINDOW_KEYS` (`connected-wd-agent`, `connected-wd-file`).

- `connected-wd-agent`
- `connected-wd-file`
- `wd-agent-builder`
- `wd-agent-reader`
- `wd-check-builder`
- `wd-check-reader`
- `wd-code-builder`
- `wd-code-reader`
- `wd-dataset-builder`
- `wd-dataset-new`
- `wd-dataset-reader`
- `wd-dataset2-builder`
- `wd-dataset2-reader`
- `wd-decision-builder`
- `wd-decision-reader`
- `wd-file-reader`
- `wd-manual-builder`
- `wd-manual-reader`
- `wd-prompt-builder`
- `wd-prompt-builder-long`
- `wd-prompt-reader`
- `wd-prompt-reader-long`
- `wd-repo-builder`
- `wd-repo-reader`
- `wd-result-builder`
- `wd-session-builder`
- `wd-session-reader`
- `wd-tool-builder`
- `wd-tool-reader`
