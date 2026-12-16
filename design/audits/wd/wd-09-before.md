# WD-09 plan: the dataset tile, and every other place a dataset is shown

Branch `claude/beautiful-goodall-qx1j54` (the session's branch; the prompt names `wd-09-dataset-tile`).

## Start state

WD-06 (the stored shape) and WD-07 (the builder window) are merged. **WD-08 (the reader window) has not merged**: there is no WD-08 commit and no `wd-08` audit. WD-09 reads "the WD-08 sections and order" in two places. Without them, this prompt changes the reader's facts (`readerFacts.ts`) to the same words as the tile and the window (Role, Structure, Fields, Access), and leaves the builder's Details sections in `tileSections.ts` as WD-07 left them, because `tileSections.match.test.tsx` ties them to the dialog's labels.

## Changes

| Place | Change |
| --- | --- |
| `sourceTiles.ts` | `structureLineOf`, `datasetStructureLine`, `datasetAccessLine`, `importedDatasetPayload`: one function each for the tile's line 2 and the window's Structure line |
| `tileBodies.tsx` `DatasetTileBody` | description; line 2 in mono (structure) with the access on the right in `t.label`; columns line gone |
| `tileLines.ts` | no footer facts for a dataset (no count of gaps; the structure is on line 2) |
| `AddDatasetDialog.tsx` | the Structure line reads `structureLineOf`, so tile and window cannot differ |
| `readerFacts.ts`, `mapInside.ts` | Role, Structure, Fields, Access in place of Format, Record count, Columns |
| `signals.ts` | the hint is "say where the data came from"; any dataset node meets it |
| `buildWords.ts`, `portable.ts` | Copy and Download leave out the sample while `sample_public` is false; Download writes the states out |
| `intake.ts` | an imported dataset gets `source_kind` from what the import knows, and `sample_public: false` |
| `rebuild.ts` | a change to a new key is a Δ line ("Changed the dataset's access") |

Phone tiles share `DatasetTileBody`, so they show the type line, the title and line 2.
