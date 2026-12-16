# ST-04: every way in

Branch `st-04-ways-in`. Pull request title: **ST-04 pressing a step opens the step viewer**.

## Part 0

Plan file. Take the "How a step opens today" list from `design/audits/st/st-00-before.md`, check it against main, and give each place its new behaviour.

## Part 1: the build page

For a reader, pressing a step card on `/b2/<slug>` opens the viewer on that step: a tap on the phone, a click on desktop. Enter on a focused card does the same.

The card's own controls keep their own job and do not open the viewer:
- its piece menu;
- Copy;
- Show all;
- the chips;
- its links.

If the card's click selects it today (to light its connections), keep the selection on focus and hover, and say how in the report.

## Part 2: the Map

A tile's double-click (desktop), or its tap after it is selected (phone), opens the viewer for a reader where it opened the step window. Selection and Expand all stay as they are. When the viewer closes, the Map is where it was.

## Part 3: steps carried elsewhere

A step carried in a post, a comment's quote or suggestion, or an OpenBuilds attachment opens the viewer on that step of its build. A draft's snapshot is the exception: it opens the step window on the snapshot, as today, because readers cannot open a draft.

## Part 4: maker mode untouched

The composer and the sandbox open `FullPromptWindow` and `PartWindow` as they do now. Add a test that proves it.

## Checks

- **Unit tests:** each way in opens the viewer on the right step; maker mode opens the window; focus returns to what was pressed.
- **Playwright:** the walk at 390 and 1440, opened from the build page and from the Map.
