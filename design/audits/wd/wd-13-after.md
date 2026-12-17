# WD-13 after: code sent with a prompt, made by a prompt, and written by hand

Branch `claude/charming-bohr-sfnq4n` (the session's; the prompt names `wd-13-code-sent-made-manual`). WD-11 and WD-12 have merged (`11b75ad`, `812998a`).

Pictures: `design/audits/wd/wd-13/` (`step-3-2-sent`, `step-3-3-made` and `-lower`, `step-6-manual`, `step-6-1-code`; 1440 and 390; Dusk and Exhibition), filmed by `e2e/wd/film-code-inside.spec.ts`; read beside `design/reference/code/pictures/code-sent-with.png`, `code-made-by.png` and `manual-with-code.png`. The windows open on the dev page: `/dev/kit/pages/sandbox?build=wd&window=code-sent | code-made | code-manual-step | code-manual`.

## Done
- `CodeInsideDialog` (edit windows for code sent, made and written by hand), opened by `TileEditDialog` when `codeRoleOf` says the tile is not a code prompt. A code prompt keeps WD-12's window.
  - Sent (3.2 · Code · Sent with Step 3): Where is it from? (Paste code, Upload files, From an earlier step, From the repository) with the picked repository file as a row (`owner/repo · path · commit …`); What is it, and why was it sent?; What are you sharing? (Whole file, Part of a file, Not shared); Code, read only when it came from the repository or an earlier step, with "Read from the repository at commit …"; Language and Licence; the button; Where it goes, Source and permissions.
  - Made (3.3 · Code · Made by Step 3): "Changes to Search.tsx · +n −n" with Changes and Resulting code, Show more surrounding code, Copy resulting code, Copy changes · patch and the scan line; "Version n of Search.tsx" with the earlier version as a row that opens it; Changed after the AI wrote it? with What changed?; Outputs; Language; the button; What it does ("The prompt in Step 3 says what was asked" until filled), Use this code, Source and permissions. With no earlier version the section is the editor with "· n lines".
  - Written by hand (6.1 · Code): the editor, Language, the button, What it does, Use this code.
  - No "Generated with" anywhere (Decision 21).
- The manual step's window has a Code section after its answers: one row per code tile as its tab, "Attach code" on the head (new handler `onAttachCode`, wired in `SandboxPage` to Add code aimed at that step), Remove on each row.
- Made code opens as a window (`madeCodeView`): a made piece is not a step, so it had no view before. Its place line is the step that made it.
- `src/lib/build/codeInside.ts`: `codeInsideOf`, `manualCodeOf`, `earlierChoicesOf`, `shownDiffLines`, `resultingCodeOf`, `patchOfChanges`. Two optional keys with cleaners in `codeFields.ts`: `from_node` and `part_note`.
- A manual step's code is no longer listed under its Inputs as "sent with the prompt" (`stepEdgesOf`): it is the step's Code section.

## Differences from the prompt
- Branch is the session's, not `wd-13-code-sent-made-manual`.
- The fixture's made code is 3.3, not 3.4 as the picture says; the number is the step group's own.
- Colours of added and removed lines are `--danger-text` and `--action` at low alpha: the tokens have no green, and the pictures' green is not a token.
- Add code's window (WD-12) still opens its own form for sent, made and by-hand code; these windows are the ones a saved tile opens. Add code stays as WD-12 left it.
- "From an earlier step" lists this build's other code pieces (not files); Upload files takes one file.
- The made window's "Outputs" row reads "Made here" until a step takes it in (`uses`), then "Used in Step n · Code".
- The first field takes focus on open, as every window does; on Changes that is the read-only Changes well (`role="textbox"`, `aria-readonly`), so the window opens at its top.

## Checks
- Tests: `src/pages/site/compose/CodeInside.test.tsx` (headers, order of sections, Changes shows exactly `shownDiffLines` of `lineDiff`, Copy resulting code is the code with no marker column, Copy changes is `patchOf`, a version row opens that version, the manual step lists its code and `nestRefusal` refuses anything else).
- `npx tsc -p tsconfig.app.json --noEmit` clean; `eslint` on the changed files: two existing fast-refresh warnings only.
- `sessionNumbers.test.ts` fails before this change too (noted in WD-12).
