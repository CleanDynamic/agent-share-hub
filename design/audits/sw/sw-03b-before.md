# SW-03b plan

SW-03b fixes the three differences SW-03a's report named, and nothing else. SW-03 (#572) and SW-03a (#574) have not merged, so, as with SW-03a, this is stacked: branch `sw-03b-dev-page-fixes` from `sw-03a-groups-follow-up`, and the PR's base is SW-03a's branch, so its diff is only SW-03b.

## What each fault is (checked at `d3643bc`, SW-03a's head, 8 December 2026)

### 1. The attach picker covers the top of the page at 390

- `AttachPicker.tsx` already draws its list in the site's phone menu under 768 (`PhoneBottomSheet`, `height="half"`, the one `NewPostWindow`, `PhoneReplyBar` and the composer's phone sheets use). The sheet is fixed to the bottom of the screen, leaves the top half of the page visible, closes on Escape, a tap on the scrim and its close button, and gives focus back to the button that opened it (`useWindowFocus`).
- The picture's fault is in the dev page's picture only. The 390 shot was a full-page screenshot, and a full-page screenshot paints a fixed sheet at the foot of the first screen, which is the top of the long picture. The real page never draws it at the top.
- One real fault inside the sheet: the list keeps its popover height (`maxHeight: 320`, its own scroller) inside the sheet's scrolling body, so a phone has two scrollers, one inside the other. Under 768 the list drops its own height and the sheet's body is the one scroller. Fixed in the component, with a test.
- At 768 and up the popover has no collision padding of its own. It gets `collisionPadding={16}`, as the site's other popovers do (`ToolPicker`, `MadeWithLine`, `SessionsPanel`). Fixed in the component, with a test.
- The dev page's 390 picture is taken at the window's height, with the sheet open over the page as on a phone.

### 2. The rebuild draft is a plain list

- A real rebuild draft opens in the legacy composer (`ComposeRoute` sends `?from=rebuild` and a build with a `parent_build_id` to `Compose`, which is `ComposeFrame`, `NodeTree` and `TreeNode`). `TreeNode` draws the CS-09 marks through `TreatmentPill`, the same `MarkPill` and `treatmentWords` the dev page used.
- The current composer's List (`BuildList`, whose steps are `ListTile` and whose tiles sent with a step are `SentWithTile`, `AttachmentTile` and `OutputTile`) takes no rebuild marks at all. So the composer's tiles cannot draw a rebuild draft. That is a real fault in the component.
- Fix: `BuildList` takes `rebuildMarks` (the `nodes` map `useRebuildDiff` already makes, id to `NodeTreatment`). It travels in `ListRefs`. `TileHeader`, which every card kind draws, and each inner tile draw the mark with `MarkPill` and `treatmentWords`, as `TreeNode` does.
- The dev page draws the grouped fixture's rebuild draft through the composer's own List (`ComposerList`, the dev page's mount of `BuildList` with the fixture), fed the draft tree and `rebuildMarks(source, draft).marks`. The plain list goes.
- Out of reach here: moving a real rebuild from the legacy composer to the current one is a routing change, not this prompt's. It is asked under Questions.

### 3. Pages wider than the window

- Measured on `?shot=everywhere&build=grouped`: `scrollWidth` 1458 at 1440, 1328 at 1180 and 1200 at 900. Hiding each place in turn shows the cause is Line up steps.
- `LineUpTable` (the real component, drawn by `PostPage`) puts its table in an `overflow-x: auto` scroller, but the scroller is not positioned. The cells' hidden words (`VISUALLY_HIDDEN`, `position: absolute`) take a containing block outside it, so they escape its clip and widen the page to the table's full width.
- Fix at the cause: the scroller is `position: relative`, so the hidden words scroll with the table. The page is then exactly the window's width at 1440, 1180, 900 and 390.
- Checked after the fix, at 1440, 1180, 900 and 390, on the dev kit shots that draw the real components: the build page (`page`), its List (`list`) and Map (`list&view=map`), comments with a quote (`comments`), an OpenBuilds post with an attachment (`post&view=openbuilds`), the Library (`library`), the pieces (`pieces`) and Home. None overflows.
- The shots script fails a picture whose `scrollWidth` is more than `innerWidth`, naming the widest element.

## Plan

- Part 0: this file -> verified by: measured as above.
- Part 1: the list drops its own height in the sheet; the popover gains `collisionPadding={16}` -> verified by: `sw03bAttachPhone.test.tsx` (under 768 the list is in the sheet with both indent levels; Escape closes it and focus returns; at 1280 it is a popover with collision padding) and the shots script at 390 (the page head is visible, the last row scrolls into view).
- Part 2: `BuildList` `rebuildMarks`, drawn on step and inner tiles; the dev page's rebuild draft through `ComposerList` -> verified by: `sw03bRebuildList.test.tsx` (a `step-card` for each step and an inner tile for each tile, Moved with "From Step 2.2", an unsure pair).
- Part 3: `LineUpTable`'s scroller positioned -> verified by: a test on the scroller, and the shots script's width check at every width.
- Part 4: `npm test`, `npx tsc -p tsconfig.app.json --noEmit`, `npm run lint` on changed files; pictures at 1440, 1180, 900 and 390 in Noon and Dusk into `design/audits/sw/sw-03b/`, each exactly the window's width.
