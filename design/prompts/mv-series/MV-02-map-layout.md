# MV-02 · The Map, read-only

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** After MV-01 has merged. Read the README (decisions 1, 6), `source/MomentMap.tsx.txt` (the layout: `stages`, `lanes`, `cols`, `colTemplate`, the `grid` memo, `MapTile`, box heads) and pictures `01-map-desktop-iht.jpg` and `02-map-desktop-launch.jpg`. Pull main. Branch `mv-02-map-layout`. Open one pull request titled `MV-02 the Map`.

The Map as a reader sees it, on the dev page, without tabs or lines yet.

## Part 0: plan

The README's audit file and plan.

## Part 1: the component

`src/pages/site/build/MomentMap.tsx`, taking `{ view: BuildStepsView, phone: boolean, onRead: (id) => void }` (the editor's props come in MV-07). It places steps with `placeSteps` from MV-01.

- **Parts.** Each part (`making.workstreams`) is a heading, "Part 1 · Rules and data" in the source's type, indented 36px, above its boxes.
- **Stages and lanes.** Sessions that start on the same row sit side by side as lanes of one stage; a session marked `withAbove` in `sessions_meta` joins the stage above. A stage with one session is laid out in `minmax(0, 1.7fr) minmax(0, 1fr)`: the steps column, then the description and picture beside it (decision 6). Otherwise `repeat(lanes, minmax(0, 1fr))`.
- **Boxes.** A session is a box in its fill (`fillFor`, `MAP_FILLS`) on the background (`canvasScope`). Its head is one meta line, "Session 3 · Claude Code · Opus 5.5 · 25 Nov", with the harness's 32px icon (`Glyph` or `ModelMark`), then its title and description. A box with a picture shows it beside the title when stacked (max height S 64, M 88, L 120, max width 34%), or in the aside when alone.
- **Tiles.** Each step is `StepTile` with the map variant, its moment as the badge, compact until opened. Steps on one row across lanes sit level. Alignment (`map_boxes.align`) moves where tiles sit across the box, never their order.
- **Scrolling.** The Map scrolls inside its own frame (max height `min(76vh, 1000px)`), and never sideways.
- Every string in `MOMENT_MAP_COPY`.

## Part 2: dev page

`?shot=map&build=<slug>` draws the Map for that fixture. Screenshot all four, whole, in both themes.

## Part 3: tests

Render tests: each fixture places the right tiles in the right boxes and rows; a single-session stage draws the aside; a stacked box draws its picture beside the title; nothing scrolls sideways at 1280.

## Part 4: check

`npm test`, `npm run lint`, `npx tsc --noEmit`. Compare the four screenshots with pictures `01` and `02` and list each difference in the report.
