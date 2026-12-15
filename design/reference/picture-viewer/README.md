# The picture viewer: reference for PV-00 to PV-07

A build's pictures open the way X opens a post's media: full screen, the picture centred, the post's own words for it as a caption, and the actions below. Swiping (phone) or the arrows (desktop) move through **that build's pictures only, then its Map**, and then stop. Nothing from anyone else follows.

The pictures and films here were drawn on the live build page (`/b2/<slug>`, the BP series' example build, `e2e/build-page/build.ts`). The viewer in them is a prototype script laid over the page and built from the page's own parts. **The prototype is the target to match, not code to copy**: the series builds the viewer as real components.

| Path | What it is |
| --- | --- |
| `openbuilds-picture-viewer-phone.mp4` | 390 × 844, dark. Open from the post, the caption opened and closed, four pictures by vertical swipe, the Map, the end, swipe down to close |
| `openbuilds-picture-viewer-desktop.mp4` | 1440 × 900, dark. Open, next through four pictures, the live Map (scroll, Expand all, select a tile, double-click opens its window), the comments, Close |
| `pictures/phone-1-page.jpg` to `phone-7-end.jpg` | The phone states in order |
| `pictures/desktop-1-page.jpg` to `desktop-8-comments.jpg` | The desktop states in order |
| `pictures/x-reference.jpg` | X's own media viewer on a phone (440 × 956 points). The measurements below come from it |
| `source/phone-viewer.js.txt`, `source/desktop-viewer.js.txt` | The prototype overlays: every measurement and behaviour in one place |
| `source/film-phone.spec.ts.txt`, `source/film-desktop.spec.ts.txt` | The Playwright walks that filmed them. They use the BP fixture, `e2e/a11y/fakeDb` and `e2e/build-page/storage`. Rename to `.spec.ts` under `e2e/picture-viewer/` to run |

## Measurements

### Phone

They are taken from X, at the screen sizes in `x-reference.jpg`.

**Layout**
- **Backdrop:** the existing `VIEWER_SCRIM` (`src/components/post/media/shade.ts`).
- **Close:** the existing round Close (44, `PICTURE_SHADE`, `PICTURE_INK`) at 16, 16.
- **Picture:** contained, fitted to the screen width and to the height less 72 at the top and the bottom, and **centred on the whole screen**.
- **ALT badge:** the existing one, 8 in from the picture's top left.

**The bottom block**, stacked from the bottom up, 20 from each side:
1. **Comment box:** the site's own (`Comments`' box), 12 from the bottom.
2. **Actions:** 12 above the comment box.
   - Pills 40 high, 8 apart, filled with the page's control fill (the fill of the build head's Copy, Download, Save and Share bar).
   - Comment, Rebuild and Like share the width, each with its count. Save and Share are 40 rounds.
   - Icons are the phone set (`MobileIcon`: `reply`, `rebuild`, `heart`, `save`, `share`) at 20. Counts are 16 at 600. A count of 0 is not drawn.
3. **Step line:** the picture's "From step n" line, as the post draws it, 16 above the pills. It takes the place of X's time.
4. **Caption:** 12 above the step line, 16 on 22 at 600, at most three lines with an ellipsis.

**Behaviour**
- **Backing:** where the picture reaches under the block, the block sits on `PICTURE_SHADE` from the screen's edge to the bottom.
- **Caption open:** tapping the caption opens it upwards to the full text over the same backing. Tapping again closes it to three lines.
- **Moving:** vertical, one item per swipe, snapping. Past the last item the swipe gives a little and settles.
- **Closing:** swipe down.

### Desktop

**Stage**
- The screen less a 400 panel on the right.
- Each picture is centred in the stage and fitted within the stage less 88 at the sides and 64 at the top and the bottom.

**Controls**
- **Close:** the existing round one, at 16, 16.
- **Previous and next:** the same round recipe with `chevl` and `chev` (`Glyph`, 20), at the middle of each side of the stage. Each is hidden at its end.
- **Counter:** "2 / 5" on `PICTURE_SHADE` at the top centre of the stage.

**Panel:** the page's card surface, a 1 px left rule in the page's own divider colour, padding 24. In order:
1. **Byline:** the builder's byline as the build page draws it.
2. **Caption:** 12 below the byline, 17 on 24, in full.
3. **Step line:** 8 below the caption.
4. **Action bar:**
   - 16 below the step line, running the panel's full width.
   - A 1 px rule above and below it, 4 inside each rule.
   - Rebuild, Like, Save and Share, spread evenly: phone icons at 22, 44 targets, counts 15.
   - No Comment: the comments are directly under it.
5. **Comments:** 16 below the bar. The build's comments section (`Comments`) as the page draws it, its heading lined up with the caption, scrolling inside the panel.

**Moving**
- The picture slides out to the left and the next comes in from the right.
- The panel's lines change over the same time:
  - the old lines fade out over the first half and the new ones fade in over the second;
  - the block's height eases from the old height to the new, so the bar and the comments move smoothly.

### Both

- **Order:** the build's pictures in the order the post shows them, then the Map. The viewer opens on the picture pressed.
- **The Map:** the build's own live Map, at the stage's size, with every control working.
  - **On desktop:** scroll, Start, Expand all, select a tile, double-click a tile to open its window. The window opens above the viewer.
  - **On the phone:** the Map fitted to the screen, which can be pinched and panned.
  - **Its caption:** the build's head line, "8 sessions · 1 agent · 22 steps · 24 Nov–1 Dec".
- **Caption:** the post's own paragraphs between the previous picture and this one, with their reference links. For the first picture, every paragraph before it.
- **What is not shown on the phone:** the byline. One picture was opened, not the build.
