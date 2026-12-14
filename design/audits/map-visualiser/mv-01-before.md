# MV-01 before

Checked against `main` at `3772473` (MV-00 merged, #601).

## Assumptions

| Premise | Found |
| --- | --- |
| MV-00 has merged | True: #601 (`3772473`). |
| None of `map_moments`, `map_with`, `map_canvas`, `map_boxes` is read or written on main | True (`grep` in `src/`). |
| `normaliseHex` is in `src/lib/theme/partColour.ts` | True: returns `#RRGGBB` upper case, or null. |
| `DEFAULT_FILL` and `CANVAS_BACKGROUNDS` | True, in `src/pages/site/compose/canvasRecipes.ts` (`DEFAULT_FILL = "grey"`; backgrounds `grey`, `dusk`, `slate`, `paper`). `MapFill` and `MAP_FILLS` are in `src/lib/build/mapLayout.ts`. |
| `MOMENT_MAP_COPY.notEarlier` exists | False: it is in the source only. MV-01 adds `MOMENT_MAP_COPY` with `notEarlier` in `mapMoments.ts`; MV-02's `MomentMap` adds the rest to it. |
| The source tells outputs from steps by `view.map.files` (`madeBy`) | Different on main. `buildSteps` returns every output (`file`, `code`) as a numbered top-level step, and `readerMap(...).files` lists only `file` nodes, never `code` (IHT's `src/engine/iht.ts` is missing from it). `placeSteps` therefore takes the outputs as a map (output id to the step that made it), and `madeByOfNodes(nodes)` reads it from every top-level node's `payload.made_by`. |
| The fixtures' `map_moments` name tiles | Mostly. In the IHT build, node 4 (`map_moments` 1) and node 5 (`map_with` node 4) are datasets sent with Step 6 (`parent_id`, SW-02), not top-level steps: the code wins, so they are drawn as Step 6's "Sent with" and their keys are ignored. Every other key names a top-level step. |
| The fixtures' `map_boxes` follow the prompt's shape | False: they carry the source's `layout` values (`stack`, `centre`, `picture`, `picture-left`) and no `pictureSize`. The reader maps them to the prompt's shape (see the report). |
| Branch `mv-01-stored-shape` | This session must work on `claude/festive-ride-dh1m7e`; the work goes there. |

## Plan

- Part 1: `src/lib/build/mapMoments.ts`, types, readers and writers for the four keys -> verified by: `mapMoments.test.ts` (malformed input reads as empty or default; writers keep every other key).
- Part 2: `placeSteps` and `moveStep` in the same module -> verified by: `mapMoments.test.ts` (each fixture's rows, each floor's sentence, Later then Earlier).
- Part 3: the tests named in the prompt, against the four MV-00 fixtures -> verified by: `npm test`.
- Part 4: `npm test`, `npm run lint`, `npx tsc --noEmit -p tsconfig.app.json`.
