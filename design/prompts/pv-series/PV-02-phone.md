# PV-02: the phone viewer

Branch `pv-02-phone`. Pull request title: **PV-02 the picture viewer on the phone**.

Match `openbuilds-picture-viewer-phone.mp4` and `pictures/phone-*.jpg`, with the measurements in the reference README's Phone section.

## Part 0

Plan file. Record:
- the existing viewer's swipe code;
- the phone sheet patterns (`FullPromptWindow`'s phone sheet);
- the comment box component inside `Comments`, and whether it can be drawn alone;
- where the pill row's fill (the head bar's control fill) comes from as a token.

## Part 1: the frame

Below 768 the viewer is:
- the scrim;
- the round Close at 16, 16;
- a vertical track of items, one screen each.

Each picture is contained and centred on the whole screen (the reference README's rule), with its ALT badge. The track snaps one item per swipe, follows the finger, and settles with the composer's easing. Up and Down move with the keyboard.

## Part 2: the bottom block

Each item draws, from the bottom up, 20 in from each side:
1. **The comment box:** the site's own, posting to the build's comments as on the build page.
2. **The pill row.**
   - Comment, Rebuild and Like share the width, with their counts.
   - Save and Share are rounds.
   - Comment focuses the comment box; Rebuild goes where the head's Rebuild goes; Like, Save and Share use the build page's hooks.
3. **The step line,** as the post draws it, a link to that step.
4. **The caption,** drawn by the post's renderer, at three lines with an ellipsis.

There is no byline. Where the picture reaches under the block, the block sits on `PICTURE_SHADE` to the bottom edge.

## Part 3: the caption opens

Tapping the caption, or Enter on it (a button with `aria-expanded`), opens it upwards to its full text over `PICTURE_SHADE`, easing the height. A tall caption scrolls inside, up to half the screen. Tapping again closes it. Moving to another item closes it.

## Part 4: open, end and close

- **Open:** the picture grows from its place on the page to its place in the viewer, as the film shows.
- **End:** past the last item the track gives a little (at most 70) and settles. Nothing loads.
- **Close:** swiping down from any item closes the viewer, moving the item down and fading the scrim, and focus returns to the picture pressed.

## Checks

- **Unit tests:** the layout numbers come from `viewerRecipe.ts`; the caption's `aria-expanded`; Up and Down; Escape.
- **Playwright:** `e2e/picture-viewer/film-phone.spec.ts` runs. Put its frames beside `pictures/phone-3-open.jpg`, `phone-4-caption-open.jpg`, `phone-5-next-picture.jpg` and `phone-7-end.jpg` in the report.
- **Themes:** both, at 390 × 844.
