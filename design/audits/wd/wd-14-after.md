# WD-14 after: code for readers

Branch `claude/youthful-cannon-23bxkq` (the prompt names `wd-14-code-reader-and-tiles`).

Pictures: `design/audits/wd/wd-14/` (windows `step-4-prompt`, `step-3-2-sent`, `step-3-3-made`, `step-6-1-manual`, `step-4-private`, plus `list` and `map`; 1440, 1180, 900, 390; Dusk and Exhibition), filmed by `e2e/wd/film-code-reader.spec.ts`. Dev page states: `code-reader-prompt | sent | made | manual | private`, `code-list`, `code-map`.

## Done
- Reader windows for code (`CodeReader`): one line in `t.text2`, gaps line, Copy code (or Changes / Resulting code with two copy buttons), Made by with "Changed after the AI wrote it?", Versions when more than one, key/value rows, Outputs for made code; a code prompt opens with "What did you ask?"; not shared code shows purpose and reason and no Copy.
- Tiles and tabs: code prompt tile reads "Code prompt · <harness>", title, one mono line, no code preview; sent code is an inner tile with the same line; made and hand-written code are tabs, and versions of one file keep one colour (`sameFileOf` in `stepEdges.ts` and `MomentMap.tsx`).
- Other places use `codeRoleOf` and the same words: `readerFacts` and `tileSections` (Language and Generated with dropped; Made by and Versions added), `mapInside`, `postRefs.refKindOf`, `windowPlace`, `readerSteps` ("Made in step 3 · used in step 5"), `portable` (Download gives the resulting code in a fenced block, plus changes when there is an earlier version; Copy gives no code), `rebuild` ("Changed Search.tsx in Step 3"), `buildFileImport` (an imported code block lands as a code prompt unless it says which step made it).
- Tests: `codeReader.test.ts`, `CodeReader.test.tsx`; older suites updated where the words changed on purpose.

## Differences from the prompt
- The harness in "Code prompt · <harness>" is the code's own tool, not the session's.
- Tile line and window line are one identical string, so the pictures' two variants are one.
- The film's Map is `ReaderMap`, not `MomentMap`.
- Made code opens through a new `madeCode` list, because a made piece is not a step and `MapCanvas` draws every built piece.
- `sessionMap` and `mapFile` keep the word "Code" (interchange format).
- The published artefact renderer and Add code's dialog still say "Generated with" and show Language.
- Download's file name is the existing "Filename:" line. The "Code not shared" heading repeats the line.
- `bp05.need` (4 to 7 files), `bp06.pick` (one more lit row) and `ReferenceGroupWindow` ("Code prompt") expectations changed: made code now lists with files, as BP-05 words it.

## Questions
- Should the artefact renderer and Add code drop "Generated with" and Language too?

## Dead code seen
- None removed beyond the local `LANGUAGE_LABEL` in `tileLines.ts`.

## Checks run
- `npx tsc -p tsconfig.app.json --noEmit` clean; `npm run lint` no errors.
- Vitest compared with a baseline worktree: the new suites pass. Failures that also fail on base remain (`windowShell.test.tsx` ModalShell title 20/500, `sessionNumbers.test.ts`, and the baseline's other flaky ones).
- Film: 56 pictures filmed at all four widths in both themes.
