# CL-07: the classification window

Branch `cl-07-window`. Pull request title: **CL-07 the classification window in the step windows' recipe**.

Decisions 10, 13 and 14. Match `01-proposed-editor.jpg` (the builder) and `04-proposed-reader.jpg` (a reader). The reference README lists the measures.

## Part 0

Plan file. Record:
- `SandboxCard.tsx`: its sheet, its rows, its suggestion chips and Accept, "From the build", "Build details";
- `CardPreview.tsx` and `useClassificationCard.ts`;
- `classificationCardModel.ts` (`draftOf`, `applyDraft`);
- the WD shell pieces in `modalRecipes.tsx`:
  - `windowPlacement`;
  - `windowHeaderStyle`;
  - `IconSquare`;
  - `MODAL_PAD`;
  - the section, field and fact-row recipes;
  - "Hidden · n" (WD-10). If WD-10 has not merged, draw the row from the recipe and say so;
  - the footer.

Internal names stay (`SandboxCard`, `data-testid="sandbox-card"`), so links and tests still find it.

## Part 1: the shell

The Classification sheet becomes a window in the WD recipe:
- 440 wide (`MODAL_WIDTH.standard`) at 1024 and up, and the phone sheet under 768;
- padding 24;
- sections 32 apart;
- it grows until the screen's height less 48, then only the body scrolls.

**Header:**
- the eyebrow "Classification · Draft", or "Classification · Build" once posted;
- the build's title at 20/500;
- one place line at 13: the builder's handle;
- close as a 32 square.

**Footer:** the save state on the left ("Saved · just now"), and Done on the right.

The Title field moves to the composer's own title, where it already lives, and is not repeated (no screen repeats a label). Say in the report if this changes where a test types the title.

## Part 1b: the card lines

Write `cardLines(classification, build)` in `lines.ts`, beside `classificationLines`. It does not replace it yet; CL-09 moves every reader over.
- **Line 1:** the main result (CL-05), the two pinned tools (CL-04), and Code changes. Empty slots are left out, never padded. With no pinned tools, take the first two `required` tools.
- **Line 2:** Subject, Task, and Use context when it adds something. Use context is left out when it would repeat the subject.
- **One notice at most,** in this order:
  - "Sensitive use: <use>";
  - "Paid service";
  - CL-06's "Can <action> without approval";
  - "Needs AI when used".

On narrow screens, lines cut at a fixed place; their order never changes.

## Part 2: the builder's sections

In this order, each headed by its fact where it has one ("Results · 2"):

1. **Card.** A well holding the two card lines exactly as cards will draw them (`cardLines`, Part 1b), then "Made from the answers below." at 13.
2. **About it.**
   - Subject, Task and Use context, each as a label above a row of choices: chosen ones on, suggestions off.
   - The right of the label says why ("Suggested from the steps").
   - A hint under a choice explains a change only when it matters. For example: "Write code is how it was made, so it sits under Made with."
   - "Search 140" opens the full list with the register's headings.
3. **Results · n.** Every result tile as a checkbox row:
   - the file name as an accent tag;
   - its kind and "Main result" under it.

   Under the label "Not results": the results the builder unticked, or that CL-05 suggested don't count. "Add a result" is the section's one text action.
4. **Using it.** Fact rows (key 128, value 15, a chevron where it opens):
   - AI to make it;
   - AI when used;
   - Without approval;
   - Review.

   A worked-out value shows its source under it as a small mark ("From 22 steps").
5. **To rebuild.** Fact rows: Code changes, Setup, Paid service, Cost. Cost shows the estimate and its date.
6. **Notices.** Fact rows:
   - Sensitive use, its line "OpenBuilds has not assessed it.", and the mark "Suggested" until the builder confirms;
   - Information;
   - Content.
7. **Hidden · n.** Empty optional sections, by name, as in WD-10. Show all brings them back.

The other lists the register marks `more` or `specialist` (App pattern, Stage, Deployment, Reuse terms, Language, Inputs and outputs, Techniques, How it was built, Where it ran, the ML lists from CL-10) are optional sections. They start hidden unless the build answers them or the steps suggest them.

**Every row with a chevron opens its choices** in place, as WD's fact rows do. Every worked-out value has "Correct this". It opens the choices and asks "What's wrong?" in the builder's words, then stores a dispute (CL-04). The source mark becomes "Corrected".

**Where a correction disagrees with the steps,** the row shows one quiet line to the builder only: "The steps show a send without approval." No line is ever shown to readers (Decision 10).

**Old answers that need choosing again** show "Choose again" in place of a value. These are a split Setting, an old age, an old cost band, and an old autonomy value CL-06 couldn't recompute.

## Part 3: the reader's window

On the build page and from a card on Builds, a reader can open the same window, read-only:
- eyebrow "Classification · Build";
- previous and next squares when it was opened from a list of cards;
- one summary line at 15 in the quiet colour (`--label`): the main result · the subject · the actions line;
- the same sections, as fact rows with no chevrons except where a row opens a list of steps;
- unanswered rows read their state ("Not recorded") in the quiet colour;
- the footer: "Labelled by @handle" on the left, and Suggest an edit on the right (CS-07's suggestion, on the classification).

## Part 4: the gap questions

The questions from CL-02 show at the top of the builder's body, one at a time, as a well with its action and Dismiss.

## Checks

- **Unit tests:**
  - the card well reads `cardLines`;
  - a correction stores a dispute and shows "Corrected";
  - a reader never sees a disagreement line;
  - "Choose again" shows for a split setting.
- **Playwright:** take the builder's and reader's windows at 1440 and 390 with the inheritance tax fixture. Read them beside `01-proposed-editor.jpg` and `04-proposed-reader.jpg`.
