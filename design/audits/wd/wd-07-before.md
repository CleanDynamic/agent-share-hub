# WD-07 plan: the dataset window for builders

Written before the code. Pictures: `design/reference/step-windows/proposed/dataset-builder-new.png` and `dataset-builder-edit.png`.

## Which surface keeps each field (A-34)

The window keeps every dataset field. The Details panel only reads them ("Nothing in it can be typed into"), so no field lives in two places.

| Field | Kept in the window | Details |
|---|---|---|
| Name, source kind, link, source step, file name and size | Dataset group | read |
| Description, role | Use in this build | read |
| Format, records, columns, column types, sample, publish switch | Structure | read |
| Version, preparation, access, terms, known gaps, chunking | Rebuild and reuse rows | read |

## Plan

1. `workedOut.ts`: `datasetFileFacts` reads the file in the browser (format, rows over the whole file, columns, guessed column types, 3 sample rows). Values read go in `read_from_file`.
2. `datasetDraft.ts`: the pure model (draft, state of each fact, new-dataset input, patch for editing).
3. `datasetParts.tsx`: the visual pieces, so `AddDatasetDialog.tsx` sets no style of its own (CA-15b).
4. `AddDatasetDialog.tsx`: the adding window (ends in Add; Escape with anything typed asks in the footer) and the editing window (saves as you type with a 400 ms debounce, flush on Done and unmount, one history step; one unfilled Done).
5. `TileEditDialog.tsx`, `tileEdits.ts`, `SandboxPage.tsx`: wire both.
6. Tests, films (`e2e/wd/film-dataset-builder.spec.ts`), compare sheets (`e2e/wd/sheets-dataset-builder.py`).

## Assumptions

- A dataset saved before WD-06 shows no state rows until its builder edits it (Decision 9); its first change also writes `source_kind`.
- Chunking shows only when the role is retrieval.
- The sample is not published for a new dataset; an old one keeps its sample shown.
- No migration is needed.

## Differences from the pictures (expected)

- The Outputs block shows "Inputs · 0 / Add an input"; that is WD-04's `inputs()`, unchanged.
- The text box has the expand icon from `FieldArea`.
- Pictures draw 12px windows; the code uses the shell's 16.
- The step number is not in the adding eyebrow (`stepLabel` is optional and not passed).
