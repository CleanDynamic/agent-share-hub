# VW-04 before

The live result. The prompt is `design/prompts/vw-series/VW-04-live-result.md`; the measures are `LIVE_RESULT` in `viewerRecipe.ts`.

## Assumptions

| The prompt says | Found |
| --- | --- |
| `payload.url`, `kind`, `uses`, `summary` | `resultFactsOf` reads them. A deployed app's address is in `facts.link`, http or https only. `uses` holds `{ kind: "output", node_id }` |
| The step that deployed it | `readerResults` already works it out as `from`: the maker of the file the result points at, or the step it names |
| `ResultFrame` is the frame | No. It is a border and a date round the page's evidence. Nothing draws a site in a frame today |
| Where the Result is drawn | `ResultCard` in `BuildList.tsx`, at the List's foot, and the step viewer's last item. A press on the first only selects it, and its link opens a new tab |
| A site that refuses framing can be told apart | **Not by a page.** The browser gives the same `load` for a refusal as for a site, and the site's headers cannot be read across origins. What can be told: an `http:` address on an `https:` page, a frame that reports an error, and one that never loads |

## Plan

- Part 1: the stage: the app in the sandbox at both widths, eased and never loaded again, the card surface until it loads, and the fallback -> verified by: `liveResult.test.ts`, `vw04.result.test.tsx`, the result walk.
- Part 2: the panel, with the build's comments, and the ways in from the Result's card and its link -> verified by: `vw04.result.test.tsx`, `panels.spec.ts`.
