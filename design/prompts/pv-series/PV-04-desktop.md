# PV-04: the desktop viewer

Branch `pv-04-desktop`. Pull request title: **PV-04 the picture viewer on desktop**.

Match `openbuilds-picture-viewer-desktop.mp4` and `pictures/desktop-*.jpg`, with the measurements in the reference README's Desktop section.

## Part 0

Plan file. Record:
- the build page's byline component;
- the card surface token and the page's divider colour token;
- `Comments`' props and whether it can be drawn in a narrower column with its own scroll;
- `EngagementRow`'s handlers for Rebuild, Like and Save, and the head's Share.

## Part 1: stage and controls

From 768:
- **Stage:** the screen less the 400 panel. Each picture is centred and fitted (the stage less 88 at the sides and 64 at the top and the bottom), with its ALT badge.
- **Close, previous and next:** the existing round buttons. Each arrow is hidden at its end.
- **Counter:** "2 / 5" on `PICTURE_SHADE` at the stage's top centre.
- **Keyboard:** Left and Right move.
- **Moving:** the picture slides out left as the next comes in from the right.

## Part 2: the panel

The page's card surface, a 1 px left rule, padding 24, scrolling as one column. In order:
1. **The byline.**
2. **The caption,** in full, 17 on 24, by the post's renderer.
3. **The step line,** 8 below.
4. **The action bar,** 16 below.
   - Full width, a 1 px rule above and below, Rebuild, Like, Save and Share spread evenly.
   - Phone icons at 22, 44 targets, counts at 15.
   - No Comment button.
5. **The comments,** 16 below the bar.
   - The build's `Comments`: its heading, the box and the thread.
   - The heading lines up with the caption.
   - There is no gap above the heading beyond the 16.

## Part 3: the smooth change

Moving between items:
- the old lines fade out over the first half of the move and the new ones in over the second, so they never overlap;
- the block's height eases from the old to the new over the same time, and the bar and the comments move with it;
- under reduced motion everything changes at once.

## Part 4: open and close

- **Open:** the picture grows from its place on the page.
- **Close:** Close (or Escape) fades the viewer, the page is where it was, and focus returns to the picture pressed.

## Checks

- **Playwright:** `e2e/picture-viewer/film-desktop.spec.ts` runs to the Map. Put its frames beside `pictures/desktop-2-open.jpg`, `desktop-3-picture-4.jpg` and `desktop-8-comments.jpg`.
- **Unit tests:**
  - the arrows hide at the ends;
  - the counter;
  - Left and Right;
  - no Comment action in the bar;
  - the comments' heading is aligned with the caption (measured);
  - the panel's height is eased between two caption lengths.
- **Widths:** 1440 and 1180, both themes.
