# CS-01 · One step tile with the notepad layer

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** After CS-00 has merged. Read the README (house rules "One tile" and "The notepad layer"), `CONNECTIVITY.md` section 4b, and `design/audits/connected/inventory.md` tables 1 and 2. Look at `page-list.png` and `01-build-page-list.png`. Pull main. Branch `cs-01-one-tile`. Open one pull request titled `CS-01 one step tile`.

Every step on the site is drawn by the composer's tile, and its key text sits on the notepad colour.

## Part 0: plan

The README's audit file and plan. List every place from inventory table 1 that does not yet use `tileRecipes.tsx`.

## Part 1: the notepad layer recipe

In `src/pages/site/compose/tileRecipes.tsx`, add one recipe for the key text's surface, written like `BOX_ROWS` and `BoxRow` beside it:

- `KEY_TEXT_LAYER: CSSProperties`: background `t.notepad`, `boxShadow: inset 0 0 0 1px ${t.notepadEdge}`, radius `r.card`, padding `10px 12px` (on a phone `8px 10px`), `marginLeft: TILE_INDENT` so its left edge lines up with the number badge.
- `KeyText({ children, phone })`: a `div` with that style around the existing text element. The text keeps its own type (15/22 `t.text`, cut at two lines in the List) and drops its own `paddingLeft`, which the layer now gives.

Check `t.notepad` and `t.notepadEdge` exist in both themes in `src/index.css` (they do on `eb807ba`: Noon `#EAF3EC` / `#BFD5C4`, Dusk `#17231B` / `#2C3E31`). Add a contrast test: `t.text` on `t.notepad` reaches 4.5:1 in both themes, using `contrast` from `src/lib/theme/luminance.ts`.

## Part 2: the List's tiles

In `BuildList.tsx`, wrap the key text of each kind in `KeyText`:

| Kind | Key text |
| --- | --- |
| Prompt (`StepCard`) | the prompt's words (the `<p>` with `textRef`), not the Response, not the attachments |
| Summary prompt | its words |
| System prompt | `SystemPromptTileBody`'s text |
| Agent | the instructions line under the title |
| Manual step | its lines |
| Check | the "Pass criteria" line |

Code keeps its `SmallCodeWell` (already a control-coloured well). Tool, file, repo, dataset, decision and result keep their bodies as they are. The Response line (`ReplyBlock`) stays under the layer in `t.text2`. A phone tile's one-line text gets the phone padding.

Because `StepTile.tsx` draws the map's tile through `ListTile`, the map gets the layer with no change of its own. Check it on the dev page.

Tests: every existing List and map test passes. A new test renders one tile of each kind in the table and asserts the key text sits inside the layer and the Response does not.

## Part 3: every other place a step is drawn

For each row of inventory table 1 that draws steps with its own markup (`StepStripTiles`, `StepTileEditor`, any Home, Builds, Library or Activity card), make it draw the composer's tile: `StepTile` with `variant="map"` where the place is read-only and compact, or the List's card through `ListTile` where it shows the full tile. If a place needs a smaller tile than the map's (a strip of three in a feed card), add a `variant` to `TileVariantContext` beside `"map"` (for example `"strip"`) that leaves out the same pieces the map does and cuts the key text at one line, still inside `KeyText`. Never copy the markup.

List each place changed, and any you could not change with the reason, in the report.

## Part 4: check

Add a `?shot=tiles` state to the dev page: one tile of every kind in the List, on the map, and in each other variant. Screenshot it in both themes. `npm test`, `npm run lint`, `npx tsc --noEmit`.
