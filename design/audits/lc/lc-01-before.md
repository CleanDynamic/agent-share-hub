# LC-01 before: the words

Branch `lc-01-words`, from main at `74c7320` (LC-00 merged).

## Scope

LC-01 changes words only. Rows of the README table that remove a line (Part of Step 1, Output, Last used, Generated with, Sent from, Code · 8 lines, the "3 attached" heading and the strip counts) are LC-02, LC-04 and LC-05 and are not touched here. "Paste in" becomes the step's name as a line; the chip under one heading is LC-05. The result footer's layout is LC-06; its words ("From Step 9", "Open site") are here.

## Rows, where they live, what else uses them

| Today | Becomes | `*_COPY` / site | Also used by |
| --- | --- | --- | --- |
| Length: 3 messages | 3 messages | `sessionFacts.ts` `sessionDetailLines` | `sessionFacts.test.ts`, `BuildSteps.sv30.test.tsx` |
| Add a prompt to this agent | Add a prompt | `BuildList.tsx` `LIST_COPY.placeholderAgent` (the GhostAdd label read the literal) | `BuildList.test.tsx`, `BuildList.lighter.test.tsx` |
| Remove step | Remove (name "Remove Step 3") | `componentMenus.ts` `MENU_COPY.removeTile`, `removeStep(n)`; `RemoveRow` takes `ariaLabel` | `ca20.p6.test.tsx`, `ca20.p8.test.tsx`, `BuildList.test.tsx` |
| Passed 38 of 40 rounds · since 2 Nov | Passed 38 of 40 · since 2 Nov | `graph.ts` `checkStatus` | tests of check tiles |
| Copy prompt | Copy (name "Copy the prompt of Step 4") | `FullPromptWindow.tsx` `FULL_PROMPT_COPY.copy`, `copyAria` | `FullPromptWindow*.test.tsx`, `modalBoards.test.tsx` |
| What the app added | What Claude Code added / What was added | `readerSections.tsx` `READER_SECTION_COPY.applied`, `appliedBy`, `appliedHeading(harness)` | `FullPromptWindow.optional.test.tsx` |
| It could see | Could see | `readerSections.tsx` `couldSee` | same |
| Connectors used | Connectors | `readerSections.tsx`, `attachments.ts` `connectors` | same |
| Output of 2 · Homepage copy | Step 2 · Homepage copy | already gone (WD-04); `EdgeSections.test.tsx` asserts it | |
| Paste in: what step 2 gave you | Step 2 · Homepage copy | `FullPromptWindow.tsx` `uses[].paste` | `readerSteps.test.ts` (asserts "Paste in" absent in teams) |
| Comment on Step 4 (inside Step 4's window) | Comment (name "Comment on Step 4") | `stepWindowKit.tsx` `STEP_WINDOW_COPY.comment`; `StepConversation` button `aria`; `FullPromptWindow.tsx`, `PartWindow.tsx` | `StepConversation.test.tsx` |
| Result · Deployed app or website | Result · Deployed app | `graph.ts` `RESULT_TYPE_LABEL.deployed` | `AddResultDialog.test.tsx`, `modalBoards.test.tsx` |
| a deployed app · from step 9 | From Step 9 | `BuildList.tsx` `ResultCard` footer | |
| Open result | Open site / Open link / Open file / Open table / Open | `graph.ts` `resultOpenWord` | `ux02.p5.test.tsx`, `BuildList.edit.test.tsx` |
| 4 · Prompt | Step 4 · Prompt | `windowPlace.ts` `windowEyebrowOf` | window tests |
| Step 1 of 6 (place line) | 1 of 6 | `windowPlace.ts` `WINDOW_PLACE_COPY.stepOf` | window tests |

`Step n of m` in `mapMoments.ts`, `AttachedStep.tsx` and `ReplayBody.tsx` is a different thing (a replay position, a post's link, a slider) and is left as it is.
