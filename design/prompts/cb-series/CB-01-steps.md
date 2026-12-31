# CB-01: steps

Branch `cb-01-steps`. Pull request title: **CB-01 Prompts and responses show their code as code**.

The targets are `page-*` and `step-*`.

## Part 0: plan

Write the audit. Take the example's words from `source/capture.spec.ts.txt` into the test build: a prompt with a `text` block, a `ts` block and inline code, and a response with a `diff`.

## Part 1: tiles

In `BuildList.tsx`, the prompt's words and its response; in `tileBodies.tsx`, `ReplyBlock`, both its forms.

- **Open:** `WordsWithCode`.
- **Folded:** words only, on as many lines as today. An untitled prompt never says its title again: draw from the layout's body, not from the whole text.
- **A prompt that starts with a block:** `fullBodyOf` drops the first line that has words. When that line is inside a fence, dropping it leaves half a fence. Keep the text whole there, and test it.
- `promptTitleOf`, `plainPreview` and stored titles don't change.

Rows, folding, Show more and the map's measured heights must still be right with a block inside. A tile that opens still opens smoothly.

## Part 2: the step viewer and sessions

`stepViewer/StepCard.tsx`: the prompt box, the response, a manual step's words, a check's words and a piece's text. Not code itself: CB-02 has `CodeFrame`.

The session viewer draws its steps through `PieceView` and the same tiles, so it should follow. Check it, folded and open.

## Part 3: marks

- **Words to change** (`step.changes`): keep their outline, in words and in code.
- **Making the build** (`MakingText`): it builds its text with the values filled in. Give `WordsWithCode` that text, with each filled-in value as a mark drawn as it is today. A `{name}` inside a block is filled in too.

## Part 4: the prompt window and the older reader

- `FullPromptWindow.tsx`: a reader's prompt (`plain`) and the response.
- **Not the maker's box** where they pick the words to change. It counts characters from the start of the box, so it must hold the text exactly as stored. Leave it.
- `BuildSteps.tsx`, `PartWindow.tsx` (its text wells and boxes of words), `CommandWindow.tsx`'s notes, and any other step text CB-00 listed.

## Done when

- The pictures match on desktop and phone, in both themes.
- Copy on a step, a session and the whole build gives the same text as before this prompt: test it against the stored text.
- Tests cover Parts 1 to 4.
