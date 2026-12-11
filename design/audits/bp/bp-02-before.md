# BP-02 before

Checked against `main` at `d74667a`, after BP-01.

## Assumptions

| Premise | Found |
| --- | --- |
| Copy calls `stepsMarkdown` (reader) or `toMarkdown(toPortable(record))`; Download writes `<slug>.openbuilds.json` through `downloadPortable` | True (`BuildPage.tsx:1240`, `:190`). The button already reads Copy (BP-01); its test id is still `build-copy-for-ai`. |
| `ImportPage.tsx` and `buildfile.ts` read the Build File (`openbuilds_build`, saved as `.openbuilds.md`) | True. |
| Something reads the `.openbuilds.json` Download writes | **True.** The import page's drop and file picker (`useBuildFileDrop.ts`, `BUILD_FILE_EXTENSIONS = [".md", ".json", ".txt"]`) hand the text to `parseBuildFile`, which reads any envelope that declares `openbuilds_build: 1`. `toPortable` writes exactly that envelope, so the downloaded JSON is a Build File the import page takes. |
| Download is a menu (`DownloadMenu`) only when the build has a setup; on a phone the sheet likewise | True (`BuildView.tsx:609`, `PhoneBuild.tsx:241`). |
| `toMarkdown` writes "Cost:" with nothing after it for a build with no cost | True: `portableHeader` tests `cost_setup !== null`, so a build whose cost columns are absent gets a cost of three nulls, and `formatCost` returns "". The fixture shows it (`outputs/download.md` line 31). |
| A piece with no title is written "null" | True in both outputs (`copy.txt` "Step 3. null", and `toMarkdown`'s headings). |
| `postPlainText` is in `thread.ts`; the page's posts are `splitThread(threadOf(build, media))` | True (`thread.ts:470`, `BuildPage.tsx:507`). |

## Decision

The JSON is how a build is imported, so it stays reachable: Download is always the menu, "The build, for an AI (.md)" first and "The build file, to import" second, then the setup rows when there is a setup. On a phone the Download sheet always opens, its first row the `.md`.

## Plan

- Part 1: `src/lib/build/buildWords.ts` (`buildWords`, `buildFile`, `BUILD_FILE_COPY`); `toPortable` gains `label` (what the page calls a piece its title does not name) and numbers a piece no step group holds by the List's number; `toMarkdown` writes no empty Cost line and no "null" heading -> verified by: `buildWords.test.ts`.
- Part 2: Copy calls `buildWords`; Download's menu and sheet as above -> verified by: `BuildPage.test.tsx`, `BuildView.test.tsx`, `PhoneBuild.test.tsx`, `e2e/build-page/bp-02.spec.ts`.
- Part 3: `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`, the specs.
