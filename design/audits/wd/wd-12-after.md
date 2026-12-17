# WD-12 after: Add code asks where it goes, and the code prompt window

Pictures: `design/audits/wd/wd-12/` (`add-code-*` and `code-prompt-*`, 1440 and 390, Dusk and Exhibition), filmed by `e2e/wd/film-add-code.spec.ts`; read beside `design/reference/code/pictures/add-code.png` and `code-prompt.png`.

## Done
- `AddCodeWhereDialog`: four choices with a line each; Send with and Made by only when a prompt is selected or above the insertion point (`codeChoices`, `src/lib/build/codePlaces.ts`).
- `AddCodeDialog` takes `place`. A code prompt gets: Code with lines and the scan line, "The code isn't shared", What are you sharing? (needed), Language as a row ("suggested from the code" / "read from the file name"), What did you ask?, Where it goes, Source and permissions. Several files ask "Keep these files in one step" or "Make a step for each file".
- Not shared replaces the code section with "Why isn't the code shared?" and its line; What does this code do? is needed; saves `shared: "none"`, empty `source`.
- Scan line under every code editor, edit mode included; never "Safe to publish".
- A picked language sets `language_set` and survives an upload.
- `useComposePrompts.addCodeSteps` writes by place (`codeWriteFor`): prompt, sent (inside the step), made (`made_by`), manual (inside the manual step).

## Differences from the prompt
- Branch is the session's `claude/festive-turing-zz4lzq`, not `wd-12-add-code-and-code-prompt`.
- Sent, made and by-hand code open the same dialog without the code prompt's questions; WD-13 completes them. They drop "Generated with" (Decision 21).
- Written by hand with no manual step selected adds one with the tool "By hand" and the line "Code written by hand", for the builder to edit.
- The code prompt window's Outputs section, Inputs and Use this code are not added here; Outputs and Inputs come from WD-04's tabs once the step exists.
- Decisions 22's Changes / Resulting code views are WD-13/14; `based_on` is not asked here.
- The film's "Where does it go?" shows Step 2 where the picture shows Step 3: the fixture's third step is not a prompt.
- Dev states `code-where` and `code-new` added to `WdDemo`.

## Checks
- Tests: `codePlaces.test.ts`, `AddCodeWhere.test.tsx` (each choice makes the node `codeRoleOf` says; Send with only with a prompt; Not shared saves with no code and needs a purpose; scan line). `listWindows` and `useComposePrompts.agents` updated for the new wording and call shape.
- `sessionNumbers.test.ts` fails before this change too (`mapMoments.ts`); not touched.
- Full suite once: 26 files failed, most from jsdom canvas errors and worker timeouts under load; the Add code related files were re-run and pass.
