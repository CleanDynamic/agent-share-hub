# VW-01 before

## Assumptions

What the two panels and the two phone blocks show today, and where each line goes in the one panel's four zones (1 what it is, 2 its story, 3 what you can do, 4 the conversation).

### Pictures, desktop (`DesktopViewer`, `DesktopFrame`)

| Today | Goes to |
| --- | --- |
| Byline: picture, name, handle, Follow, day (`BuildByline`) | 1, the meta line: name and day only. Follow leaves the panel; it stays on the page |
| Caption 17/24 | 2, text at 15/22 |
| "From Step 14 · Title" under the caption, a link | 1, the context line, first, with the step's number badge; still a link |
| No title | 1, the build's title |
| Bar: Rebuild, Like, Save, Share spread evenly | 3, four equal columns, the same four |
| Comments: heading, box, rows | 4, the same order, with the growing box |
| "2 / 5" on the stage | Stays, and the meta line says "picture 2 of 5" |
| The Map, last item: caption is the build's head line | 1 title and meta without a count; 2 the head line |

### Pictures, phone (`PhoneViewer`)

| Today | Goes to |
| --- | --- |
| Caption 16/22 at 600, three lines, a press opens it | 2, two lines at 15/21; the press still opens it |
| Step line | 1, the context line |
| No title, no byline | 1, the build's title and the meta line |
| Pills: Comment, Rebuild, Like (shared width), Save, Share (rounds) | 3, four equal pills at 38: Comment, Rebuild, Like, Save. Share is not among the reference's four |
| Box in the flow under the pills | Pinned to the foot, growing upwards |
| Comment focuses the box | Opens the comments sheet, as a step's does, with the box above the comments |
| The shade under the block where a picture reaches it | Stays |

### Steps, desktop (`DesktopStepViewer`)

| Today | Goes to |
| --- | --- |
| "Step 6 of 22 · Session 3 · Claude Code · 25 Nov" | 1, the context line without the day |
| Title 17/24 | 1, the title at 19/26 |
| The day | 1, the meta line, with the step's words counted |
| Sent with it, Made, Came back from, Used in | 2, rows with a 96 label column |
| Bar: Suggest an edit (or Edit), Rebuild from here, Copy, Save | 3, the same four |
| Heading, rows, then the box last | 4, heading, box, rows |
| The Result: the end line, the build's title, the build's bar and comments | The same zones, the end line as context |

### Steps, phone (`PhoneStepViewer`)

| Today | Goes to |
| --- | --- |
| Title, then the place line | 1, the place line first, then the title, then the meta line |
| Sent with it, Made, Came back from, Used in | Not in the reference's phone block; the desktop panel keeps them, and the step's card and window still name what it uses |
| Pills: Comment, Suggest an edit, Rebuild (shared width), Copy, Save (rounds) | 3, four equal pills: Comment, Suggest an edit (or Edit), Rebuild from here, Save. A draft keeps Edit and Copy |
| Box in the flow | Pinned to the foot |
| Sheet: heading, rows, box last | Heading, box, rows |

### The prompt's facts, checked

- "Branch `vw-01-one-panel`": the session's instructions name another branch, which is used.
- "Made by": the site says "Came back from" for this line since the LC series. The site's word stays.
- "The build page's box grows the same way": `Comments` is one component, so the change reaches it. Reply and Edit boxes under a comment are not the comment box and stay as they are.
- The measures are all in `viewerRecipe.ts` from VW-00 (`PANEL`, `BLOCK`, `COMMENT_BOX`).
- The panel's stills draw it on the card surface, and the field on it darker. The page's `t.surface` and `t.module` are compared against the stills in Part 2.
- The kind and the model are already only in the stage card's head.

## Plan

- Part 1: `GrowingCommentBox`, used by `Comments` and by the viewers' foot -> verified by: `GrowingCommentBox.test.tsx` (height, limit, Post's fill, one line after posting) and the `Comments` tests.
- Part 2: `ViewerPanel`, `ViewerBlock` and their item description -> verified by: `viewerPanel.test.tsx` (zone order, box above comments, accessible names, the decision slot).
- Part 3: pictures and steps give their items to both; the old lines, bars and pills go -> verified by: the PV and ST tests, changed only where VW-01 changes what they say, and `e2e/viewers/panels.spec.ts` at 1440 x 900 and 390 x 844.
- The end: lint, types, build, every test, the walks -> verified by: their output, and the frames beside `panel-*.jpg`.
