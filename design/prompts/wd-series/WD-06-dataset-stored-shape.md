# WD-06: The dataset's stored shape

Read `design/prompts/wd-series/README.md` (Decisions 8, 9 and 10) and Part 0 step 4 of `design/audits/wd/wd-00-before.md` first.

Pull request title: **WD-06 dataset facts and their states**. Branch `wd-06-dataset-stored-shape`. Nothing on screen changes in this prompt except through the fixture.

## Part 0

Plan file `design/audits/wd/wd-06-before.md`: today's `DatasetFacts` and `datasetOf` (`src/lib/build/sourceTiles.ts`), its cleaners, `DATASET_USES` and `DATASET_USE_LABEL`, `addDatasetTile` (`graph.ts`), `datasetFileFacts` (`workedOut.ts`), and every reader of `step.dataset` from WD-00's list. If WD-00 found the database checks payload keys against `node_type_registry`, write a migration that adds the new fields to the dataset row's `fields` and leave it for Miles to apply; otherwise write none.

## Part 1: the keys

All optional. Existing keys keep their meaning: `description` now holds the answer to "What is this data, and what did you use it for here?"; `use` is shown as Role; `source` holds the link, the step's id or the file's name as text, as today.

| Key | Holds |
| --- | --- |
| `source_kind` | `link`, `step`, `file` or `not_shared` |
| `source_step` | The node id of the earlier step, when `source_kind` is `step` |
| `file_name`, `file_size` | The file's name and size in bytes, when read in the browser; the file itself is never stored |
| `read_from_file` | The list of keys whose values were read from the file (`format`, `record_count`, `columns`); a key leaves the list when the builder changes its value |
| `column_types` | One type per column, same order as `columns`: `text`, `number`, `date`, `category`, or the same with `· inferred` when read |
| `version` | Free text, one line: the export, snapshot or release |
| `preparation` | Free text: what was removed, cleaned or sampled |
| `access` | `public`, `on_request`, `restricted`, `not_shared`, with `access_note` one line |
| `terms` | The licence or terms, one line (`licence` stays and is read as this when `terms` is empty) |
| `gaps` | Free text: what is known to be missing or wrong |
| `states` | An object from a fact's key to `not_recorded`, `unknown`, `not_applicable` or `not_shared` |
| `sample_public` | `true` to publish `sample`; absent means public for a dataset saved before this prompt (Decision 10) and `false` for one added after |

Roles: keep every key of `DATASET_USES`. Offer for new choices, in this order: `evaluation`, `retrieval`, `examples`, `training`, `analysis`, `other` (add the three new keys and their labels). `finetuning` and `testing` still read with their labels on old builds and are not offered.

Remove the cleaner's "A dataset needs its description." A dataset needs its name and a source kind; a description is no longer required.

## Part 2: the readers

- `datasetOf` returns every new key, cleaned, with `states` merged so each fact has one value or one state. Add `datasetStateOf(facts, key)` returning the fact's state for display, applying Decision 9: a dataset saved before WD-06 (no `source_kind` and no `states`) returns no state for a fact it lacks.
- `datasetSampleShown(facts)` applies Decision 10.
- `addDatasetTile` and the edit path set `sample_public: false` for a new dataset.

## Part 3: fixture

Fill the WD fixture's two datasets with every new key, as drawn in `proposed/dataset-builder-edit.png` and `dataset-reader.png`: `tickets.csv` from a file, access not shared, terms not shared, gaps not recorded, samples private; the second from a link, public, CC BY 4.0, role retrieval with chunking.

## Checks

Unit tests: an old dataset reads exactly as before (snapshot `datasetOf` for every dataset in the existing fixtures before and after); each new key's cleaner refuses out-of-range values with a plain sentence; states round-trip; the description is optional.
