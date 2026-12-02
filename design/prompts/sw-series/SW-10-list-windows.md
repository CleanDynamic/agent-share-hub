# SW-10 · The ten list windows: one main input first, the rest folded

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** After SW-06 has merged (SW-07 to SW-09 may run beside it). Read the README and `design/audits/sw/inventory.md` table 1. Pull main. Branch `sw-10-list-windows`. Open one pull request titled `SW-10 list windows`.

Ten windows hold facts that do not depend on each other, so they stay lists: Prompt (`FullPromptWindow` maker mode), Media prompt, Code (`AddCodeDialog`), Shared instructions (`AddSystemPromptDialog`), Decision (`AddDecisionDialog`), Repository (`AddRepoDialog`), Result (`AddResultDialog`), Dataset (`AddDatasetDialog`), Retrieval (`AddRetrievalDialog`) and a setup item (`SetupPromptWindow`). Today each opens its Optional section (`OptionalSection.tsx`) to every field at once. After this prompt each opens on its one main input, and every other detail is one line until it is opened.

**The look is the window's look today.** Closed rows use the recipe that already exists for them (`OptionalRows.tsx`, drawn from `modalRecipes`). No new colour, size, radius, shadow or motion; opening a row uses `OptionalSection`'s existing motion.

## Part 0: plan

The README's audit file and plan: for each window, its main input, its required fields, and its optional fields in today's order.

## Part 1: the shape of a list window

- **The main input first**, with focus in it when the window opens: the prompt's words (notepad layer), the code, the instructions' text, the decision's question, the repository's address, the result's file or link, the dataset's file or link, the retrieval's source, the setup item's file.
- **Then the facts the window must have**, as today (required fields stay visible).
- **Then every optional detail as one closed row**: its label, then its value cut to one line (`summaryOf`) or nothing, and a chevron. A row opens in place on Enter, Space or a click, and only one is open at a time. Rows that hold a value come first, then the rest in the order Part 0 lists.
- **"Add a detail"**: when a window has more than six optional details, a search box above the rows in the input recipe filters them by label as the builder types. Escape clears it.
- The Optional toggle row with its count is retired from these ten windows. `OPTIONAL_COPY` keeps its count words for the rows' heading ("6 optional details · 2 filled").

## Part 2: answers the window can work out

Each of these fills a field and marks it "Worked out from the file" (or from the text, or from the link) after the value in `t.label` until the builder saves or changes it. Nothing is saved that the builder has not seen.

- **Result:** its kind from the attached file's type.
- **Shared instructions:** its variables from `{{name}}` in the text.
- **Code:** its language through `detectLanguage` (`src/lib/detectLanguage.ts`).
- **Repository:** name, description, licence and default branch through the dialog's existing `fetchRepo`.
- **Dataset:** its format, and its row count for a CSV the browser can read.

## Part 3: the prompt window

`FullPromptWindow` in maker mode reads, top to bottom: the prompt's words; "Sent with it" (SW-02); "From Session 2" (SW-01); the response; then the closed rows. Reader mode (CS-04) does not change.

## Part 4: phone

In the phone sheet at 390 wide in both themes: the main input first with the keyboard open, the closed rows as phone rows with a 44 touch area, the search box when there are more than six.

## Part 5: check

Tests: for each window, focus starts in the main input; filled rows come first; one row open at a time; the search filters by label; each worked-out field is marked and saved only on Save. `tileSections.match.test.tsx` and every existing dialog test still pass, changed only where they asserted the Optional toggle (list each). Dev page `?window=<key>` and `edit-<kind>` for all ten. Screenshots at 1440 and 390 in both themes into `design/audits/sw/sw-10/`. `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`.
