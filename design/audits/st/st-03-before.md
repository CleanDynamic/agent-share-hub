# ST-03 before: the step viewer on desktop

Written with ST-02's, ST-04's and ST-05's files, after the first pass of the code and before its tests.

## Assumptions

- **The stage and panel.** `DesktopViewer.tsx` drew them for a picture. The frame is shared as `DesktopFrame.tsx`; the panel is the layout's own.
- **No Comment button.** The panel holds the conversation, so the bar has Suggest an edit (Edit for the builder), Rebuild from here, Copy and Save.
- **Keys.** Left and Right move, and not while typing or in a box that scrolls sideways (`keyIsElsewhere`, the picture viewer's).
- **The counter** reads the item's own number over the build's steps, then "End".

## Plan

- Part 1, the stage -> verified by: `stepViewer/st03.desktop.test.tsx` (the recipe's numbers).
- Part 2, the panel -> verified by: the same file (its order, the bar's names, no Comment button).
- Part 3, keys, counter and end -> verified by: the same file, and `e2e/step-viewer/film.spec.ts` (desktop).
