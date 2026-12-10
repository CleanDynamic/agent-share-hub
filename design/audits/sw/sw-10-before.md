# SW-10 before: the list windows

Branch: `claude/upbeat-lamport-bwrwmz` (the branch this environment requires, not `sw-10-list-windows`). SW-06 to SW-09 have
merged into main (`99adfb9`).

## Assumptions (checked at `99adfb9`)

- **Ten windows, eight on disk.** Two of the prompt's ten have no window to change:
  - *Media prompt*: there is no such window. A prompt is a prompt whatever it asks for; an image tool's prompt opens
    `FullPromptWindow` like any other. Nothing to do.
  - *A setup item (`SetupPromptWindow`)*: `SetupPromptWindow` is SV-28's read-only "Show setup prompt" of an agent or team. It has
    no fields and no Optional section. No setup kind has an edit window of its own (`setupWindow.ts`, SW-05a Part 0): a setup item
    is edited in the session's Setup question (SW-06), which is a progression. Nothing to do.
  So the eight are: Prompt (`FullPromptWindow` maker mode), Code, Shared instructions (`AddSystemPromptDialog`), Decision
  (`AddDecisionDialog` with `DecisionFields`), Repository, Result, Dataset, Retrieval.
- **The closed-row recipe** is `OptionalRow` in `OptionalRows.tsx` (`OPTIONAL.summary`, `OPTIONAL.row`, `OPTIONAL.title`,
  `OPTIONAL.hint`, `OPTIONAL.chevron`), already 44 tall on a phone (`size.touch`). Its open state can be held by the section
  (`open`, `onOpenChange`), which is how one-at-a-time is done. Its only motion is the chevron's turn; the field that opens falls
  in with `OptionalSection`'s `dropIn` (`DROP`, `DROP_FALL`), off under reduced motion.
- **Focus.** `firstFocus` (`lib/focus/windowFocus.ts`) puts focus on a window's first field. In edit mode `TileEditDialog` draws a
  title row before the dialog's own fields, so the first field is the title, not the main input. A `data-main-input` container
  marks the main input; `firstFocus` looks there first. The prompt window already focuses its text box on open.
- **Escape.** Radix's dialog listens for Escape on the document in capture, before a field's own handler. The search box clears
  on Escape only if the dialog is told not to close: `ModalShell` refuses the dismiss while a `data-escape-clears` field with text
  has focus.
- **Worked out.** Code: `codeLanguageFor` already calls `detectLanguage` (`src/lib/detectLanguage.ts`), and follows the text until
  a language is chosen. Shared instructions: `variablesFor` reads `{name}` and `{{name}}`. Repository: `fetchRepoFacts` returns
  language, licence, default branch, last commit; not the description, which GitHub's answer holds: it is read too, used to fill
  an empty Description, and never stored in `fetched` (`graph.ts` writes `fetched` key by key). Result: `mediaKindFor` gives a
  file's kind. Dataset: **the window has no file or link field** (Name, Description, Use and the folded facts; Source is text). The
  nearest correct thing: Source is the main input, with "Select a file" beside it that reads a chosen file in the browser for its
  format and, for a CSV or TSV, its row count. The file is not uploaded or kept.
- **Ids and keys.** No stored key changes. Every field keeps its state, its validation and what it saves; only where it is drawn
  changes.

## Each window: main input, required, optional (today's order)

| Window | Main input | Required, visible | Optional, one closed row each (today's order) |
| --- | --- | --- | --- |
| Prompt | the prompt's words (notepad) | then Sent with it, From Session n, Response | Job (in an agent), Model settings or Custom instructions, Started by, What the app added, Variables |
| Code | the code (and Upload files) | | Language (visible today), File path, Generated with |
| Shared instructions | the text | Name | Applies to (visible today), Model, Version, Variables |
| Decision | the first question | Questions (at least one) | Model or service, Version, Invocation (visible today), Option descriptions, Import, Calling code, Input, Recorded answer, Label set, Candidates from, How it covers the label set, Adaptation, Known limits, Installation command, Examples, Low-confidence handling |
| Repository | the address, with what GitHub said | Ownership | Description, Author, Usage (third party), Visibility, Generated with, Deployed URL (own) (all visible today), Pinned version, Path, Modifications, Key files, Run instructions |
| Result | the link, or a file | Output type, the type's own field | Unit, Value before, Photo, Caption |
| Dataset | Source, or a file read for its facts | Name, Description | Use (visible today), Format, Record count, Columns, Sample records, Licence, Chunking |
| Retrieval | What's indexed | | Embedding model, Vector index (visible today), Name, Items indexed, Query built from, Results returned, Recall@k, Also keyword search |

A field that was visible but not required becomes a closed row: the prompt asks for "every other detail is one line".

## Plan

- Part 0: this file -> verified by: read against the code above.
- Part 1: `DetailRows` in `OptionalRows.tsx` (closed rows from the same `OptionalField` children, filled first, one open, heading
  "6 optional details · 2 filled", "Add a detail" over six), the main input first in each window, `data-main-input` read by
  `firstFocus`, Escape clears the search -> verified by: `listWindows.test.tsx` (focus, order, one open, search, Escape), the
  dialog tests changed only where they pressed the Optional toggle.
- Part 2: worked-out values marked in `t.label` until saved or changed -> verified by: `listWindows.test.tsx` (each mark, and
  nothing saved before Save).
- Part 3: the prompt window in maker mode: words, Sent with it, From Session n, Response, closed rows; reader mode unchanged ->
  verified by: `FullPromptWindow.optional.test.tsx`, `FullPromptWindow.sections.test.tsx`.
- Part 4: phone at 390, both themes -> verified by: pictures.
- Part 5: dev page `?window=<key>` and `edit-<kind>` for all eight, pictures at 1440 and 390 in both themes into
  `design/audits/sw/sw-10/`; `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`.

## What changed from the plan while doing it

- The composer's Details read sections in the window's order (CA-18, `tileSections.match.test.tsx`), so `tileSections.ts` moved
  with the windows: the Decision's questions first, the Result's link before its type, the Shared instructions' text before its
  name, the Dataset's source first. No test of the match changed.
- Author and Usage stay one row, "Third-party repository", as Details draws them; Applies to always says what it applies to
  ("All prompts" when nothing is picked), and Invocation says Direct or Through an adapter once a model is chosen, so a filled
  row in the window is a filled section in Details.
- In the prompt window the edits ("Changes made") stay just before the closed rows, where Details has them.
- A row's description line ("One line", "Format: {company name}") now shows inside the row when it is opened, not on the closed
  row, which reads only its label, its value and the chevron.
