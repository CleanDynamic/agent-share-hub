# TR-01: one card layout for every kind

Branch `tr-01-card-layout`. Pull request title: **TR-01 eyebrow, title, body and footer for every tile**.

Reference README: "The card, for every kind". Pictures `02-step-with-pieces.jpg` and `03-commands-in-a-step.jpg`. Display only.

## Part 0: plan

List every tile kind's eyebrow, title, body and footer as drawn today (the one tile from CS-01, its variants, `tileLines.ts`, `tileExtras.ts`). Mark each that breaks the table: a fact said twice, a title repeated in the body, a footer with two jobs.

## Part 1: the layout

- One function returns `{ eyebrow, title, body, footer, open }` for a node, read by every place the tile is drawn. Each kind's row of the table is its case.
- Eyebrow: the kind and at most two facts.
- Title: the name, or a prompt's first line when it has no title.
- Body: never the title again. A one-line prompt has no notepad box; a longer one shows the lines after the first, two at most. Full text stays in the window.
- Footer: one line, then one Open link named for the kind ("Open code", "Open check").

## Part 2: the session head

"3 steps · 7 outputs" replaces "5 steps"; until TR-02 lands, both counts come from today's numbering, labelled the same way. "Length: 8 messages" moves into the session window's facts and leaves the list.

## Part 3: tests

Snapshot every kind's layout from the fixture. A one-line prompt shows its text once. No eyebrow has more than two facts. Contact sheet at 1440 and 390 beside the pictures.
