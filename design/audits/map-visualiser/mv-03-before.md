# MV-03 before

Checked against `main` at `8d08a98` (MV-02 and the MV-01 answers merged, #603 and #604).

## Assumptions

| Premise | Found |
| --- | --- |
| MV-02 has merged | True: `src/pages/site/build/MomentMap.tsx` draws the Map; its `MapTile` draws every output as a "Made" chip and "Sent with" as a chip. |
| `stepsNote.ts`, `edgeStack.ts`, `EdgeTabs.tsx` | Not on main. Made here from the source. |
| `FILE_COLOURS` in `canvasRecipes.ts` | Not there. Added here, the source's `OUT_ON_DARK` and `OUT_ON_LIGHT` as six pairs. |
| `contrast` in `src/lib/theme/luminance.ts` | True. |
| The Map's ink comes from `inkFor` | Since CS-16 a Map tile reads the page's theme (`themeScope(useResolvedTheme())`), not the paint's. A tab sits on the tile's border on a `t.bg` ground inside that scope, so its ink follows the page theme too. `inkFor` would pick a dusk ink on a dusk paint while the tab's ground is Noon's. The page theme is used on both the Map and the List. |
| `BuildList.tsx` | At `src/pages/site/compose/BuildList.tsx`. `UsesRow` draws the Uses chips from `usesParts`; `ListTile` wraps the card in `TileFullScope` (BP-04). `UsesTabs` wraps inside it. |
| The List can order files by moment | No: `BuildListProps` holds no `making`, so the List cannot place steps by moment. The List orders by first use in its own order (which follows the sessions' order, and so time); the Map by moment. They agree on the four fixtures where a file maps to one tab. |
| Branch `mv-03-file-tabs` | This session must work on `claude/intelligent-fermi-09zklp`; the work goes there. |

## Plan

- Part 1: `stepsNote.ts` and `edgeStack.ts` with tests -> verified by: `stepsNote.test.ts`, `edgeStack.test.ts`.
- Part 2: `FILE_COLOURS` and `fileInk` in `canvasRecipes.ts` -> verified by: a contrast test in `canvasRecipes.test.ts` (3:1 on `t.bg` and `t.module` in each theme).
- Part 3: `src/pages/site/build/EdgeTabs.tsx` -> verified by: `EdgeTabs.test.tsx` (rows, open on hover and focus, title, onSelect).
- Part 4: `MomentMap` top and bottom tabs, Made chip only when nobody takes the output in, the key -> verified by: `MomentMap.test.tsx`.
- Part 5: `UsesTabs` on the List, Uses chips removed -> verified by: the updated `BuildList.test.tsx`.
- Part 6: `npm test`, `npm run lint`, `npx tsc --noEmit`; screenshots on the dev page into `design/audits/map-visualiser/mv-03/`.
