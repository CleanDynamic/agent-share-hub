# VW-01: one panel, and the comment box that grows

Branch `vw-01-one-panel`. Pull request title: **VW-01 one panel for every viewer**.

Match these pictures, with the reference README's "The panel", "The phone block" and "The comment box":
- `pictures/panels-desktop.jpg`;
- `pictures/panels-phone.jpg`;
- `pictures/comment-box.jpg`.

## Part 0

Plan file. Record:
- PV's and ST's panels and blocks, line by line;
- what each shows today, and where each part goes in the four zones.

## Part 1: `GrowingCommentBox`

One component for the comment box.

**At rest**
- One line, with Post inside the box at its bottom right.
- The field's fill and border, a 22 radius.
- Post is on the control fill while the box is empty, and on the primary fill once something is typed.

**Growing**
- Its height follows its content, line by line.
- It stops at a limit given by where it sits: the window less 24 at each end in a panel, and up to Close on the phone.
- Past the limit it scrolls inside and keeps the line being typed in view.
- After posting it goes back to one line.

**Where it goes**
- `Comments` uses it, so the build page's box grows the same way. Keep everything `Comments` does today: posting, carrying work, Reply, the "Comment on Step 4" request.

## Part 2: `ViewerPanel` and `ViewerBlock`

Both take one item description:
- context: a badge and its words;
- title;
- meta;
- story: text, rows and a list;
- four actions;
- the conversation: the count heading, the comment items, the placeholder.

**`ViewerPanel`** draws the four zones as the reference README says:
- the comment box sits under the count heading and above the comments;
- as the box grows, the panel moves up with it so the line being typed stays in view.

**`ViewerBlock`**
- Draws the phone block: context, title, meta, two lines of text, four icon-only pills at 38.
- The box is pinned to the foot; in the comments sheet it sits above the comments.
- `ViewerBlock` takes an optional `decision` slot in place of the pills (VW-02 uses it).

## Part 3: pictures and steps use it

Give PV's and ST's viewers the panel and the block, with the content the panel stills show.

**Pictures**
- Context: the picture's step line.
- Title: the build's title.
- Meta: "builder · day · picture n of m".
- Text: the caption.
- Actions: Rebuild, Like, Save, Share.
- Conversation: the build's comments.

**Steps**
- Context: "Step 6 of 22 · Session 3 · Claude Code".
- Title: the step's title.
- Meta: "day · n words".
- Rows: Sent with it, Made or Made by, Used in.
- Actions: Suggest an edit (count), Rebuild from here, Copy, Save.
- Conversation: the step's own comments and suggestions.

The kind and model stay in the stage card's head, not in the panel, so they are not said twice.

## Checks

- **Unit tests:**
  - **The box:**
    - its height follows its content;
    - it stops at its limit and scrolls past it;
    - Post changes fill when something is typed;
    - it goes back to one line after posting.
  - **The panel:**
    - the zones come in order;
    - the box sits above the comments;
    - the actions have accessible names.
- **Playwright:** `e2e/viewers/panels.spec.ts` for pictures and steps at 1440 × 900 and 390 × 844. Put its frames beside the matching `pictures/panel-*.jpg` in the report.
