# MV-00 inventory: what main has today

Checked against `main` at `e7de8ac` (BP-08 merged). Every row was found with `grep` on that commit.

## 1. Where a map is drawn today

| Component | File | Mounted by | What it reads from `making` |
| --- | --- | --- | --- |
| `ReaderMap` (default export) | `src/pages/site/build/ReaderMap.tsx` | `BuildSteps.tsx`, lazily, when the reader picks Map in the List and Map switch (`lens === "map" && view.mapAvailable`); `/dev/map-sandbox?mode=page` | `view.making`: `mapLayoutOf` (`map_layout`), else `startFromBuild`; `sessionMapFor` (`workstreams`, `part_labels`, `sessions_meta`). Whether it is offered at all: `readerSeesMap` (`map`) in `readerViewOf`, with two or more shown sessions. |
| `SessionMapColumn` | `src/pages/site/compose/SessionMap.tsx` | `ReaderMap` (the column head over the canvas at 768 and up); `SandboxPage` (the composer's Map column); `DevMap` | The `SessionMapModel` from `sessionMapFor` (`workstreams`, `part_labels`, `sessions_meta`, the session groups from `session_order`). |
| `NoMap` | `src/pages/site/compose/SessionMap.tsx` | `SandboxPage`, when `makerMapOf` gives null (a draft with no `map` key); `DevMap` | Nothing itself; `SandboxPage` writes `map: { on: true, direction: "horizontal", onBuildPage: false }` through `changeMap` on Create. |
| `MapCanvas` | `src/pages/site/compose/MapCanvas.tsx` | `ReaderMap` (reader mode); `MapEditor` (maker mode); `MapMinimap`, `MapFile`, `MapStack`, `MapLineTools`, `MapInside` (pieces of it); `DevMapSandbox` | A `MapLayout` (`map_layout`, or `startFromBuild`), and `making` for the session heads and the box fills. |
| `MapStack` | `src/pages/site/compose/MapStack.tsx` | `ReaderMap` below 768; `MapEditor` below 768 (with `MapStackNote`) | The same layout as `MapCanvas`, read in reading order. |
| `MapEditor` / `MapEditorHost` | `src/pages/site/compose/MapEditor.tsx`, `MapEditorHost.tsx` | `SandboxPage` (the composer's Map tab); `DevMapEditor`, `DevMap`, `DevMapSandbox` | `map_layout` through `useMapEditor`; writes it with `setMapLayout` (`src/lib/build/making.ts`) through the build's write queue. |
| `SessionMapPanel` | `src/pages/site/compose/SessionMapPanel.tsx` | `SandboxPage`, beside the Architecture view | The `SessionMapModel`. |
| `MapViews` / `ArchitectureMap` | `src/pages/site/compose/ArchitectureMap.tsx` | `SandboxPage` (lazy); `DeploymentDemo` | `mapViewOf` (`map.view`): Sessions or Architecture. |
| `BuildsMapsView` (the small maps of many builds; `BuildMap` is its data shape) | `src/pages/site/builds/BuildsMapsView.tsx`, `BuildsMapsPane.tsx`, `src/lib/build/buildsMaps.ts` | `BuildsPage` (the Builds page's Maps view); `ProfileFeed`, `ProfilePhone`; `VisionBuildsMaps` | Each build's `making` through `sessionMapFor` (`session_order`, `sessions_meta`, `workstreams`). |

The helpers in `src/lib/build/making.ts`:

| Function | What it does | Read by |
| --- | --- | --- |
| `mapViewOf(making, hasDeployment, sessions)` | The view the Map opens on: `map.view`, else Architecture for one session with deployment tiles, else Sessions | `ArchitectureMap`, `SandboxPage` |
| `makerMapOf(making, published)` | The `map` settings as the maker sees them; a published build with no `map` key has it on and on the build page | `SandboxPage` |
| `setMapLayout(buildId, layout)` | Writes `making.map_layout` (or takes it away), nothing else | `SandboxPage`'s `save` for `MapEditorHost` |
| `readerSeesMap(making)` (beside them) | Readers see the Map when `map.on && map.onBuildPage`, or when there is no `map` key | `readerViewOf` (`mapAvailable`) |

`src/lib/build/mapLayout.ts` holds the stored shape `making.map_layout` (`MapLayout`: splits, regions and boxes, by proportion), `mapLayoutOf` (reads it defensively), `MapFill` (`none`, `grey`, `green`, `amber`, `blue`, `violet`), `MAP_FILLS`, `MAP_BACKGROUNDS` (`grey`, `dusk`, `slate`, `paper`), `MAP_TILE_PARTS` and `MAP_LIMITS`. None of the keys the MV series adds (`map_moments`, `map_with`, `map_canvas`, `map_boxes`) is read or written anywhere on main.

## 2. What the source needs that main has

Imports of `source/MomentMap.tsx.txt` and `source/MomentMapEditor.tsx.txt`.

| Name | Source imports it from | On main | Notes |
| --- | --- | --- | --- |
| `StepTile` | `../compose/StepTile` | present | Same props the source passes: `tile`, `steps`, `show`, `badge`, `onSelect` (also `names`, `variant`, `menu`, `level`, `selected`, `outputs`). |
| `canvasScope` | `../compose/canvasRecipes` | present | `canvasScope(background)`. |
| `fillFor` | `canvasRecipes` | present | `fillFor(fill, background)`, opaque. |
| `inkFor` | `canvasRecipes` | present | Returns `CanvasInk` `{ theme, text, line, frame, dots }`; the source reads `.text`. |
| `CANVAS_BACKGROUNDS` | `canvasRecipes` | present | `{ grey, dusk, slate, paper }`. |
| `DEFAULT_FILL` | `canvasRecipes` | present | `"grey"`. |
| `EDITOR_SCROLL_HEIGHT` | `canvasRecipes` | present | |
| `FLOATING_BAR` | `canvasRecipes` | present | `{ height: 36, clear: 8, padding, gap }`; the source reads `height` and `clear`. |
| `FLOATING_BAR_STYLE`, `FLOATING_NAME`, `FLOATING_RULE` | `canvasRecipes` | present | |
| `REFUSAL` | `canvasRecipes` | present | |
| `SELECTION_RING` | `canvasRecipes` | present | |
| `TOOLBAR`, `TOOLBAR_GROUP` | `canvasRecipes` | present | |
| `ZOOM` | `canvasRecipes` | present | `{ min: 0.5, max: 1.5, step: 0.1 }`. |
| `BACKGROUND_MENU` | `canvasRecipes` | present | |
| `backgroundOf`, `swatchStyle`, `canvasReadable`, `CanvasBackground` | `canvasRecipes` | present | `swatchStyle(paint, chosen)` as the source calls it. |
| `MAP_FILLS`, `MapFill` | `@/lib/build/mapLayout` | present | |
| `MAP_BACKGROUNDS` | `@/lib/build/mapLayout` | present | |
| `useSharedSelection` | `./readerSelection` | different | Present with `selectedId`, `select`, `request`, `requestOpen`, `pick`, `setPick` (BP-06), and the Map flag as `mapShown` / `setMapShown` (BP-07). The source's `readerSelection.diff.txt` names that flag `mapOpen` / `setMapOpen`: use main's names. The source's `MomentMap` reads only `select` and `selectedId`. |
| `groupKey` | `@/lib/build/graph` | present | `groupKey(group)`. |
| `Glyph` | `@/components/brand/Glyph` | present | The source draws `chevd` and `play`, both in `glyphs.ts`. |
| `ModelMark` | `@/components/brand/ModelMark` | present | `size={20}` is a `ModelMarkSize`. |
| `prefersReducedMotion` | `@/lib/theme/motion` | present | |
| `t` | `@/lib/theme/tokens` | present | |
| `DM_MONO`, `textStep` | `@/lib/theme/type` | present | |
| `normaliseHex` | `@/lib/theme/partColour` | present | |
| `MenuContent` | `@/pages/site/compose/ComposeMenu` | present | |
| `menuItem`, `menuSurface`, `text`, `tnum` | `@/pages/site/compose/refinedStyles` | present | `menuItem(enabled, phone)`, `menuSurface(width?)`. |
| `iconButtonSide`, `RecipeButton` | `@/pages/site/compose/modalRecipes` | present | |
| `Button` | `@/components/brand/Button` | present | `size={28}`, `fontSize={12}` are allowed values. |
| `IconButton` | `@/components/brand/IconButton` | present | `glyph="more"`, `size={28}` allowed. |
| `Segmented` | `@/components/brand/Segmented` | present | `size={28}`, `compact` allowed. |
| `@radix-ui/react-dropdown-menu`, `@radix-ui/react-popover` | packages | present | In `package.json`. |
| `MoreHorizontal` | `lucide-react` | present | |
| `stepsNote` | `@/lib/build/stepsNote` | missing | New in the series (`source/stepsNote.ts.txt`). |
| `tabsReach`, `tabRows`, `MAX_ROWS`, `TAB_HEIGHT`, `TAB_OUTSIDE`, `TAB_STEP`, `EdgeTab` | `@/lib/build/edgeStack` | missing | New in the series (`source/edgeStack.ts.txt`). |
| `EdgeTabs` | `./EdgeTabs` | missing | New in the series (`source/EdgeTabs.tsx.txt`). |
| `BoxBar`, `MomentToolbar`, `StepBar` | `./MomentMapEditor` | missing | New in the series (`source/MomentMapEditor.tsx.txt`). |
| `BuildStepsView` | `./buildModel` | present | |
| `stepsViewOf` (`source/stepsViewOf.ts.txt`) | `./stepsViewOf` | different | Not in `src/pages/site/build/`. Main has `readerViewOf` in `readerView.ts` (the build page's own, which also fills `built`, `setup`, `setupItems` and `mapAvailable`), and a dev copy `stepsViewOf` in `src/pages/dev/ConnectedGrouped.tsx`. MV-07 should build on `readerViewOf`. |

## 3. What a step carries that the Map reads

| Fact | Where it is on a step | Where it comes from |
| --- | --- | --- |
| What it takes in | `step.uses: Use[]`, each `{ kind: "output" \| "file" \| "tool", node_id }` (`graph.ts`) | `payload.uses`, read by `buildSteps` in `graph.ts`. In `readerSteps.ts`, `readerStep` reads them into `attach` (a file to attach), `uses` (the words), `pasteIns` and `madeIn` (the numbers of the steps whose output it takes), skipping a file that is already an attachment. `usersOf` / `usedBy` give, for a node, the steps that use it. The source's tabs read `kind: "output"` uses only. |
| Attachments | `step.attachments?: Attachment[]` (`graph.ts`, from `./attachments`), and `attachmentsAt` | `payload.attachments`; `readerStep` leaves a used file out of `attach` when it is already an attachment. |
| Outputs (what it made) | `ReaderStep.makes: ReaderFile[]`; each file's `madeBy` / `madeIn { stepId, number }` | `payload.made_by` on the file node. `readerMap` gives the Map every file as `{ id, name, madeBy }` (`ReaderMapData.files`). |
| Tiles sent with it | `step.sentWith?: Step[]` (`graph.ts`); `ReaderStep.sentWith` | Child nodes (`parent_id`) since SW-02: in the IHT build the two datasets are sent with Step 6 and the repository with Step 9. They are not top-level steps, so `map_moments` keys for them (the IHT fixture's node 4, and `map_with` node 5) name a tile inside a step. MV-01 decides how that reads. |
| Number | `step.number`: `"3"`, or `"3.1"` inside an agent or a team | `buildSteps` numbers the top-level steps in order; `readerSteps` keeps it. |
| Session | `step.session` (`payload.session`, else the import), `step.sessionId` (the import) | The session groups (`SessionGroup`: `key`, `sessionId`, `number`, `tool`, `model`, `title`, `stepNumbers`) come from `sessionGroups(topSteps, making.sessions, making.session_tools, sessionsMetaOf(making), sessionOrderOf(making), storedWorkstreamsOf(making))` in `contextFor` (`readerSteps.ts`). A group's key is `groupKey(group)`: `key ?? sessionId ?? "typed-<n>"`. |
| Session settings | `making.sessions_meta[key]`: `tool`, `model`, `date`, `title`, `workstream`, `withAbove` (`SessionMeta` in `making.ts`) | `sessionsMetaOf(making)`, read defensively. |
| Parts | `making.workstreams`, `making.part_labels` | `storedWorkstreamsOf`, `workstreamsOf`, `partLabelsOf`. |
