# LC-03: one output, one colour, one name

Read the README's rules R3 and R4, and Decisions 1, 2 and 7. Look at `c1-inputs`, `c2-untitled`, `b1-step`, `b2-window`, `b2b-window`, `p2-map`, `m1-mv` and `m2-mv`. Pull request title: **LC-03 outputs keep their colour and name**. Branch `lc-03-output-colour`.

## Part 0

Plan file `design/audits/lc/lc-03-before.md`. List every place an output is drawn or named: the tile edge tags (`EdgeTabs`), the output item in its step, the Response line, window Inputs and Outputs (WD-04), map tiles, the map visualiser's file tiles and connectors, notifications and comment quotes. For each, say whether it uses the output's colour from MV-03, and the name it gives.

## Part 1: one source

Every surface reads an output's colour and name from the function WD-04 made the one reader of a step's ins and outs (beside `edgeStack.ts`). The name follows Decision 2: the file name when there is one, else "Step n · <title>". Edge tags that today show only the step's title ("Homepage copy") read "Step 2 · Homepage copy". Their tag width grows to fit, up to the tag's existing maximum, and is then cut with "…".

## Part 2: colour everywhere it goes

- **The step that makes it.** The output item's title is in the output's colour with a 2px left edge in the same colour. A Response line that is the output has its "Response" label in that colour. Next to the output it says where it is used: "Used in Step 2 and Step 5" (MV's `stepsNote`), at meta size. If nothing uses it later, there is no colour and no line.
- **Where it is used.** In a later prompt or response, every mention of the output's file name is drawn as a chip in its colour: the `EdgeTabs` tag component at its own size, inline, never larger or smaller (R5). Match whole file names only, longest first, and never inside code blocks. Steps with no file are not matched in prose.
- **Windows.** WD-04's Inputs rows and Outputs rows are chips in the output's colour. In a prompt's reader window, "Used in" sits beside the Response heading (Decision 7). Inputs is headed "Paste before you send it" for readers (Decision 8). Delete the separate "Before you send it" list if it names the same steps.
- **Maps.** A map tile for an output has the 2px left edge, its title in its colour and "Used in …" at the top right. In the map visualiser, connectors from an output are drawn in its colour.
- **Attached items** are never coloured (Decision 1).

Both themes: the colours are MV-03's tokens. In Exhibition, use their Exhibition values, which are darker on the light tiles. Check text contrast is at least 4.5:1 for chip text and 3:1 for the left edge.

## Part 3: compare and check

Film the eight pairs into `design/audits/lc/lc-03/` beside the reference, in Dusk and Exhibition. Tests:

- For every output in the WD, connected and map-visualiser fixtures, its tag, its chips, its window rows and its map tile share one colour value and one name.
- No attached item carries a colour.
- Chips in prose and tags on edges have equal computed font size and height.
