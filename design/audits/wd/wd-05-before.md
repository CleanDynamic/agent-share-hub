# WD-05 before

Branch: `claude/funny-ramanujan-htop53` (the branch the session was given, in place of `wd-05-prompt-window`). Read after WD-04 (`design/audits/wd/wd-04-before.md`), merged as #622. WD-05 touches the prompt window and the words around a prompt's response, so it did not need WD-06 to WD-09.

## Assumptions

| The prompt says | Found |
| --- | --- |
| A prompt's `reply` is read in one place next to `step.reply` | True: `graph.ts` (`buildSteps`, `reply`, 4,000 characters). It is written by `setPromptReply` in `composePrompts.ts` |
| "Register its cleaner beside the prompt's others" | A prompt has no registered cleaner (WD-00 Part 0, step 4): its keys are written by their own setters. So `reply_kind` has one, `setPromptReplyKind`, beside `setPromptReply`, and is read by one function, `replyKindOf` (`src/lib/build/replyKind.ts`), which `buildSteps` calls |
| A prompt without the key reads as today | True, and tested: no `replyKind` on the step, "Response", no gaps line, no note |
| Notepad's colours as today | The builder's prompt box is `RefinedTextBox` with `areaStyle`, as before. A reader's is now plain text (Part 3 says never a box) |
| The footer says "Saved · just now" | The window's footer says "Saved" after the first write and nothing before it (WD-01). Left as it is: it is WD-01's footer |
| Copy and Download (BP-02) | There is no "Response" word in `buildWords` (Copy: prose only, no field names). Download writes each payload key humanised, so a prompt's reply was "- Reply: ...". Both read the label from `replyKind.ts` now |
| A quote or suggestion of a prompt in a comment | A quote or suggestion carries only text, model and tool (`PieceView`, `CommentWork`), never the response, so it has no label to change. The titled response box a comment can quote (`boxTextOf`) is found by the name "Response" or "Response summary" |
| `mapInside.ts` uses the same words | It has no word for the response: it lists Model and effort for a prompt. The Map draws the tile's `ReplyBlock`, which reads the label now |

## Plan

- Part 1: `reply_kind` (`verbatim` or `summary`, optional), `replyKindOf`, `replyLabelOf`, `setPromptReplyKind`, `Step.replyKind` -> verified by `FullPromptWindow.reply.test.tsx` ("reads only the two kinds", "a prompt saved before WD-05 reads unchanged").
- Part 2: the builder: Response with Verbatim or Summary, the field labelled by the pick, Outputs, Facts (the session line, "Changed for this step"), More details named for what it holds, "Untitled prompt" -> verified by "offers Verbatim and Summary...", "calls the field Response summary...", "puts the sections in the window's order...".
- Part 3: the reader: gaps line, Inputs, Prompt as plain text with Copy, Response or Response summary with its note, Outputs, Facts rows (Model, Harness, Date) -> verified by "a reader sees Response summary...", "a summary with an output...", "a reader reads the prompt as plain text".
- Part 4: Copy, Download, the tile, Details, the notepad -> verified by "Copy names a summary...", "Download writes Response summary...", "Details labels the section the same way".
- Part 5: pictures in `design/audits/wd/wd-05/`, A-31 and A-32 below.

## Part 5: pictures and checks

`design/audits/wd/wd-05/`: `step1-<reader|builder|builder-long>-<dusk|exhibition>-<1440|1180|900|390>.png` (`builder-long` at 1440 and 390), `step1-<reader|builder>-lower-<dusk|exhibition>-1440.png` (the body scrolled to its end), and `compare-<reader|builder>-<dusk|exhibition>-1440.jpg` (the reference at left, the window filmed at right). Filmed by `e2e/wd/film-prompt.spec.ts` and `film-prompt-scroll.spec.ts`, and put side by side by `e2e/wd/sheets-prompt.py`. The WD fixture's Step 1 is now a summary (`reply_kind: "summary"`), as the proposed picture draws it.

| Check | Result |
| --- | --- |
| A-31 gaps are visible | Holds for the prompt: a gaps line opens the reader window ("Not recorded: the full response") for a summary, and for a prompt whose builder named a kind and recorded no response. A prompt with no `reply_kind` has no line (Decision 11). The five value states are the dataset's (WD-06): a prompt has only Not recorded |
| A-32 content can be trusted and copied | Holds: the prompt is plain text with Copy (the exact words, tested), a summary is named "Response summary" with "Written by the builder.", and "Response" is the model's words or the old unlabelled kind |
| B-03 (Prompt 2: "Response" holds a summary) | Closed for a prompt whose builder picks Summary: "Response summary", and "The full output is the file below." with the file in Outputs, which a reader's row opens. The note is text, not itself a link |

## Differences from the prompt

- **Builder Inputs and Outputs rows have no Remove or "Add an input" in the pictures filmed.** The WD dev window (`WdDemo`) gives the builder window no `details` or `handlers`, so it draws the rows read-only. WD-04's windows draw them with Remove in the composer. Not changed.
- **Facts, builder.** The Model fact is the existing `SessionSettingsLine` ("From Session 1 · Claude Code · Opus 5.5 · Change", "Changed for this step" when it is), under a Facts heading; the reference draws a key and value row. The line already reads `effectiveSettings`, so it was kept.
- **More details.** Its heading names the rows ("More details: settings, event, context, variables"), and the "n filled" count left it. The reference's "temperature, tools, notes" are not rows the prompt has. The closed rows under it are as before. Hiding is WD-10.
- **"Title · optional" is gone from the response's box only**, as `FieldArea` takes `titled={false}`. Every other box keeps it. A title a prompt already holds for its response is kept and still shown in a reader's Expand. Changing a prompt to Summary renames the field, so a title kept under "Response" is no longer found by the builder's box (a reader still finds it under either name).
- **The gaps line** for a summary reads "the full response" even when the full output is a file, as the proposed picture draws it.
- **"Saved · just now"** shows after the first change, not at once (WD-01).
- Failing before and after, the same as WD-04: `sessionNumbers`, `readerSessions`, `TileOptions`, `wholeTile`, `typeSize`, `readRpcs`, `components/compose`, and `src/test` suites. `npm run lint` has 3 errors, all in `decisionImport.ts`, which this change doesn't touch.
