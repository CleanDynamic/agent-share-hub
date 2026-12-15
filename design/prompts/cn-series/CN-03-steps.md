# CN-03: what a step knows

Look at `page/build-step-*`, `page/variants-proposed.jpg`, `page/window-*`, `page/menu-*`, `page/watch-proposed.jpg`. Pull request title: **CN-03 steps show where they travel**. Branch `cn-03-steps`.

## Part 0

Plan file `design/audits/cn/cn-03-before.md`. Record:

- the step tile's rows: the count row ("1 suggestion used"), the Response line, and the tags;
- `FullPromptWindow`'s sections;
- the step menu (CS-05);
- `matchNodes`.

## Additions

**H8, H15, H26. The count row (F0 choice 2).**
- What it shows: one row, `<n> new comments · <n> posts · <n> rebuilds`, merged with today's counts ("1 suggestion used"). Each part is a link:
  - new comments opens the thread at the first unseen one (CN-00 read points);
  - posts opens the post;
  - rebuilds opens the rebuilds under the step (below).
- Host: the tile's existing count row: same element, same mono meta style, same place.
- Any part at 0 is left out. If every part is 0, no row (F5).
- On the Map, the row shows only new comments and posts.

**H26 opened. The step in each rebuild (F0 choice 4).**
- What it shows: under the step, CS-08's three-way component, read only. One column per rebuild that changed this step (from `matchNodes`), headed `@<builder> · <date>`, in date order, three at a time, then "<n> more".
- Each column's step has its own piece menu (Add to a draft, Rebuild from here).
- No heading: the count row is its heading (F6).
- Choosing rebuilds again closes it.

**H26 in the window.**
- What it shows: a "<n> rebuilds" section after Response, one line per rebuild: `@<builder> · <its change in a few words>`. A line opens that rebuild at that step.
- Host: a cloned Response section.

**H11, H29. Menu items (F0 choice 3).**
- What they are: "Discuss in a space", after Suggest an edit, and "Watch", before Rebuild from here.
- Discuss in a space opens `NewPostWindow` with the piece attached; a question is required.
- Watch opens the levels: Everything, Suggestions only, Only when mentioned, Mute. The chosen level is ticked.
- Update CONNECTIVITY's menu list.

**H16. Harness and model as links (F0 choice 1).**
- What changes: on a session header and in the window's facts, the harness and model names link to Builds filtered by them.
- Host: the existing words; only the underline is added.

## Fit

Film Step 4 in:

- List, with Expand all off and on;
- the rebuilds opened;
- Map;
- the window;
- the menu and the watch levels.

Also film a step with no counts, which must match the baseline. Check:

- the count row keeps today's height and baseline;
- the opened rebuilds sit inside the tile's padding.

Report the F table.
