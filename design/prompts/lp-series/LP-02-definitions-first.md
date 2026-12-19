# LP-02: definitions first

Branch `lp-02-definitions-first`. Pull request title: **LP-02 what defines a piece, before what it recorded**.

Reference README Decisions 2 and 11. Picture `08-w-loop.jpg`.

## Part 1: `defines`

A File, Code, Workflow or Prompt can carry `payload.defines: [link id]`: it holds the design of a loop, fan-out or group. Read through one function; LP-04 writes the links, this prompt only reads and draws the mark.

## Part 2: the window order

For a piece that defines something, the window's content section starts with the definition (the file or text, its variables to replace, what it needs to run), then "Used by" (the link it defines, as a sentence), then recorded examples. Facts and More details as before.

## Part 3: the mark

The piece's footer says "Defines Reviews repeat" with a link to its group. A definition shown once is never repeated in each turn.

## Part 4: tests

The fixture's `settings.json` and `review.md` show "Defines Reviews repeat"; their windows open on the definition; a piece with no `defines` is unchanged.
