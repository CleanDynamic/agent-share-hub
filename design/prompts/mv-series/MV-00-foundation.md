# MV-00 · Foundation

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** First. Read the README and every file in `source/`. Look at every picture in `design/reference/map-visualiser/`. Pull main. Branch `mv-00-foundation`. Open one pull request titled `MV-00 map visualiser foundation`.

Nothing a reader sees changes in this prompt. It writes down what main has today, turns the four example builds into fixtures, and adds the dev page every later prompt checks against.

## Part 0: plan

The README's audit file and plan.

## Part 1: inventory

Write `design/audits/map-visualiser/inventory.md` with three tables:

1. **Where a map is drawn today.** Every component that draws a build as a map or graph (search for `ReaderMap`, `SessionMap`, `SessionMapColumn`, `MapCanvas`, `BuildMap`, `NoMap`), the page that mounts it, and what it reads from `making` (`mapViewOf`, `makerMapOf`, `setMapLayout` in `src/lib/build/making.ts`, the settings in `src/lib/build/mapLayout.ts`).
2. **What the source needs that main has.** For each import in `source/MomentMap.tsx.txt` and `source/MomentMapEditor.tsx.txt`: does it exist on main with that name and shape? (`StepTile`, `canvasScope`, `fillFor`, `inkFor`, `CANVAS_BACKGROUNDS`, `DEFAULT_FILL`, `EDITOR_SCROLL_HEIGHT`, `FLOATING_BAR`, `FLOATING_BAR_STYLE`, `FLOATING_NAME`, `FLOATING_RULE`, `REFUSAL`, `SELECTION_RING`, `TOOLBAR`, `TOOLBAR_GROUP`, `ZOOM`, `BACKGROUND_MENU`, `backgroundOf`, `swatchStyle`, `MAP_FILLS`, `MAP_BACKGROUNDS`, `useSharedSelection`, `groupKey`, `Glyph`, `ModelMark`, `MenuContent`, `menuItem`, `menuSurface`.) Mark each present, different (and how) or missing.
3. **What a step carries that the Map reads.** `step.uses` (kind `file` or `output`, `node_id`), `step.attachments`, outputs, numbering, session keys. Note where each comes from in `readerSteps.ts`.

## Part 2: fixtures

Move the four builds from `source/build.ts.txt` and `source/builds.ts.txt` into `e2e/fixtures/map-visualiser/` (keep their names and data; fix imports to main's helpers: `installFakeDb` in `e2e/a11y/fakeDb.ts`, `signIn` in `e2e/pagestate/network.ts`). Move the pictures they name and `source/storage.ts.txt`'s picture server beside them. Each build's `making` keeps its `map_moments`, `map_with`, `map_canvas` and `map_boxes`; drop `map_lines` (the README has no Thicker lines).

## Part 3: dev page

Add `src/pages/dev/MapVisualiserDemo.tsx` beside the other dev pages, mounted the way they are, that draws a chosen fixture through main's current build page Map (whatever main draws today), with `?build=` picking the build and `?shot=` reserved for later prompts. It is the page MV-02 to MV-07 screenshot.

## Part 4: check

`npm test`, `npm run lint`, `npx tsc --noEmit`. Screenshot the dev page for each fixture in both themes and attach them to the pull request.
