# VW-08 before

Every way in, the words, the cleanup and the films. The prompt is `design/prompts/vw-series/VW-08-cleanup.md`.

## Assumptions

| The prompt says | Found |
| --- | --- |
| Each opens its viewer on every page where it appears | Off the build page a piece is drawn by `PieceView`, and a press on it goes through `PressedStep` to `BuildViewer`, which opened every piece as a step: code pressed in a post opened the step viewer with a window over it. `BuildViewers` now asks which viewer the piece has, so every page gets it at once |
| Inside the step and session viewers | The step viewer opened an output, code or a dataset it names in its old window. It now opens in its viewer, over the step |
| Library | A saved piece did not open when pressed. It now does, on its build. A saved part is drawn from its own copy and has no live step to open, so it does not |
| "Rebuilt from" on feed cards, profiles and OpenBuilds posts | Words only in Home's rebuild card, both profile layouts and a post's shared work. Each is now a link whose press opens the viewer |
| A rebuild count | A feed card knows how many rebuilds there are, not which. A count of one reads the list when pressed and opens it; a larger one goes to the lineage page, as on the build page |
| `GalleryCard`'s "Rebuilt from" | The whole card is one link to the rebuild, and a link cannot hold another. It is drawn in the build page's rebuild list and in the maker's preview. Left as it is |
| The Result on feed cards | A feed card does not read or draw a build's Result, so there is nothing to press |
| Remove each viewer's own panel code | VW-01 to VW-07 took each out as its viewer was built. What is left is listed in the report |

## Plan

- Part 1: the pieces in `BuildViewers` and `StepViewer`; `RebuildLink` on every page; Library -> verified by: `vw08.waysIn.test.tsx`, and the suites of each page.
- Part 2: every string, name and placeholder -> verified by: `vw08.words.test.ts`.
- Part 3: what nothing calls -> verified by: a search for every module and copy key of the nine folders, `tsc`, `npm test`.
- Part 4: the walks at both sizes in both themes, and the three films -> verified by: the files in `design/audits/vw/films/`.
