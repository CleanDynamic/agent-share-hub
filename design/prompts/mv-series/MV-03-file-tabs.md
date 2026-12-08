# MV-03 · File tabs on the Map and the List

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** After MV-02 has merged. Read the README (decision 4), `source/EdgeTabs.tsx.txt`, `source/edgeStack.ts.txt`, `source/stepsNote.ts.txt`, the `handoff` memo and `MapTile` in `source/MomentMap.tsx.txt`, and `source/BuildList.diff.txt` (`UsesTabs`, `tabOfUse`, and the Uses chips it removes from `UsesRow`). Look at pictures `03-tabs-and-same-time.jpg` and `04-list-tabs-hover.jpg`. Pull main. Branch `mv-03-file-tabs`. Open one pull request titled `MV-03 file tabs`.

A file a later step takes in is a small tab on the bottom edge of the step that made it, and the same tab, in the same colour, on the top edge of each step that takes it in. On the Map and on the List.

## Part 0: plan

The README's audit file and plan.

## Part 1: rules

- `src/lib/build/stepsNote.ts`: `stepsNote([5, 6, 7, 9])` is "Steps 5–7 and 9"; one step "Step 4"; two "Steps 4 and 7". Tests.
- `src/lib/build/edgeStack.ts`: `TAB_HEIGHT = 16`, `TAB_STEP = 13` (3px overlap), `TAB_OUTSIDE = 6`, `PER_ROW = 3`, `MAX_ROWS = 3`; `tabRows(tabs)` splits into rows of three, the row on the border first, and past nine ends the last row with "+n more" whose title lists the rest; `tabsReach(count)` is how far the tabs reach past the edge, so the tile above or below leaves room. Tests for 1, 3, 4, 9 and 12 tabs.

## Part 2: the colours

One constant, `FILE_COLOURS`, in `src/pages/site/compose/canvasRecipes.ts`: six pairs, the dusk ink first and the noon ink second, from the source's `OUT_ON_DARK` and `OUT_ON_LIGHT`. A file's colour is its index in moment order of first use, the same on the Map and the List; pick the ink from the surface's theme (`inkFor` on the Map, the page theme on the List). A test: each ink reaches 3:1 on its tile (`t.raised` or what the tile uses) in its theme, using `contrast` from `src/lib/theme/luminance.ts`.

## Part 3: the component

`src/pages/site/build/EdgeTabs.tsx`: `EdgeTabs({ tabs, edge: "top" | "bottom", inset, onSelect?, label })`, absolutely placed on the tile's wrapper so 6px of each tab sits outside the tile and 10px on it, centred.

- A tab: 16px high, radius 5, `t.bg` ground, a 1px inset ring and text in its file colour, 10px mono, the name cut at 132px with an ellipsis.
- Rows: up to three side by side with 4px between; further rows stack away from the edge, each overlapping the one before by 3px, the row on the border in front.
- Pointing at a tab or focusing it opens it: the full name and its step in `t.text2` ("Step 1" on top, "Used in Steps 5 and 6" underneath), above its neighbours. It closes on leave or blur. The `title` and `aria-label` carry the same words.
- With `onSelect`, a click selects the step it points to.

## Part 4: on the Map

In `MomentMap`, for each tile: top tabs for each file or output it takes in that another step made; bottom tabs for each output a later step takes in, with the steps that take it in. An output nobody takes in stays a "Made" chip under the tile; "Sent with" stays a chip. The tile's wrapper gets `marginTop`/`marginBottom` from `tabsReach`. The key under the bar shows two outlined tabs with "Same colour: made here, used there".

## Part 5: on the List

In `BuildList.tsx`, wrap `ListTile`'s card in `UsesTabs` (from the source): the same `EdgeTabs`, with `onSelect` to the step. A file use that is also an attachment of the step gets no tab (the prompt's attachment strip shows it). Remove the Uses chips from `UsesRow`; it keeps the suggestions and "Used by Result". Skip all of it under `useOnMap()`. Update the List's tests that looked for the chip text to look for the tab by its title, as `source/BuildList.test.diff.txt` does.

## Part 6: check

`npm test`, `npm run lint`, `npx tsc --noEmit`. On the dev page, screenshot a tile with one tab, three side by side, four (a stack of two rows) and one opened by hover, on the Map and the List, in both themes.
