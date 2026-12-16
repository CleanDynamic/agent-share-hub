# CL-09: cards, the table, the build page and the card lines

Branch `cl-09-cards-and-table`. Pull request title: **CL-09 cards and lines that say what they describe**.

Decisions 8, 13 and 14. Match `03-proposed-cards.jpg` and `05-proposed-table.jpg`.

## Part 0

Plan file. Record:
- `classificationLines` and `classificationFacts` in `lines.ts`, and every reader: `FeedPost.tsx`, `CardPreview.tsx`, `ClassificationSection.tsx`;
- `cardOf` and `rowOf` in `classificationModel.ts`, `DEFAULT_FACETS`, `FACET_CHOICE_KEY` (the "Facets shown" choice);
- `BuildsClassificationView.tsx`'s grid, its key line and its card;
- the table's column groups and labels in `BuildsTableView.tsx` and `buildsModel.ts` (`ColumnGroup`).

## Part 1: the card lines everywhere

Every reader of `classificationLines` moves to `cardLines` (written in CL-07):
- `FeedPost.tsx`;
- `CardPreview.tsx`;
- `ClassificationSection.tsx`;
- the classification cards below.

## Part 2: the classification cards

The Builds Classification view's cards follow the tile recipe:
- padding 24;
- the gap between cards is at least the padding;
- an eyebrow at 13: the main result's kind and the builder ("Report · @mira");
- the title at 17/500.

Then label rows, each with:
- the label at 13/500;
- where it came from under the label, as the small mark (You said, You marked, From n steps, Corrected, Worked out);
- the value at 15, with its note at 13 under it.

The default labels shown become Subject, Task, Result, Made with, Actions, Tools, Information and Paid service. "Facets shown" becomes "Labels shown". The stored choice (`FACET_CHOICE_KEY`) is read with old keys mapped to the new lists, and written under a new key.

The key line above the grid reads: "Under each label: where it came from. Made with is how it was made, Result is what was made."

A card opens the reader's window (CL-07) on click. Its title still links to the build.

Line up the active filter chips and the key line with the grid's left edge.

## Part 3: the table

The column labels become: Result, Subject, Paid service and the rest of the series README's words. Values read the new labels.

The table's "Classification" column group becomes "About the build".

## Part 4: the build page

`ClassificationSection.tsx` draws the reader's sections (CL-07 Part 3) as rows, with the one notice from Part 1 at the top. A build with no classification shows nothing, as today.

## Checks

- **Unit tests:**
  - `cardLines` with no pinned tools takes required tools;
  - a mentioned tool is never on a card;
  - at most one notice, in the order above;
  - old "Facets shown" choices map.
- **Playwright:** take the cards at 1440, 900 and 390 and the table at 1440. Read them beside `03-proposed-cards.jpg` and `05-proposed-table.jpg`.
