# CB-02: code tiles, files and the code viewer

Branch `cb-02-code-and-files`. Pull request title: **CB-02 Code tiles, files and the code viewer in colour**.

The targets are `tile-*` and `viewer-*`. Line numbers, sizes, folding and Copy stay as they are: only the ink changes.

## Part 0: plan

Write the audit, listing every place that draws code and where it can learn the language: the file's name first (`languageOfFile`), then the step's own language, else none.

## Part 1: the wells

Give these a language and draw their text with `CodeInk`:

- `CodeLines`, and each of its callers that knows a language: a schema or a JSON sample is `json`; a file's is its name's. A caller that doesn't know leaves it out and looks as it does today.
- `SmallCodeWell` in `tileRecipes.tsx`: the three lines in a code tile.
- `LongLines` in `stepReading.tsx`, for code. **Not what a command printed**: that stays plain.
- `CodeFrame` in the step viewer.

`LongLines` folds a long file into its first and last lines, and `SmallCodeWell` shows the first three. Colour the whole source once and draw the lines wanted, so a string or comment that started earlier keeps its colour.

## Part 2: the code viewer

`codeViewer/CodeCard.tsx` mixes lines from two versions of a file. Colour each version whole, then give each row its own version's line: a removed row from the earlier version, every other row from the current one.

Added and removed rows keep their fill and their marks. The tokens go on top: check that every colour is at least 4.5 to 1 on both fills in both themes. Where one isn't, that row uses `t.text` for it.

Changing tab doesn't colour a file again that is already coloured.

## Part 3: markdown files

`MarkdownText.tsx`: its code blocks become `CodeBlock`, with the fence's language (`markdownBlocksOf` drops it today, so keep it) and its fences read by the rules in `fences.ts`. Its inline code takes the same look as everywhere else.

## Part 4: what stays plain

`ChangesWell` and anything drawn with `MarkedText`: compared text. The code editor: text being typed.

## Done when

- The pictures match on desktop and phone, in both themes.
- Selecting and copying from every well gives the code exactly, with no numbers.
- A file of 5,000 lines opens as fast as on main. Give both times.
- Tests cover a comment over several lines in the viewer, in a folded file, and beside a removed row.
