# WD-13: Code sent with a prompt, made by a prompt, and written by hand

Read `design/prompts/wd-series/README.md` (Decisions 18 to 23) first. Match `design/reference/code/pictures/code-sent-with.png`, `code-made-by.png` and `manual-with-code.png`.

Pull request title: **WD-13 code inside a step**. Branch `wd-13-code-sent-made-manual`.

## Part 1: code sent with a prompt

Header `3.2 · Code · Sent with Step 3`, title the file name or the first line. In order: Where is it from? (Paste code, Upload files, From an earlier step, From the repository), with the picked source as an Inputs-style row under it (a repository file shows `owner/shop · src/router.ts · commit 4f2a91c`); What is it, and why was it sent?; What are you sharing? (Whole file, Part of a file, Not shared); Code, read only when it came from the repository or an earlier step, with "Read from the repository at commit …"; Language and Licence as rows ("MIT · from owner/shop"); the button; Where it goes.

## Part 2: code made by a prompt

Header `3.4 · Code · Made by Step 3`. In order: "Changes to Search.tsx · +3 −1" with Changes and Resulting code, Show more surrounding code, Copy resulting code, Copy changes · patch, and the scan line; "Version 2 of Search.tsx" with the earlier version as a row that opens it; Changed after the AI wrote it? with What changed?; Outputs; the button; What it does ("The prompt in Step 3 says what was asked" until filled), Use this code. No "Generated with": harness and model are in the place line (Decision 21).

When there is no earlier version, the code section is the editor with "· n lines".

## Part 3: code written by hand

The manual step's window (its progression's review) gains a Code section after the answers: one row per code tile it holds, as its tab, with "Attach code" on the section head and Remove on each row. The code tile's own window is `6.1 · Code`, the editor, Language, then the button and What it does and Use this code.

## Part 4: compare and check

Film the fixture's 3.2, 3.4 and Step 6 at 1440 and 390, both themes, into `design/audits/wd/wd-13/`, beside the pictures. Tests: Changes shows exactly `lineDiff`'s lines; Copy resulting code never contains a `+` or `-` marker column; a version row opens that version; the manual step lists its code and nothing else can be attached to it.
