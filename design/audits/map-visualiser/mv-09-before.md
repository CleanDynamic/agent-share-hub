# MV-09 before

Checked against this branch after MV-08 (`7cebc53`). MV-07 to MV-09 run as one pull request from the session's branch, so
there are no MV-07 and MV-08 reports to read yet; their entries are the ones this branch found.

## Dead code seen, MV-00 to MV-08

| From | Entry | Now |
| --- | --- | --- |
| MV-00 to MV-06 (#601 to #608) | None reported. | Nothing to do. |
| MV-07 | `MapEditorHost` (the MS editor's mount in the composer's Map column): nothing imports it once the column hosts the Map by moments. | Removed in MV-07 Part 6. |
| MV-07 | `MAP_LOADING_ROWS` in `loadingBlocks.ts`: only `MapEditorHost`'s loading state used it. | Removed in MV-07 Part 6. |
| MV-07 | `setMapLayout` in `making.ts`: the MS editor's writer; only its own test imports it now. | Listed: a test still imports it, and the MS series owns it. |
| MV-06 | `ReaderMap` and its helpers: still imported by `BuildSteps`' fallback (a build with no steps view) and the dev pages. | Listed, not removed: something imports it. |
| MV-07 | The MS `MapEditor`: still drawn by the dev pages (`/dev/...`). | Listed, not removed. |
| Table 1 | The old Uses chip styles, the "Thicker lines" copy, `map_lines` readers. | None found (`grep` for `map_lines`, `Thicker lines`, `usesChip`). |

## Assumptions

| Premise | Found |
| --- | --- |
| MV-03's file colour test | `canvasRecipes.test.ts` checks every file colour on its tile in both themes; it passes. |
| How a token resolves to a colour in a test | `resolveToken(theme, token)` (`src/lib/theme/resolve.ts`), composited with `over` when translucent; `contrast` from `luminance.ts`. |
| The same-time line's ink | `inkFor(background).line`, `t.text2` in the ink's theme. |
| Tabs open on focus | `EdgeTabs`' `Tab` sets `data-open` on focus and on hover. |
| Pinch zoom | `index.html`'s viewport is `width=device-width, initial-scale=1.0, viewport-fit=cover`: no `user-scalable=no`, no `maximum-scale`. |

## Plan

- Part 1: dead code -> the table above; removals were made in MV-07 Part 6 -> verified by: `tsc`, `npm run build`.
- Part 2: audits as tests -> verified by: `src/pages/site/build/mv09.audits.test.tsx` (contrast of the same-time line on each preset and of
  a tab's note; no em dash or out-of-bounds word in `MOMENT_MAP_COPY`, `MOMENT_EDITOR_COPY`, `MAP_EDIT_COPY`, nor in the Map's chrome
  and names for the four builds; tabs open on focus; a box reached by Tab and Enter, More opened and closed by keyboard, focus back on
  the box; pinch zoom never turned off). The phone's scaled layout is MV-05's and MV-06's tests and pictures.
- Part 3: `e2e/map-visualiser/mv-09.spec.ts` -> the four builds' Maps at 1440 and 390, tabs, the composer's edits kept and undone, a
  posted draft's Map.
- Part 4: `npm test`, `npm run lint`, `npx tsc --noEmit`, `npm run build`, the map-visualiser Playwright specs.
