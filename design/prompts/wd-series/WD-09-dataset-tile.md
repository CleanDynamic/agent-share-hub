# WD-09: The dataset tile, and every other place a dataset is shown

Read `design/prompts/wd-series/README.md` and Part 0 step 5 of `design/audits/wd/wd-00-before.md` first. Match `design/reference/step-windows/proposed/dataset-tile.png`.

Pull request title: **WD-09 dataset tile**. Branch `wd-09-dataset-tile`.

The dataset's facts changed in WD-06 to WD-08. The tile still shows today's description and columns line, so a reader sees one thing on the tile and another in its window. This prompt makes the tile say what the window says, in less.

## Part 1: the tile

`DatasetTileBody` (`src/components/build/tileBodies.tsx`) and `DatasetCard` (`BuildList.tsx`), through the one tile:

- **Type line**: "Dataset · <Role> · Part of Step 1" (the place line cut from the end, SW Decision 10). No role, no role word.
- **Title**: the dataset's name, as today.
- **Line 1**: the description, one line, cut with an ellipsis.
- **Line 2**: in mono, `t.text2`: format, size with its unit and field count ("CSV · 240 tickets · 4 fields"), cut from the end; on the right in `t.label`, the access: "Not shared", "On request", "Restricted", or "Public · <terms>" when public. Nothing for an old dataset with no access.
- **Tabs**: as MV-03 draws them. A dataset sent with a prompt is that prompt's top tab (WD-04), and the dataset's own bottom tab when a later step takes it in.
- The columns line goes from the tile; the fields are in the window.
- No count of gaps on the tile (CONNECTIVITY.md 4b: a tile carries no more than its counts).

Phone tiles (`PhoneRow`) show the type line, the title and line 2.

## Part 2: every other place

Change each place WD-00 listed so it reads `datasetOf` and the WD-06 readers, and says the same words:

- `readerFacts.ts` and `tileSections.ts`: the WD-08 sections and order; no Format, Record count and Columns as three separate rows.
- `mapInside.ts`: Role, the line 2 text, access.
- `postRefs.ts`, a quote or suggestion in a comment, a post attachment: the tile as in Part 1.
- `signals.ts`: the hint "add the dataset itself, not only a description of it" becomes about the source ("say where the data came from"), met by any `source_kind`.
- Copy and Download (BP-02): the dataset's name, role, source (never a private sample), the WD-08 facts with their states written out.
- Import (`buildFileImport.ts` and the connector): an imported dataset gets `source_kind` from what the import knows, and `sample_public: false`.
- Compare and Lineage: a change to any new key is a Δ line ("Changed the dataset's access").

## Part 3: compare and check

Film the fixture's Step 1 group on the List and the Map at 1440, 1180, 900 and 390, both themes, and a quote of the dataset in a comment, into `design/audits/wd/wd-09/`, beside `proposed/dataset-tile.png`. Tests: the tile's line 2 equals the window's Structure line; access on the tile equals the window's Access; an old dataset's tile shows its description and format with no access; Download never contains a private sample.
