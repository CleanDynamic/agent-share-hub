# MV-02 before

Checked against `main` at `1418833` (MV-01 merged, #602).

## Assumptions

| Premise | Found |
| --- | --- |
| MV-01 has merged | True: #602 (`1418833`). |
| `placeSteps` is in MV-01's module | True: `src/lib/build/mapMoments.ts`, taking the steps, `making` and a `madeBy` map (output id to step id) from `madeByOfNodes(nodes)`. |
| `MOMENT_MAP_COPY` exists | True, in `mapMoments.ts`, holding `notEarlier` only. MV-02 adds the Map's own strings to it there, so there is one object. |
| The component can read outputs from `BuildStepsView` | Partly. `view.map.files` lists `file` nodes only, and `ReaderStep.makes` the same; a `code` output (IHT's `src/engine/iht.ts`, every CLI source file) appears in neither, yet `view.steps` holds it as a top-level step. The nearest correct thing: `readerViewOf` adds `madeBy` (from `madeByOfNodes` over the tree it already has) to the view, an optional field on `BuildStepsView`. |
| `StepTile` has a map variant | True: `variant="map"` is its default; it takes `show`, `badge`, `onSelect`. |
| `fillFor`, `MAP_FILLS`, `canvasScope`, `inkFor`, `DEFAULT_FILL` | True: `canvasRecipes.ts` and `mapLayout.ts`. CS-16's `themeScope(useResolvedTheme())` keeps a tile in the page's theme on any paint; the Map uses it as `MapCanvas` does. |
| `Glyph` or `ModelMark` for the harness | True. `ModelMark` takes `tool`, `model`, `size` (20 in a 32px square, as the source draws). |
| Harness names | The source keeps its own name table; main has `toolName` in `src/lib/tools/registry.ts`, and the session groups already carry the display name (`group.tool`, "Claude Code"). The Map reads the group's. |
| Box pictures | Stored as a storage path (`compare.jpg`) in the private `build-media` bucket; the source built a public URL, which the private bucket refuses. The Map signs it with `signedMediaUrl` (blob, data and http URLs pass through). Five of the three new builds' pictures are not in the repo (MV-00 `MISSING_PICTURES`): those boxes draw no picture. |
| `map_boxes` shape | MV-01 reads it as `{ description, picture, layout: "picture" \| "plain", align, fill, pictureSize }`. A picture shows when `layout` is `picture` (the source's `picture` and `picture-left`); `plain` (the source's `stack`, `centre`) hides it, as the source's `sideOf` did. |
| Dev page `?shot=map` | `?shot=` is read and carried as `data-shot` (MV-00) and changes nothing yet. MV-02 makes `shot=map` draw `MomentMap`. |
| Branch `mv-02-map-layout` | This session must work on `claude/tender-johnson-o7kgz2`; the work goes there. |

## Plan

- Part 1: `src/pages/site/build/MomentMap.tsx` (parts, stages and lanes, boxes, tiles, pictures, its own scrolling frame), measures in `momentMapRecipes.ts`, strings in `MOMENT_MAP_COPY`; `madeBy` on the view -> verified by: `MomentMap.test.tsx`.
- Part 2: `/dev/map-visualiser?shot=map&build=<slug>` draws `MomentMap`; `e2e/map-visualiser/mv-02.spec.ts` films all four in Noon and Dusk into `design/audits/map-visualiser/mv-02/` -> verified by: `MapVisualiserDemo.test.tsx` and the screenshots.
- Part 3: render tests: each fixture's tiles in the right boxes and rows; the single-session aside; a stacked box's picture beside its title; nothing scrolls sideways at 1280 (Playwright) -> verified by: `npm test`, the spec.
- Part 4: `npm test`, `npm run lint`, `npx tsc --noEmit -p tsconfig.app.json`; compare the screenshots with `01` and `02`.
