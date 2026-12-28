# VW-05 before

The code viewer. The prompt is `design/prompts/vw-series/VW-05-code.md`; the measures are `CODE` in `viewerRecipe.ts`.

## Assumptions

| The prompt says | Found |
| --- | --- |
| The code tile's renderer and its line numbers | `CodeReader`, over `CodeLines` with `CodeGutter`. The gutter counts from 1 and has no place for a mark, and its type is one size, so the viewer draws its own rows at the recipe's sizes |
| The language names | `LANGUAGE_LABEL` in `codeFields.ts`: TypeScript, TypeScript (TSX), Python and so on |
| Decision 7: an earlier version has the same file name | A build can also say it outright: `payload.based_on`, followed by `codeVersionsOf`. That is read first, then the same file name made by an earlier step |
| The items are the build's code outputs, one tab each | Two versions of a file would be two tabs with one name. One tab per file, on its newest version, unless an earlier one was pressed |
| Every code output can be read | No. A builder can mark code as not shared (`payload.shared`), with a reason. Neither its lines, nor a difference that would show them, is ever drawn, and it has no Copy or Download |
| The line difference | `lineDiff` and `diffCounts` ("+2 −2") |

## Plan

- Part 1: the files and their earlier versions (`src/lib/build/codeFiles.ts`), the card with its tabs, the head line, the marked rows and Copy -> verified by: `codeFiles.test.ts`, `vw05.code.test.tsx`, the code walk.
- Part 2: the panel, its three rows and its actions -> verified by: `vw05.code.test.tsx`, `panels.spec.ts`.
