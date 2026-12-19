# LC-05 before: step windows say each thing once

Branch `lc-05-step-window` (the session's branch is `claude/happy-allen-o72osl`), from `main` with LC-00 to LC-04 merged.

## What was left in the windows after LC-01 to LC-04

LC-01 already moved the words: "Step 4 · Prompt", "1 of 6", "Copy", "Comment", "What Claude Code added", "Could see", "Connectors", the "Paste before you send it" heading. LC-03 already put "Used in" beside the Response heading. What still repeated:

| Repeat | Drawn by | What already says it | Decision | LC-05 |
| --- | --- | --- | --- | --- |
| "Sent from · A harness · Claude Code" | `readerSections.tsx` `appliedRows` | the place line ("Session 4 · Claude Code · …") and the heading "What Claude Code added" | R1 | left out when the window's place line names that harness (`windowPlaceSaidOf` provides `harness` to `SaidAboveContext`; `sentFromRepeats`). Another harness, an app, or an unnamed harness keeps it (R2) |
| Harness and Date rows under Facts | `FullPromptWindow.tsx` `PromptFacts` | the place line | R1 | left out; Model stays, the place line does not say it |
| "3 comments" in the footer and in the body | `stepWindowKit.tsx` `WindowCommentCount`, `StepConversation` | the conversation heading | R1 | the footer's count goes where the body draws the conversation (`CommentsHeaded` provides `commentCountShown`). A session window, which has no conversation heading, keeps its footer count (R2). Prompt, part and result windows |
| "Before you send it" list that names the steps to paste | `BeforeYouSend.tsx`, `FullPromptWindow.tsx` fallback list | Inputs, headed "Paste before you send it" | Decision 8 | the paste rows and the `Uses` rows go from a window (`inWindow`); the file rows stay, because their Download is not said by Inputs. The fallback list in `FullPromptWindow` is deleted (`FULL_PROMPT_COPY.before` and `uses[].paste` go). The build page's side panel (`BeforeYouSendPanel`) is not a window and keeps its list |
| Inputs as rows with a second "2 · Prompt" line | `EdgeSections.tsx` `InputsSection` | the chip's own name | Decision 8, R4, R5 | a reader's inputs from earlier steps are chips (`OutputChip`: the tag of a tile's edge, same size), in the output's colour, on one wrapping line with 8px gaps. A tile sent with the prompt is attached (LC-02): its row stays and says "sent with the prompt" |
| The step's own output in Outputs next to "Used in" at Response | `FullPromptWindow.tsx` `outputsBlock` | the Response heading | Decision 7 | a reader's prompt window with a response leaves the step's own output out of Outputs. Files the step made stay. With no response the row stays (R2) |
| "Used in Step 9" as one tag | `FullPromptWindow.tsx` `ReplyField` | | Decision 7 | "Used in" in meta text, then a chip "Step 9 · Deploy" per later step in the output's colour (`UsedInChips`), as the Proposed picture draws it |

Already as asked, checked and left: the eyebrow (`windowEyebrowOf`), the place line (`windowPlaceLineOf`), "Copy" and "Comment" (inside Step n's own window; the aria name still says "Comment on Step 4"), the builders' eyebrows (`editEyebrow` writes "Step n").

## Not changed, and why

- A builder's Inputs keep rows with Remove: a chip cannot carry Remove, and the builder's section also has "Add an input".
- `ProgressionWindow.tsx` draws the builder dialogs' header from the eyebrow it is given (`editEyebrow`, already "Step n"); it has no harness, comment or input lines to take out.
- Agent windows' "Ran in <harness>" is the agent's own harness, a fact the place line (the session's tool) does not say. Left (R2).

## Part 2 notes

Pictures in `design/audits/lc/lc-05/`, each at 1440, 1180, 900 and 390, Dusk and Exhibition:

- `b2-window` and `b2b-window`: the build page's prompt window for Step 4, top and bottom, beside `design/reference/language/pictures/b2-window-proposed.jpg` and `b2b-window-proposed.jpg`.
- `part-b5`, `part-b6`: the other step windows on that fixture (a code prompt and a prompt that takes Step 4 in).
- `part-session`: a session's window.

Differences from the Proposed pictures: the "Facts" heading stays above the one Model row (the picture's bottom half has no Facts, because it was drawn by removing lines from today's page, which had the section); the response's "Used in" is the same.

Checks (`design/reference/step-windows/AUDIT.md`):

- A-06, the body order is fixed: holds. Inputs, content, Outputs, Facts, More details; the paste rows moved into Inputs.
- A-12, heading rows follow one grammar: holds. "Title · count" on the left, at most one action on the right. The Response heading carries "Used in" and chips beside its title, as Decision 7 puts it.
- A-13, relation rows follow one format: holds for rows ("n · Kind"). A chip is the tile's tag, the named step alone.

Left for LC-06: the session window says "4 comments" in its chips and in its footer, "Claude Code" in its title, place line and chip, and "6 Oct" twice. That is a session window, LC-06's ("result and sessions").
