# CB-00: the reader, the colours and the block

Branch `cb-00-foundation`. Pull request title: **CB-00 Code blocks: the reader, the colours and the block**.

Nothing on the site looks different after this prompt.

## Part 0: plan

Write the audit. Check:
- the tokens in the reference's colours table exist in both themes;
- `CodeLines`, `CodeGutter`, `lineModel.ts`, `FindHit`, `ChangedText`, `OutputProse`, `ReferenceText` and `MakingText` do what this series says;
- **every place the site draws a prompt, response, comment, reply, post, message, note or code.** List each with its file and which of CB-01 to CB-04 changes it. Search for the components above, for `pre-wrap`, and for `<pre`. A place none of them names goes to the nearest prompt; say which.

Run `npm run audit:size` and record the figures.

## Part 1: the reader and the colours

Copy `fences.ts.txt`, `highlight.ts.txt` and `code.test.ts.txt` from the reference's `source/` to `src/lib/code/`, without `.txt`. Run their tests.

If you find an input they read wrongly, add a failing test first, then fix it.

## Part 2: `CodeBlock`

`src/components/code/CodeBlock.tsx`, to the reference's measurements:

- **`CodeInk`** draws lines of tokens. Every place that draws code uses it.
- **`CodeBlock`** is the header, Copy and the code. Copy gives the block's code alone, without its fences, through `src/lib/connect/copyText.ts`. It says "Copied" only when that worked, and a screen reader hears it.
- Pressing Copy, or scrolling the code sideways, never opens or folds the tile it is in.
- The code can be reached and scrolled by keyboard, with the site's focus ring. Its accessible name is the language and "code".

Load `highlight.ts` when the first code is drawn. Until it arrives the code shows plain, at the same size, so nothing moves.

## Part 3: `WordsWithCode`

It takes a text and how its place draws words (`ChangedText`, `OutputProse`, `ReferenceText`), and gives:

- the words, each piece through that place's own drawing;
- each fenced part as a `CodeBlock`;
- each `inline` part as inline code.

It also takes **marks**: ranges counted in the stored text, each with how it is drawn. Every part from `partsOf` and `inlineParts` says where it starts, so a mark lands on the right characters in words, inline code and blocks. A mark that crosses from words into code is drawn in both.

Find reads its query from `useFindView`, as `FindHit` does, and marks matches in code with the same style and test id.

`folded` draws `wordsOnly(text)` through the place's own drawing, with no block.

Text with no code draws exactly what the place draws today: same elements, same text.

## Done when

- The reader's tests pass, and new tests cover: Copy; a mark in words, in inline code, in a block, and across two; Find in a block; `folded`; text with no code unchanged; `<script>` in a block shown as text.
- No page has changed.
