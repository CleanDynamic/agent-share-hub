# WD-07: The dataset window for builders

Read `design/prompts/wd-series/README.md` (Decisions 8 to 10) and `design/audits/wd/wd-06-before.md` first. Match `design/reference/step-windows/proposed/dataset-builder-new.png` (adding) and `dataset-builder-edit.png` (editing).

Pull request title: **WD-07 dataset window for builders**. Branch `wd-07-dataset-builder`.

## Part 0

Plan file `design/audits/wd/wd-07-before.md`: `AddDatasetDialog.tsx`, the dataset branch of `TileEditDialog.tsx`, and the Details panel's dataset fields (A-34: the window and Details never edit the same field; say which one keeps each field).

## Part 1: adding

Header `Add a dataset · Step n`, title "New dataset". Four groups:

1. **Dataset.** Name (suggested from the source, editable). "Where did the data come from?" as four choices, two by two: Add a link (a Hugging Face id, a URL or a repository path), Choose an earlier step (a file a step in this build made, picked from the build's outputs), Inspect a file (read here for its structure, never uploaded), Record without sharing data (say what it was and why it can't be shared).
2. **Use in this build.** "What is this data, and what did you use it for here?" in a growing box, then Role as a row of six choices.
3. **Structure.** Until a source is chosen: "Choose a source and its format, size and fields are read from it." Then as in editing.
4. **Rebuild and reuse.** Version, Preparation, Access, Terms, Known gaps as rows showing "Not recorded", each opening its own field in place.

Footer: "Name and source to add" until both are given, then empty; Add, filled.

## Part 2: editing

Header `1.2 · Dataset · Part of Step 1`. The same four groups, then Outputs:

- **Dataset.** Name with "From the file" when it came from the file. Source as a four-button choice with the picked one's detail under it: the file's name and size in mono with Change, and "The file stays in your browser. Only what you publish below leaves it."
- **Use in this build.** As in adding, filled.
- **Structure.** "CSV · 240 tickets · 4 fields" with a "Read from the file" tag; the fields as rows of name (mono) and type ("category · inferred"); the sample as a table with headers, cells never wrapping, the table scrolling sideways (A-24, audit B-01 closes); the switch "Publish these 3 rows", off for a new dataset.
- **Rebuild and reuse.** Rows of key and value with a chevron; a value in `t.text`, a state in `t.label`. Each row's field opens in place with its state menu: Not recorded, Unknown, Not applicable, Not shared (Decision 9). Chunking shows only for Role retrieval, and reads Not applicable otherwise.
- **Outputs** (WD-04).

Footer: "Saved · just now" and Done, unfilled.

## Part 3: the file

Reading a file stays `datasetFileFacts`: format from the name, and for CSV and TSV the row count, the header row as columns, a guessed type per column and the first three rows as the sample. Nothing is uploaded. Values read from the file go in `read_from_file`; changing one takes it out and drops its tag.

## Part 4: compare and check

Film the adding window empty, with a link, with a file, and the editing window for both fixture datasets, at 1440 and 390, both themes, into `design/audits/wd/wd-07/`, beside the two proposed pictures. Run A-14, A-15, A-23, A-24, A-33 and A-34. Tests: a dataset can be added with a name and any source kind and no description; a file's facts carry the tag until changed; samples aren't published until the switch is on; editing saves as you type, so Escape loses nothing; Escape on the adding window with anything typed asks before closing, as the progressions do.
