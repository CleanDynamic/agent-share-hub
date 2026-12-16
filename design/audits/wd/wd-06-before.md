# WD-06 before

Branch: `claude/gracious-wozniak-ga7osh` (the branch the session was given, in place of `wd-06-dataset-stored-shape`). Read after WD-05.

## Part 0: what was there

- `DatasetFacts` / `datasetOf` (`sourceTiles.ts`): description, use, format, recordCount, columns, source, sample, licence, four chunking keys. Cleaners by `registerCleaners("dataset", …)`; the description cleaner threw "A dataset needs its description."
- `DATASET_USES`: training, finetuning, evaluation, retrieval, testing (labels in `DATASET_USE_LABEL`).
- `addDatasetTile` (`graph.ts`) wrote those keys through `cleanExtras`; `datasetFileFacts` (`workedOut.ts`) reads format and CSV row count only.
- Readers of dataset facts: `graph.ts` (`step.dataset`), `readerFacts.ts`, `tileSections.ts`, `tileLines.ts`, `tileEdits.ts` (`datasetCurrent`, `saveDataset`), `detailsOptional.tsx` (`datasetRows`), `AddDatasetDialog.tsx`, the WD fixture.
- **Migration: none.** WD-00 Part 0 step 4 found nothing in the database reads a payload's keys (`build_nodes.payload` is free JSONB; `node_types.schema.fields` is read, never enforced). So no migration was written.

## Plan and where each part is checked

- Part 1, the keys: all twelve, each with a cleaner that refuses out-of-range values in a plain sentence -> `sourceTiles.test.ts` "refuses an out-of-range value…", "round-trips states…".
- Roles: `examples`, `analysis`, `other` added; `DATASET_USES_OFFERED` is the order for new choices; `finetuning` and `testing` still read -> "reads an old dataset exactly as before…".
- Description optional; `addDatasetTile` needs a name and `sourceKind` -> `graph.ca15.test.ts` "a dataset is refused without a name or a source…".
- Part 2: `datasetOf` returns every key with `states` merged (a value drops its state); `datasetStateOf`; `datasetSampleShown`; `readFromFileAfter` (used by `saveDataset` so a changed value leaves `read_from_file`). `addDatasetTile` writes `sample_public: false` unless given.
- Sample readers (`readerFacts.ts`, `tileSections.ts`) go through `datasetSampleShown`.
- Part 3, fixture: both datasets hold every new key -> `wd.test.ts`.

## Differences from the prompt

- **The edit path does not set `sample_public: false`.** Prompt Part 2 says the edit path does; Decision 10 says a dataset saved before WD-06 keeps its sample shown. Editing an old dataset must not hide its sample, so only adding sets it.
- **The Add dialog is unchanged on screen**, as the prompt says nothing on screen changes. It still asks for a description and offers today's five roles. Because `addDatasetTile` now needs a source kind, the dialog sends `sourceKind` as `link` when a source is typed and `not_shared` otherwise, until WD-07 draws the four ways. It is marked in the code.
- **Chunking** is a fact key for states (`chunking`); with no state and a use other than retrieval it shows no state, rather than "Not recorded".
- Access `not_shared` reads as the state Not shared (with `access_note` as its reason), not as a value.
- `datasetFileFacts` is not extended: reading column names and types from a file belongs to the builder window (WD-07).

## Checks run

`npx tsc -p tsconfig.app.json --noEmit` clean. Vitest on `src/lib/build`, `src/dev`, `src/pages/site/compose`: all pass except three tests that fail the same way without these changes (`sessionNumbers.test.ts` "only the one function hands out session numbers", `TileOptions.test.tsx` "opens the menu on a mouse press", `wholeTile.test.tsx` "never starts a drag from the tile's options button…").
