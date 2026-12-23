# CL-09 before: cards, the table, the build page and the card lines

## What is there

- `lines.ts`: `classificationLines` (two tools, What was built, Role of AI, Skill needed; then Field, Task, Setting) is read by `FeedPost.tsx` (into a constant nothing draws), `CardPreview.tsx` and `SandboxPage.tsx` (what Confirm lists). `classificationFacts` is read by `FeedPost.tsx`, `BuildShareCard.tsx` and `HomePage.tsx` (the end cards). `cardLines` (CL-07) is read only by the builder's window.
- `ClassificationSection.tsx` reads neither: it has 15 rows of its own (`classificationRows`), in the old words.
- `classificationModel.ts`: `cardOf`, `rowOf`, `DEFAULT_FACETS` (eight of the 15 facets) and `FACET_CHOICE_KEY` (`builds:facets:v1`, facet ids).
- `BuildsClassificationView.tsx`: a card is 16 padded, title then "@maker · Shape", rows with a 112 column, and a text button for CL-07's window. The chip row has no left margin, so it starts 20 left of the grid. The phone has a second card.
- The table: `COLUMN_NAME` in `BuildsTableView.tsx`; `ColumnGroup` "Classification" and `tableRow` in `buildsModel.ts`. Its cells read the old lists, which nothing new is written to.

## Assumptions

- **Old builds still read.** A new list with no answer falls back to the list it replaced (`readerAnswer`), as the reader's window did for four of them. A version 1 guess that CL-02 stopped (free, a paid plan) is never shown; a monthly band and anything the builder said is.
- **A card's data has no results,** so "You marked" needs a sign: `derived.built.marked`, written by `derive.ts` once the builder has said which results count. A build saved before then reads "From n steps".

## Differences from the prompt

- The work is on this session's branch, not `cl-09-cards-and-table`.
- The source mark is the step windows' tag (13), as CL-07 chose, not 10px. "From 12 steps" needs more than 104, so the label column is the windows' own 128.
- There are 17 labels to choose from, not 15: Role of AI became two lists, and so did Skill needed.
- `classificationFacts` moves over too: its three facts were the old lists. The one-line places (a shared build, Home's end cards) draw line 1.
- A picture's "Sent to Claude and Zoom" is not recorded anywhere, so it is not drawn.
- The table's columns keep their ids, since readers' saved layouts hold them. Role becomes AI when used and Skill becomes Code changes; AI to make it and Setup have no column.

## Plan

- Part 1: `cardLines` everywhere -> verified by: `answers.test.ts`, `suggest.test.ts`, `FeedPost` and `BuildShareCard` tests.
- Part 2: `labels.ts`, the cards, the chooser and its stored choice -> verified by: `classificationModel.test.ts`, `BuildsClassificationView.test.tsx`.
- Part 3: the table's words and values -> verified by: `buildsModel.*.test.ts`, `BuildsViews.test.tsx`.
- Part 4: `reader.ts`, read by the window and the build page -> verified by: `ClassificationSection.test.tsx`, `ClassificationWindow.test.tsx`.
- Checks: `npm test`, lint, typecheck, pictures at 1440, 900 and 390.
