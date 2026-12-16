# VW-07: the dataset sample viewer

Branch `vw-07-datasets`. Pull request title: **VW-07 dataset sample viewer**.

Match the fifth section of `openbuilds-five-viewers.mp4`, and `pictures/panel-*-7-dataset.jpg`.

## Part 0

Plan file. Record:
- dataset nodes on main and their fields;
- the dataset tile's sample preview;
- the references to a dataset in a post ("4.2").

## Part 1: the table

Pressing a dataset's sample, or a reference to it, opens the sample as a table (Decision 9). The table has:
- headers in the label mono;
- row numbers;
- no wrapping;
- numbers right-aligned with thousands separated.

It scrolls sideways and down inside the stage. On the phone it runs to the screen's edges.

## Part 2: the panel

- Context: "Sent with Step n".
- Title: the dataset's name.
- Meta: "format · rows · columns".
- Text: the description.
- Rows: Source, Terms, Use.
- Actions: Download (the sample as CSV), Copy, Save, Share.
- Conversation: the step's comments.

## Checks

- **Unit tests:** the table from `columns` and `sample`; number alignment; a missing field leaves its row out.
- **Playwright:** the dataset section at both sizes.
