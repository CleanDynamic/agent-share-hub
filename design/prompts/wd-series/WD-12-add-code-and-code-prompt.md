# WD-12: Add code, and the code prompt window

Read `design/prompts/wd-series/README.md` (Decisions 18, 23 to 25) first. Match `design/reference/code/pictures/add-code.png` and `code-prompt.png`.

Pull request title: **WD-12 add code and the code prompt**. Branch `wd-12-add-code-and-code-prompt`.

## Part 1: Add code asks where it goes

Add › Code (and the step menu's Add code) opens a short window first: "Where does it go?" with four choices, each with one line under it:

- **Code prompt**: send code as the instruction. It becomes its own step.
- **Send with Step n**: code sent alongside the prompt. It becomes n.2 (the next number in the group). Offered when the List has a prompt selected or above the insertion point.
- **Made by Step n**: code the harness wrote. It becomes an output tab.
- **Written by hand**: add a manual step and attach the code to it, or attach it to the selected manual step.

Continue opens the matching window (this prompt's code prompt window, or WD-13's). Under 768 the choices are the phone sheet's list.

## Part 2: the code prompt window, builder

Header `4 · Code prompt`, title from `purpose` or the first line of the code. In order: Code (the editor, with "· n lines" and the scan line, Decision 22's views when `based_on` is set); Language as a row ("TypeScript · suggested from the code"); What are you sharing?; What did you ask?; Outputs; then the button and the optional sections (Inputs, Where it goes, Use this code, Source and permissions) as WD-10 draws them. Upload files sits on the code's section head; several files ask "Keep these files in one step" or "Make a step for each file" (Decision 25).

Not shared: the code section is replaced by "Why isn't the code shared?" and the line "Readers see what it did and how it was made. They can't copy it or rebuild from it.", and What does this code do? becomes needed.

## Part 3: the scan line

Under every code editor: "No supported secret patterns found. Other private information may still be present." when the scan passes, or the scan's findings as today. Never "Safe to publish".

## Part 4: compare and check

Film Add code and the fixture's Step 4 at 1440 and 390, both themes, into `design/audits/wd/wd-12/`, beside the two pictures. Tests: each choice makes the node `codeRoleOf` says; Send with is offered only with a prompt to send with; Not shared saves with no code and needs a purpose; a picked language survives a file upload.
