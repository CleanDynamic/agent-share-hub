# WD-14: Code for readers, its tiles, and every other place code shows

Read `design/prompts/wd-series/README.md` (Decisions 18, 21, 22, 25) first. Match `design/reference/code/pictures/code-made-by-reader.png` and `list.png`.

Pull request title: **WD-14 code for readers**. Branch `wd-14-code-reader-and-tiles`.

## Part 1: reader windows

For every place: one line at body size, `t.text2` ("Changes to Search.tsx · version 2 · TypeScript", "Whole file · src/router.ts · TypeScript", "Code not shared · private project"); the gaps line for what wasn't recorded; the code with Copy, or Changes and Resulting code with their two copy buttons; Made by (the prompt as a row, Changed after the AI wrote it?); Versions, when there is more than one; the rest as key and value rows; Outputs. A code prompt's reader window opens with What did you ask? as text above the code. Not shared shows the purpose and the reason, and no Copy.

## Part 2: tiles and tabs

- A code prompt's tile: type line "Code prompt · <harness>", title, then one mono line: scope · file · language, or "Changes to Search.tsx · based on Step 1", or "Code not shared · <reason>". No code preview.
- Code sent with a prompt is an inner tile of its group, with the same mono line.
- Made code and hand-written code are tabs (MV-03), in the file's colour; the same file across steps keeps its colour, so its versions read as one file.
- Phone tiles show the type line, the title and the mono line.

## Part 3: every other place

Change each so it uses `codeRoleOf` and the same words: `readerFacts.ts`, `tileSections.ts` (the "Language" section and "Generated with" go; Made by and Versions come in), `mapInside.ts`, `postRefs.ts`, quotes and suggestions in comments, post attachments, Copy and Download (BP-02: Copy gives no code, as BP Decision 8 says; Download gives the resulting code in a fenced block with its file name, and the changes when it has an earlier version), Compare and lineage Δ lines ("Changed Search.tsx in Step 3"), What you need (BP-05: a made file row says "Made in step 3 · used in step 5" for code as for files), and the importers (`buildFileImport.ts`: an imported code block lands as a code prompt unless the import says which step made it).

## Part 4: compare and check

Film the fixture's Steps 3, 4 and 6 on the List and the Map, and each reader window, at 1440, 1180, 900 and 390, both themes, into `design/audits/wd/wd-14/`, beside the pictures. Tests: a tile's mono line equals its reader window's first line; Copy never contains code; Download holds the resulting code; a not-shared code tile has no Copy anywhere; versions of one file share a colour on the Map.
