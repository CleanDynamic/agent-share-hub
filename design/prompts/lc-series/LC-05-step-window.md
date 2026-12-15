# LC-05: step windows say each thing once

Read the README's Decisions 7 and 8, and WD-04. Look at `b2-window` and `b2b-window`. Pull request title: **LC-05 windows without repeats**. Branch `lc-05-step-window`.

## Part 1

In every builder and reader window (`FullPromptWindow.tsx`, `PartWindow.tsx`, `ProgressionWindow.tsx`, `readerSections.tsx`, `BeforeYouSend.tsx`):

- **Eyebrow and place line.** The eyebrow is "Step 4 · Prompt". The place line drops "Step" before "1 of 6" (LC-01).
- **Harness.** The window header provides `harness` to `SaidAboveContext`. "Sent from · A harness · <harness>" goes. "What the app added" reads "What Claude Code added" (LC-01).
- **Copy and Comment.** Under the "Prompt" heading the button is "Copy". Inside Step n's own window the comment button is "Comment".
- **One comment count.** It shows where the comments are. Remove the footer's count when the comments heading is in the body.
- **Inputs (Decision 8).** WD-04's Inputs rows are chips in each output's colour (LC-03), on one wrapping line with 8px gaps. In a reader's prompt window they are headed "Paste before you send it". The separate "Before you send it" list that named the same steps goes. Anything else in that list, like a variable to fill in, stays under the same heading.
- **Outputs (Decision 7).** In a prompt's reader window, "Used in" plus a chip sits beside the Response heading. The separate "Used by" row goes.
- **No empty rows.** A row emptied by these removals is removed, not left with its height.

## Part 2: compare and check

Film both pictures and every other window kind into `design/audits/lc/lc-05/`, at 1440, 1180, 900 and 390. Run WD's audit checks A-06, A-12 and A-13. Tests:

- no window shows a fact twice: harness, step number, comment count or input steps;
- every chip's colour equals its tile tag's colour.
