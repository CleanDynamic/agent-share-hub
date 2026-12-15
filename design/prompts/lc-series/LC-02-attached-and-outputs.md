# LC-02: attached items and outputs, told apart and the same size

Read the README's rules R1, R2 and R5, and Decisions 1 and 3. Look at `c1-inputs-today.jpg` and `c1-inputs-proposed.jpg`, and at `m1-mv` for the map visualiser. Pull request title: **LC-02 attached and outputs**. Branch `lc-02-attached-and-outputs`.

## Part 0

Plan file `design/audits/lc/lc-02-before.md`. List every place a step's group is drawn: the composer List (`BuildList.tsx`), the build page List (`BuildSteps.tsx`), `PieceView.tsx`, `StepStripTiles.tsx`, the map (`ReaderMap.tsx`), the map visualiser (`MomentMap.tsx`), post attachments and comment quotes. For each one, give how it labels attached items ("Sent with it", "Part of Step n") and outputs ("Output", "1 output"). Also give the measured height, padding and left edge of the number, the title and the description for one attached item and one output item.

## Part 1: words

- The heading over a step's attached items is the count: "1 attached", "3 attached" (`stepGroups.ts` `sentWith` becomes a function of the count).
- Inside its own step, an attached item shows its number and kind and drops "Part of Step n" (R1). Outside its step (a post attachment, a comment quote, `PieceView`), "Part of Step n" stays (R2).
- The output item inside its step drops its own "Output" label. The section heading "Output" (or "2 outputs") stays.
- A strip or map tile that counts "2 sent with it · 1 output" says "2 attached". The output count goes wherever the output item is drawn beside it, as on the map visualiser, and stays where it isn't.

## Part 2: same size

The number, kind and title sit on one line: `1.2  Dataset · tickets.csv`. A description lines up with the title, not with the number. An output item has the same left slot as an attached item. Today attached items carry the 16px drag slot and outputs don't, so output numbers sit further left. Give the output item the same slot, and the same padding and minimum height as an attached item with no description. Use the existing spacing tokens. Check the composer, the build page and the map visualiser.

## Part 3: compare and check

Film `c1-inputs`, `c2-untitled` and `m1-mv` into `design/audits/lc/lc-02/` beside the reference. Tests:

- In the WD fixture, Step 1's items 1.2, 1.4 and 1.5 have equal left edges for number and title.
- Item 1.4 (no description) and item 1.5 have equal height.
- No item inside its own step says "Part of Step".
- A post attachment of item 1.2 still does.
