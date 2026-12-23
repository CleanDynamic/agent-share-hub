# CL-07 before: the classification window

## What is there

- `SandboxCard.tsx`: a `ModalShell` (440) titled "Classification", one draft, Save and Cancel, and a "Keep your changes?" guard. Rows: Title, Summary, Field, Task, Setting, Tools and stack (with Made with), Data handled, Age suitability, From the build, Build details. A closed row offers its first suggestion with Accept.
- `CardPreview.tsx`: the gallery card with `classificationLines`. `useClassificationCard.ts`: what is stored, what the steps say, and the two writes.
- `classificationCardModel.ts`: `draftOf` takes six lists out of the record, and `applyDraft` puts them back.
- `modalRecipes.tsx` and `ModalFrame.tsx`: `windowPlacement`, `windowHeaderStyle`, `IconSquare`, `MODAL_PAD`, `WindowFooter`, `FACT_KEY`, `SECTION_TITLE`. WD-10 has merged, so "Hidden · n" is `HideOptional.tsx`.
- The title on a computer is a heading that can't be edited; only the phone had a title field. The window was the one place to type it.

## Assumptions

- **The window saves as you go.** The footer says "Saved · just now" and Done, so there is no draft to keep or discard: Cancel and the guard go. Every change is one undo step, as Save was.
- **A correction is the exception.** It is stored when its values and the answer to "What's wrong?" are both there.
- **The title is edited in the composer's heading**, on a computer as on the phone.
- **AI to make it is worked out** in `derive.ts` from the evidence it already uses for "Made with AI". Nothing else in the new lists is worked out.
- **A suggested Sensitive use comes from the Subject** (Finance, Law, Medicine and health, Education, HR and recruitment). It is the builder's only: it reaches no card, filter or reader until pressed.

## Differences from the prompt

- The work is on this session's branch, not `cl-07-window`.
- Summary and Build details have no section in the prompt, and nowhere else to be edited. They stay as two optional sections.
- "Suggest an edit" opens the comment box for the whole build. The database refuses a stored suggestion that is not about one step, session or part.
- The source mark uses the step windows' tag (13), not 10px: the token wins.
- "Tools" is headed "Made with", because the Task hint names it.

## Plan

- Part 1b: `answers.ts` (one reading of any answer) and `cardLines` in `lines.ts` -> verified by: `lines.test.ts`, `answers.test.ts`.
- Part 1: the shell, the footer, and the title in the composer's heading -> verified by: `SandboxCard.test.tsx`, `SandboxView.test.tsx`.
- Part 2: the builder's sections, corrections, "Choose again", hidden sections -> verified by: `SandboxCard.test.tsx`.
- Part 3: the reader's window, from the build page and from a card on Builds -> verified by: `ClassificationWindow.test.tsx`.
- Part 4: the gap questions, one at a time -> verified by: `SandboxCard.test.tsx`.
- Checks: `npm test`, lint, typecheck, pictures at 1440 and 390.
