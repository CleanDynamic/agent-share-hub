# VW-05: the code viewer

Branch `vw-05-code`. Pull request title: **VW-05 code viewer**.

Match the third section of `openbuilds-five-viewers.mp4`, and `pictures/panel-*-5-code.jpg`.

## Part 0

Plan file. Record:
- the code tile's renderer and its line numbers;
- the language names it shows;
- Decision 7: how two outputs with one file name are found.

## Part 1: tabs and the file

**Items:** the build's code outputs, as tabs (`role="tablist"`) across the top of the stage card, in step order.
- Moving between tabs moves between items.
- Left and Right move on desktop.

**The change**
- With an earlier version (Decision 7), the head line reads "Changed by Step n against the version Step m made · +a −r".
- The file shows in full, with the added and removed lines marked and + and − beside the line numbers.
- Without one, it reads "n lines" and shows the plain file.

**Copy** on the head line's right copies the current file, and says Copied.

## Part 2: the panel

- Context: "Step n · Session s · harness".
- Title: the path.
- Meta: "language · n lines · +a −r".
- Rows: Made by, Changed by, Used in.
- Actions: Copy, Download, Save, Share.
- Conversation: the step's comments.

## Checks

- **Unit tests:**
  - the earlier version's pick;
  - the line diff;
  - the counts;
  - Copy.
- **Playwright:** the code section at both sizes. The walk's earlier `iht.ts` is a test fixture.
