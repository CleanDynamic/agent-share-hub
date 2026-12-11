# WD-08: The dataset window for readers

Read `design/prompts/wd-series/README.md` (Decisions 9 and 10) first. Match the window in `design/reference/step-windows/proposed/dataset-reader.png`.

Pull request title: **WD-08 dataset window for readers**. Branch `wd-08-dataset-reader`.

## Part 1: the window

Header `1.2 · Dataset · Part of Step 1`, title the dataset's name, place line as every window. Then:

1. One line at body size, `t.text2`: role, size and access ("Examples · 240 tickets · Not shared: customer data").
2. The gaps line on the well colour, when any fact a rebuilder needs is Not recorded or Not shared: "Not recorded: known gaps · Terms not shared". No line when none.
3. **What it is and how it was used**: the description as plain text.
4. **Structure**: "CSV · 240 tickets · 4 fields", the fields as rows of name and type, and either the sample table (when `datasetSampleShown`) or "Sample rows not published".
5. **Rebuild and reuse**: Version, Preparation, Access, Terms, Known gaps as rows of key and value; a state in `t.label` in place of a value. A link source shows as a row "Source" with the link. A step source shows as an Inputs row instead (WD-04).
6. **Outputs**.

Footer: comment count, Suggest an edit (Edit for the build's builder).

A dataset saved before WD-06 shows the facts it has and no state rows and no gaps line (Decision 9).

## Part 2: every width

At 1024 and up the same sections fill Details; at 768 to 1023 the window; under 768 the phone sheet. Same order and words in all three.

## Part 3: compare and check

Film both fixture datasets and one dataset from an existing fixture saved before WD-06, at 1440, 1180, 900 and 390, both themes, into `design/audits/wd/wd-08/`. Run A-31, A-32 and A-33. Tests: the gaps line lists exactly the facts in Not recorded or Not shared; a private sample is never in the page's text; an old dataset has no state rows.
