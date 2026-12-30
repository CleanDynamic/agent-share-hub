# VW-07 before

The dataset sample viewer. The prompt is `design/prompts/vw-series/VW-07-dataset.md`; the measures are `DATASET` in `viewerRecipe.ts`.

## Assumptions

| The prompt says | Found |
| --- | --- |
| `payload.columns` and `payload.sample` | A sample line is stored as one CSV line (`tableLine`), read back by `sampleCells`. `datasetOf` reads every fact |
| The film's twenty rows | The site keeps at most five sample lines of a dataset (`DATASET_SAMPLE_MAX`), and at most three from a file. The table shows what is kept, however many it is |
| Every dataset has a sample to open | No. A builder can keep the sample rows back (`sample_public`), and some datasets have none. Neither opens a table; each is as it was before |
| Source, Terms, Use | `source`, `terms` (or the older `licence`) and `use`, named by `DATASET_USE_LABEL`. A source that is an earlier step or a file has no words of its own, so it has no Source row |
| Numbers are right-aligned with separators | A column is numbers when the builder's own type says so, or every value in it is one. A year, a code and an id are numbers nobody separates, so they are aligned and left as they are |
| References such as "4.2" | A dataset sent with a prompt is a piece of its step (3.1 in today's numbering). Its card, its chip in the step's inputs and a link to it all open it by its node, through `openViewer` in `BuildSteps.tsx` |
| A dataset is always inside a step | One that was sent with nothing is a step of its own. Its context is then its own step |

## Plan

- Part 1: `src/lib/build/datasetItem.ts` (the facts, the columns' alignment, the cells as shown), the table, the way in -> verified by: `datasetItem.test.ts`, `vw07.dataset.test.tsx`.
- Part 2: the panel, Download and Copy, the phone -> verified by: `vw07.dataset.test.tsx`, `film-five-viewers.spec.ts` (dataset), `panels.spec.ts` (dataset) at both sizes.
