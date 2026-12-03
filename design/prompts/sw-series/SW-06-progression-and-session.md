# SW-06 · The progression window, then the Session progression

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** After SW-01 has merged. Read the README (Decisions 6 and 8) and `design/audits/sw/inventory.md` table 1. Pull main. Branch `sw-06-progression`. Open one pull request titled `SW-06 progression and session`.

Six windows ask for facts that depend on each other: Session, Tool, Agent, Team, Manual step and Check. As a list of fields they ask everything at once. After this prompt they ask one question per screen, in an order where each answer narrows the next, and end on a review. This prompt builds the progression window and moves the Session window onto it. SW-07 and SW-08 move the other five.

**The look is the window's look today.** The progression is the existing step window: the dialog primitive, `modalRecipes.tsx`, `Field` and the controls in `composeControls.tsx`, the footer recipe, `FullPromptWindow`'s phone sheet on a phone. No new colour, size, radius or shadow.

## Part 0: plan

The README's audit file and plan. For the session window today: every field, its stored key, which are required, and the save function it calls.

## Part 1: `ProgressionWindow`

One component in `src/pages/site/compose/` that takes a list of questions and the step's stored values, and saves through the window's existing save function with the same keys.

- **Head.** An eyebrow in the window's subtitle recipe: "Session 2 · Question 3 of 7". Never "Step 3 of 7": a step is a build step. Under it the question as the window's title ("Where did it work?"). Under the head a progress bar from an existing recipe (the import bar in `ImportingPieces.tsx`: track `--hairline`, fill `--text2`), not a new one.
- **Body.** The question's controls only, built from `Field` and the existing controls (choice grid, segmented, select, text box). One line of help under the title when the question needs it, in `t.text2`.
- **Footer.** Back (Cancel on the first screen) on the left; Skip and Next on the right, Next the one primary. Skip stores nothing and the review shows Not recorded. Required questions have no Skip. On the last question Next reads Review.
- **Review.** The last screen: one row per question in the window's row recipe, label then answer (or Not recorded in `t.label`), each with Edit, which opens that question and returns to the review on Next. Save is the primary. A row whose answer came from an import or from Describe it (SW-09) says so after the answer in `t.label`.
- **Editing.** A step that already holds answers opens on the review, never on question 1. So does a session that came from an import.
- **Width.** The window's width never changes between screens. The body keeps the height of the tallest screen it has shown, so the footer does not jump.
- **Keyboard.** Enter is Next, except in a text box that takes several lines. Alt and the arrow keys are left to the controls. On every screen change focus moves to the question title, and the live region reads "Question 3 of 7, Where did it work?". Escape with unsaved answers shows "Discard your answers?" inline in the footer with Discard and Keep going; it never opens a second window.
- A pure model beside it, `progressionModel.ts`: the questions, which are shown given earlier answers (a later question can depend on an earlier one), the next and previous question, and what the review lists. Tests for it.

## Part 2: the Session progression

The session window's fields, in this order, each one screen. Labels and options are the ones the window uses today; keys do not change.

1. **Which harness?** The harness, then the surface it ran in when the harness has more than one (`harnessMap.ts`). Required.
2. **Which model?** Model, then effort when the harness documents it.
3. **Where did it work?** Environment (`ENVIRONMENT_LABEL`), then isolation (`ISOLATION_LABEL`) and sandbox (`SANDBOX_LABEL`), shown only for the environments where they apply.
4. **What could it do without asking?** Approvals (`APPROVAL_LABEL`), each option with the harness's own name for it from `approvalModes` ("Asks before risky actions · acceptEdits"), and the harness's note from `approvalNotes` under the chosen one. The access grid stays under "More detail" on this screen for builds that hold it.
5. **What was set up first?** Setup (SW-05): instructions, skills, servers, rules, each as the existing add rows.
6. **What was it for?** The goal, and how it ended.
7. **Time, tokens and cost.** The three facts the session holds today, each optional.

No question uses the word run. Everything else the session window holds today (date, plan or access route, human review, how it was started, ran alongside) sits under "More detail" on the review, folded to one line, and is saved with the same keys.

## Part 3: phone

Under 768 the progression is `FullPromptWindow`'s phone sheet: full height, the eyebrow and question at the top, the progress bar under them, the footer fixed above the keyboard with Back, Skip and Next each with a 44 touch area. A swipe never moves between questions; Back and Next do. Check at 390 wide in both themes, with the keyboard open on the goal question.

## Part 4: readers

On the build page the session window stays as CS-04 left it: every filled fact as a section, in the progression's order. Nothing about questions, Skip or Not recorded is shown to a reader; a fact not recorded is left out.

## Part 5: check

Tests: `progressionModel`; the session saves the same payload through the progression as through today's window for the same answers; Skip stores nothing; an imported session opens on the review; Escape with and without changes. Playwright: complete the session progression with the keyboard only; edit one answer from the review. Dev page `?window=session` on the sandbox build, each question and the review. Screenshots at 1440 and 390 in both themes into `design/audits/sw/sw-06/`, and the build page's session window in reader mode at 1180 and 900. `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`.
