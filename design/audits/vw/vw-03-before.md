# VW-03 before

The output viewer. The prompt is `design/prompts/vw-series/VW-03-outputs.md`; the measures are `OUTPUT` in `viewerRecipe.ts`.

## Every output kind

| Kind | Stored | Signed by | Drawn today by |
| --- | --- | --- | --- |
| Text, markdown | A `document` node (`payload.title`, `size`, `mime`, `media_id`, `made_by`) and a `build_media` row | `signedMediaUrl`, one hour | The file tile, then `PartWindow`. The words themselves are drawn nowhere |
| HTML | The same. Storage is told `text/plain`, so it never serves a page that runs | The same | Its name |
| Picture | The same, `kind: "image"` | The same | The file tile's thumbnail, `MediaFigure` |
| PDF and other documents | The same, `kind: "file"`; a `poster_path` where one was made | The same | Its name |
| Audio | The same, `kind: "audio"` | The same | The browser's own controls (`MediaFigure`) |
| Video | The same, `kind: "video"`, `poster_path`, `duration` | The same | `MediaFigure` |
| Spreadsheet, archive, anything else | The same | The same | Its name |
| Code | A `code` node, the source in its payload | Nothing to sign | `CodeReader` |
| Command, text, plan | `command` and `text` nodes nested in their step | Nothing to sign | Their windows |
| A comment's output | `build_comments.media_path`, `media_kind` (image, video or file) | `signEntryMedia`, the same bucket under its own prefix | `OutputView` |

## Decision 5

`VITE_ARTIFACT_FRAME_URL` is set nowhere in the repository and there is no `artifact-frame/` folder yet. The second Netlify site is Miles's to create. So on the live site the fallback is what shows until he does.

## Assumptions

| The prompt says | Found |
| --- | --- |
| `outputItemsOf(build)` lists every output | A made piece is found by `madePieces` (`placement.ts`), which gives its number and its maker. The items are read from it, so a number is never worked out twice |
| Code is handed to VW-05's viewer when that has merged | VW-05 is in the same pull request, so code never opens here |
| Documents page with "Page n of m" | The repository has no PDF reader and the series adds no dependency. A PDF shows the picture of its first page where it has one |
| "Step n · made by Step m" | A piece has its step's number inside it (2.1), so n is the piece's number and m its step's |
| An item always has a file | No. A made file can hold only its name and size, as the fixture's `estates-clean.csv` does |
| Commands, texts and plans | Not in the prompt's list of kinds. They hold their words in the build and have windows made for them, and a workflow file has its own reader. All four keep their windows |

## Plan

- Part 1: `outputItemsOf` and the kind of stage (`src/lib/build/outputItems.ts`), and the signed source and its words (`outputSource.ts`) -> verified by: `outputItems.test.ts`.
- Part 2: the page in `artifact-frame/`, one stage per kind, the viewer in both frames, and the two ways in (a made file on the build page, a comment's output) -> verified by: `artifactFrame.test.ts`, `vw03.output.test.tsx`, the outputs walk.
- Part 3: the panel, its actions and the step's comments -> verified by: `vw03.output.test.tsx`, `panels.spec.ts`.
