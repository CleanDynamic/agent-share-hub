# CS-01 plan

## Assumptions (checked on the CS-00 branch, `20eecf7`)

- CS-00 has not merged yet; this branch is stacked on it (`claude/cs-00-foundation-a7uf52`), since the dev page and fixture are CS-00's.
- `t.notepad` and `t.notepadEdge` exist in both themes: `src/index.css` Noon `#EAF3EC` / `#BFD5C4`, Dusk `#17231B` / `#2C3E31`, mirrored in `semantics.ts`. `contrast` is in `src/lib/theme/luminance.ts`; `resolveToken(theme, name)` in `resolve.ts` (theme first, not as the prompt's wording might suggest).
- `r.card` is `--r-card`; `TILE_INDENT` is `space[6]` (24), the body's indent under the title.
- `TileVariantContext` holds `variant: "list" | "map"`; `useOnMap()` decides what the map leaves out. A `"strip"` variant beside it leaves out the same.
- On a phone the List's tile indent is 0 (`TileIndentContext`), so the phone layer starts at the tile's own edge.
- The prompt names "a phone tile's one-line text": the List's phone prompt is one line (13/18 `t.text2`), kept.

## Places from inventory table 1 that do not use `tileRecipes.tsx`

- `src/components/vision/StepStripTiles.tsx` `StepStripTiles` (post card's build strip, post page's step menu tiles, New post window): changed, `StepTile variant="strip"`.
- `src/components/post/PostCard.tsx` `StepAttachment` (an attached step, in cards, replies, the reply box, the New post window): changed, `StepTile variant="map"`.
- `src/pages/site/openbuilds/PostStepMenu.tsx` `TileTrigger`: holds the strip tile unpadded.
- `src/pages/site/openbuilds/LineUpSteps.tsx` `Cell`: not changed (reason in the report).
- `src/pages/site/openbuilds/StepTileEditor.tsx`: an editor form, not a tile; not changed.
- `src/pages/site/build/BuildSteps.tsx` `StepsList`, `StepCard`, `InnerCard`, `ContainerCard`, `ResultCard` (and `PhoneBuild.tsx`, `BuildView.tsx` through it): not changed; CS-02 replaces the build page's list with `BuildList` read-only.
- `src/pages/site/library/LibraryView.tsx` `ItemRow`, `Content`: rows and a diff, not tiles; CS-13.
- Home (`RebuildPost`), Builds, Profile, Activity, `Comments.tsx`: draw no step tile (Home and Profile draw steps only through `PostCard`, changed above).

## Plan

- Part 1: `KEY_TEXT_LAYER`, `KEY_TEXT_LAYER_PHONE` and `KeyText` in `tileRecipes.tsx` -> verified by: `src/lib/theme/notepadLayer.test.ts` (4.5:1 both themes, the layer's paint).
- Part 2: `BuildList.tsx` wraps the key text of prompt, Summary, system prompt, agent, manual and check in `KeyText` -> verified by: `keyText.test.tsx` (each kind, List and map; the Response outside), every List and map suite.
- Part 3: `"strip"` variant; `cardSteps()` in `postCardModel.ts`; `StepStripTiles` and `StepAttachment` draw `StepTile` -> verified by: `StepStripTiles.cs01.test.tsx`, the OpenBuilds and post suites.
- Part 4: `?shot=tiles` on the dev page, both themes -> verified by: screenshots in `design/audits/connected/cs-01/`, `npm test`, `npm run lint`, `npx tsc --noEmit`.
