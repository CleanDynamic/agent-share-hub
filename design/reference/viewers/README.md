# The viewers and their one panel: reference for VW-00 to VW-08

Pressing something on OpenBuilds opens it full screen. Eight viewers share one frame and one panel:
- **Pictures:** the PV series.
- **Steps:** the ST series.
- **Suggestions, outputs, the live result, code, rebuilds, dataset samples:** this series.

**The frame** is the picture viewer's (`design/reference/picture-viewer/`):
- **Phone:** a full screen, swiped vertically, with the item's block at the foot.
- **Desktop:** the item on the stage, a 400 panel on the right, arrows, a counter, Close.

**The panel** is the same in all eight. It is set out below and shown in `pictures/panels-desktop.jpg` and `pictures/panels-phone.jpg`.

All of it was drawn on the live build page (`/b2/<slug>`, the BP example build) by prototype scripts laid over the page and built from the page's own parts. **The prototypes are the target to match, not code to copy.**

**The panel pictures replace the panels in the films.** The films were made before the panel was settled. Match the films for the stage and the movement, and the pictures for the panel and the bottom block.

| Path | What it is |
| --- | --- |
| `pictures/panels-desktop.jpg` | The desktop panel in all eight viewers, side by side |
| `pictures/panels-phone.jpg` | The phone bottom block in all eight |
| `pictures/comment-box.jpg` | The comment box empty, while typing, and once it passes the window, on desktop and phone |
| `pictures/panel-desk-0-picture.jpg` to `panel-desk-9-full.jpg`, `panel-phone-…` | Each of those at full size |
| `openbuilds-suggestion-viewer-phone.mp4`, `-desktop.mp4` | The suggestion viewer: Current and Suggested, Keep my later edit, Use this, Keep mine, the replies |
| `openbuilds-five-viewers.mp4` | Outputs, the live result, code, rebuilds and dataset samples, desktop then phone for each (2:41) |
| `source/panel-kit.js.txt` | The panel and the phone block: every measurement and the comment box |
| `source/suggestion-viewer.js.txt`, `source/five-viewers.js.txt` | The prototype viewers |
| `source/*.spec.ts.txt` | The walks and the panel stills. Paths point at the files here and at `design/audits/vw/` |
| `source/fixture-suggestions.ts.txt` | What the suggestion film adds to the BP fixture |
| `source/assets/` | The made-up outputs the films used (see "Made up for the films") |

## The panel (desktop)

The panel is the card surface with a 1 px left rule. It runs the full height of the window and its content scrolls inside. There are four zones, 24 apart, in this order in every viewer, with 24 at each side.

1. **What it is**
   - **Context line:** the number badge where there is one, then the place, in the label mono at 13, one line with an ellipsis. Examples: "Step 6 of 22 · Session 3 · Claude Code", "Suggestion on Step 6", "Deployed by Step 15".
   - **Title:** 8 below, 19 on 26 at 650. **The only title in the panel.**
   - **Meta line:** 8 below, label mono at 13. Examples: "25 Nov · 70 words", "HTML artifact · 96 KB · runs here".
2. **Its story** (only when there is one)
   - **Text:** the item's own words at 15 on 22 (a caption, a note, a description).
   - **Rows of label and value:**
     - labels in a 96 column, mono 13, line 24;
     - values beside them, 12 to the side and 8 between rows;
     - a piece is its number badge and its name.
     - Examples: Sent with it, Made, Made by, Changed by, Used in, Source, Terms, Use.
   - **A list,** where the item is a list of changes (rebuilds): badge and line, the current one on the control fill.
   - 16 between these parts.
3. **What you can do**
   - Four actions in four equal columns, full width, with a 1 px rule above and below, 4 inside each.
   - **Icons only:** 21, 48 targets, in the label colour, with the count beside where there is one.
   - Each has its name as its accessible name and as its tooltip.
4. **The conversation**
   - **The count heading,** 15 on 20 at 650, as a fact: "6 comments", "1 suggestion", "2 replies", "No comments".
   - **The comment box,** 12 below the heading, **above the comments**.
   - **The comments,** 12 below the box, as `Comments` (or `StepConversation`) draws them, on the panel itself with no card behind them.

## The phone block

The block sits at the foot of the item, 20 from each side, 12 between lines:
1. **Context line**, as on desktop.
2. **Title:** 17 on 23 at 650, at most two lines.
3. **Meta line.**
4. **Text,** when there is a caption or note: 15 on 21, at most two lines.
5. **Pills:**
   - four in equal columns, 38 high, 8 apart, on the control fill;
   - icons only at 18, the count beside;
   - no names on screen, only as the accessible names.

**The comment box** is pinned to the foot, 8 above it and 12 below. The comments themselves open in a sheet, where the box sits above them.

**Suggestions are the one exception.** In place of the pills, the phone keeps the decision:
- the replies pill and Keep my later edit;
- then Use this and Keep mine.

## The comment box

One component everywhere, in the panel, the phone foot and the sheet.

- **At rest:** one line.
  - The field's own fill and border, a 22 radius, padding 6 and 16.
  - The words at 15 on 22.
  - **Post sits inside the box** at its bottom right: 32 high, on the control fill, in the label colour while empty, and in the primary fill once something is typed.
- **Growing:** the box grows a line at a time as the words wrap or new lines are added.
  - **Desktop:** it grows downwards, and the panel moves up with it so the line being typed stays in view.
  - **Phone:** it grows upwards over the item.
- **The limit:** it stops growing where it would pass the window, which is the window less 24 at each end on desktop, and stops under Close on the phone. From there it scrolls inside, keeping the line being typed in view.
- **After posting:** back to one line.
- **The placeholder** names where the comment goes: "Comment on Step 6", "Reply to @tom", "Comment on the rebuild", "Add a comment" (the build).

## Each viewer's content

### Suggestions (`openbuilds-suggestion-viewer-*.mp4`)

**Items:** the build's suggestions in time order, opened on the one pressed.

**Stage:** the step in two versions, **Current** and **Suggested**.
- Each version is marked against the step as it was when suggested (`markChanges`):
  - Suggested shows the suggester's change;
  - Current shows the builder's later edit, if any.
- **Desktop:** the two side by side, each under its name.
- **Phone:** tabs and a sideways swipe, opening on Suggested.

**Use this bar,** for the builder only:
- **Desktop:** under the versions. **Phone:** in place of the pills.
- When the step changed since, the line "Step 6 changed after @tom suggested this." comes first.
- **Keep my later edit:** a tick, on by default. It is shown only when the two edits merge (`mergeWords`). On, it means `both`; off, it means `only`.
- **Keep mine:** only when the step changed.
- **Use this:** the primary.
- These are the choices `choicesOf` already gives.

**Panel:**
- **Context:** "Suggestion on Step 6".
- **Title:** the suggester's name.
- **Meta:** "11 days ago · Step 6 changed since".
- **Text:** their note.
- **Actions:** Open Step 6, Copy, Copy link, Report.
- **Conversation:** the replies.

### Outputs (`openbuilds-five-viewers.mp4`, first section)

**Items:** every output of the build in step order, opened on the one pressed.

| Kind | Stage |
| --- | --- |
| Text (markdown, plain) | Reads full width: a reading column at most 820, scrolling inside |
| HTML artifact | Runs live in a frame, at a desktop width, scaled to fit |
| Picture | As the picture viewer |
| PDF and documents | Pages fitted to the height, paging down, with "Page 1 of 2" on `PICTURE_SHADE` |
| Audio | A play button in the primary fill, the title, the time, and the waveform; the played part in the primary fill |
| Video | Plays in place, with its controls over its foot |

**Panel:**
- **Context:** "Step 15 · made by Step 14".
- **Title:** the file name.
- **Meta:** "kind · size".
- **Actions:** Download, Save, Share, Copy link.
- **Conversation:** the step's comments.

### The live result (second section)

**Opens from:** the build's Result.

**Stage:** the app itself, live, with a Desktop and Phone toggle above it.
- **Desktop:** the app at 1280 wide, scaled to the stage.
- **Phone:** the app at 390 wide in a rounded frame.
- The change between the two eases.

**Panel:**
- **Context:** "Deployed by Step 15".
- **Title:** the build's title.
- **Meta:** "Live · <file or host>".
- **Text:** the result's summary.
- **Actions:** Open (in a new tab), Copy link, Rebuild, Save.
- **Conversation:** the build's comments.

### Code (third section)

**Items:** the build's code outputs, as file tabs across the top of the stage card. Moving between files moves between items.

**Head line:** "Changed by Step 10 against the version Step 6 made · +2 −2", with Copy on its right.
- The file shows in full, with the added lines on the insert mark's fill and the removed ones on the delete mark's fill, with + and − beside the line numbers.
- **A file with no earlier version** shows "25 lines" and the plain file.

**Panel:**
- **Context:** "Step 7 · Session 3 · Claude Code".
- **Title:** the path.
- **Meta:** "TypeScript · 25 lines · +2 −2".
- **Rows:** Made by, Changed by, Used in.
- **Actions:** Copy, Download, Save, Share.

### Rebuilds (fourth section)

**Opens from:** "Rebuilt from" or a rebuild count.

**Items:** the changed steps only, first to last.

**Stage:** the original and the rebuild side by side under "Original · @amara" and "Rebuild · @priya", marked against each other.
- **Phone:** tabs, opening on Rebuild.

**Panel:**
- **Context:** "Rebuilt from @amara's build".
- **Title:** the rebuild's title.
- **Meta:** "Priya Shah · 9 Dec · 3 of 22 steps changed".
- **Text:** the rebuild's note.
- **List:** the changes, the current one marked.
- **Actions:** Open, Compare (the Compare page), Save, Share.

### Dataset samples (fifth section)

**Opens from:** a dataset, or a reference to one.

**Stage:** the sample as a table.
- Headers in the label mono.
- Row numbers in the first column.
- **Nothing wraps.** It scrolls sideways and down.
- Numbers right-aligned, with thousands separated.

**Panel:**
- **Context:** "Sent with Step 4".
- **Title:** the dataset's name.
- **Meta:** "CSV · 240 rows · 12 columns".
- **Text:** its description.
- **Rows:** Source, Terms (its licence), Use.
- **Actions:** Download (the sample), Copy, Save, Share.

## Made up for the films

The BP example build has no suggestion thread, video, audio or PDF, no second version of a file, and no rebuild. The films add these, and **none of it is real or belongs in the product's fixtures** unless a prompt says so:
- Amara's edit to Step 6 ("five estates" to "ten");
- two replies on Tom's suggestion;
- Priya's suggestion on Step 14;
- a working calculator page (`assets/iht-desk-calculator.html`) and an 8 second recording of it (made by `record-walkthrough.mjs.txt` into `design/audits/vw/walk/`);
- a two-page client letter (`assets/letter/`);
- a sign-off call's waveform;
- the waterfall picture;
- an earlier `iht.ts` without the Step 10 fixes;
- Priya's Edinburgh rebuild;
- 16 more synthetic dataset rows.

The figures match the build's own (£2,575,800 from 6 April 2027 and £2,041,200 before it).

**The films still say AIM shares.** So do the code and dataset stills (`aimBpr`, `aim_bpr_gbp`) and the page pictures in the other references. The fixture's £600,000 is now unlisted company shares: they take 100% business relief up to £2.5 million, where AIM shares have taken 50% since 6 April 2026. No figure changed. One of the made-up rows, C-0907, holds both these shares and farmland, and the two share the one £2.5 million, as the calculator works it out.
