# WD-01: The shell

Read `design/prompts/wd-series/README.md` and `design/audits/wd/wd-00-before.md` first. Look at `design/reference/step-windows/proposed/` before you start: every window there has the same header, body and footer.

Pull request title: **WD-01 one shell for step windows**. Branch `wd-01-the-shell`.

## Part 0

Plan file `design/audits/wd/wd-01-before.md`: for each of the three window frames (`ModalShell` and `ModalForm` in `ModalFrame.tsx`, `ProgressionWindow.tsx`, `FullPromptWindow.tsx` with `PartWindow.tsx` for readers), list what draws its header, body and footer today and where each value comes from (`HEADER`, `TITLE`, `SUBTITLE`, `EYEBROW_LINE`, `frameStyle`, `windowPlacement`, `bodyStyle`, `footerStyle`, `NavSquare`, `StepProgress`, `IconSquare`).

## Part 1: the header (Decision 5)

- Eyebrow on line 1 at `textStep.meta`, `t.label`: the place line cut to number and kind. Previous, next and close on the same line, right, as `IconSquare`s at `size.control` (32). Previous and next are present on every window that has neighbours (a step, a tile in a step, a session) and absent on an adding window. At the first or last step the square is dimmed and announces "No earlier step" or "No later step".
- Title on line 2 at `textStep.title` (20), weight 500, wrapping, never cut. Replace `TITLE`'s 15/500. A title that is an editable field (`RefinedTitleField`) keeps the same size and weight inside its field.
- Place on line 3 at `textStep.meta`, `t.label`: session, harness, date, "Step n of m". This replaces the progress bar's words; a progression keeps its bar (`PROGRESS_TRACK`) under line 3 and its counter "Question 3 of 7" in the eyebrow.
- No subtitle. Move each window's `subtitle` text to the hint of its first field if it still says something the field doesn't, or delete it, and list each in the report.
- One header component for all three frames, in `modalRecipes.tsx`, used by each.

## Part 2: the body and footer (Decisions 3 and 4)

- Padding 24 (`space[6]`) on every side of header, body and footer in place of `MODAL_PAD` 20. Gap between sections 32 (`space[8]`); inside a section 12 (`space[3]`).
- Footer: `t.modalFoot` background as today. Left: the save status or the reader's comment count, `textStep.meta`, `t.label`. Right: one button. Filled (`brand-accent`) only for Add. Done, Close and Suggest an edit unfilled. Remove every Cancel button in a window; Escape and the close square stay.
- Reader windows get the same footer: comment count left, Suggest an edit right (the builder of the build sees Edit, CONNECTIVITY.md 4).
- Width stays `MODAL_WIDTH.standard` for every step window, builder and reader. A reader window wider or narrower today moves to it.

## Part 3: the rest of the site

Every window opened from the build page, a comment's quote or suggestion, a post attachment, Library and Activity uses the same shell. The phone sheet keeps its Back and Next, its safe-area padding, and the same three header lines.

## Part 4: compare and check

Film every window at 1440 and 390 in both themes into `design/audits/wd/wd-01/`, beside `today/` and `proposed/`. Run audit checks A-01 to A-05 and A-26 to A-28 on each window and list holds, partly, open.

Tests: one test per frame that the title is 20/500 and the section head 17/500; one that Cancel is gone; one that previous is dimmed at the first step and says why. `npm test`, lint, tsc.
