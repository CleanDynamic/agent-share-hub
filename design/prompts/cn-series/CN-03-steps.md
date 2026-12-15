# CN-03: what a step knows

Look at `page/build-step-proposed.jpg`, `page/window-proposed.jpg` and `page/menu-proposed.jpg`. Pull request title: **CN-03 steps show where they travel**. Branch `cn-03-steps`.

## Part 0

Plan file `design/audits/cn/cn-03-before.md`. Record:

- the step tile's rows in the List (`BuildSteps.tsx`), the Map (`ReaderMap.tsx`) and the composer (`BuildList.tsx`);
- the step window's sections (`FullPromptWindow.tsx`, `readerSections.tsx`);
- where LC-03's chips render.

## Additions

**H8, H15, H19 and H26. The step's link row.**
- What it is: one row of chips and links, read from `useRelations` and read points: `2 new comments` (accent), `2 posts` and `1 suggestion` (as LC chips), `Mentioned in 3 comments · 1 post`, and `In 3 rebuilds`. Each opens its target: the thread, the post, the mention or the variants.
- Host: the tile's foot, after the Response line and before the existing counts ("1 suggestion used"), which merge into this row. Nothing is said twice (F6).
- Sits: the tile's own row gap.
- Size: chips at the `EdgeTabs` tag size; links at meta size, text-2 colour.
- Nothing is drawn when every count is 0 (F5).
- On the Map, the row shows only "new" and the posts chip.

**H26. In <n> rebuilds, in the step window.**
- What it is: a section listing the step in each rebuild, from `matchNodes`: `@<builder> · <date> · <its Δ line>`, in date order, ending with "Date order. No ranking.". A row opens that rebuild at that step.
- Host: `FullPromptWindow`, after Response, as a section in the window's own recipe.
- Sits: same heading size and gaps as Response, Model settings and Facts.
- No section when the step has no variants.

**H19 in the window.**
- What it is: the "Mentioned in" link.
- Host: under the place line, at meta size.

**Open in the harness.**
- What it is: a default button, "Open in <harness>", shown only where the harness has a deep link.
- Host: the window's footer, before "Suggest an edit".
- Footer rule: one primary button at most, as today.

**H11. Discuss in a space.**
- What it is: a piece-menu item, after "Suggest an edit". It opens `NewPostWindow` with the piece attached and a question required. CONNECTIVITY's menu list gains the item.

**H16. Facts link to Builds.**
- What it is: on a session header and in the window's facts, the harness name and the model name become links to Builds filtered by them (CN-08 makes the landing).
- Host: the existing words. Only the underline is added; nothing else changes. The text style stays the host's.

## Fit

Film:

- the connected fixture's Step 4: List with Expand all on and off, Map, and the window;
- a step with no links (it must match the baseline).

Check:

- the tile's height grows by exactly one row;
- chip baselines line up with the Response line;
- the window's sections keep equal gaps.

Report the F table.
