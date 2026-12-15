# LC-01: the words

Read the README's table "The words" first. Pull request title: **LC-01 shorter, exact words**. Branch `lc-01-words`.

## Part 0

Plan file `design/audits/lc/lc-01-before.md`. List every row of the README's table with the file and `*_COPY` key it lives in today, and every other place the same string is used: tests, fixtures, aria-labels, notifications, phone sheets. Search for it with `grep -rn` over `src/`.

## Part 1: change the words

Change each string in its `*_COPY` object as the table says. Where a string is built from parts, give the function the piece's real name:

- "What the app added" becomes `What ${harness} added`, from the session's harness. If there is no harness, it says "What was added".
- "Comment on Step n" stays in menus and anywhere outside Step n. Inside Step n's own window it reads "Comment". Use `useSaidAbove().stepNumber` to tell.
- "Open result" says what opens, by result kind:
  - a deployed app: "Open site";
  - a link: "Open link";
  - a file: "Open file";
  - a data table: "Open table".

  Other kinds keep "Open".
- "Passed n of m rounds · since d" becomes "Passed n of m · since d".
- "Step 1 of 6" in the window place line becomes "1 of 6". The step number is already in the eyebrow, "Step 4 · Prompt".

Aria labels keep the full meaning. "Remove" in the menu has the accessible name "Remove Step 3". "Copy" has "Copy the prompt of Step 4". "Comment" has "Comment on Step 4".

## Part 2: compare and check

Film `c3-menu`, `b2-window`, `b2b-window` and `b3-result` into `design/audits/lc/lc-01/` beside the reference. Run the WD audit checks A-01 and A-04 on every window you changed. Tests: no rendered window contains "Copy prompt", "Output of", "Paste in:", "What the app added" or "rounds ·". The accessible names above are present.
