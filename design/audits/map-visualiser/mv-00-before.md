# MV-00 before

Checked against `main` at `e7de8ac` (BP-08 merged, #600). The prompts were written at `5ff74101f`; main is 179 commits on.

## Assumptions

| Premise | Found |
| --- | --- |
| BP-08 has merged | True: `d2ec80d`, merged in #600 (`e7de8ac`). |
| `installFakeDb` is in `e2e/a11y/fakeDb.ts` | True. |
| `signIn` is in `e2e/pagestate/network.ts` | True; `MEMBER` is there too. |
| The source's IHT build (`source/build.ts.txt`) is new data | False: BP-00 put the same build on main as `e2e/build-page/build.ts`, and SW-02 to SW-05 moved it to today's stored shape: the two datasets (nodes 4, 5) are tiles sent with Step 6 and the repository (node 8) is sent with Step 9 (`parent_id`). The source is the flat shape from before. The code wins: the MV fixture reads that build and adds only the Map's keys to its `making`. |
| The fixture's `ME` comes from `MEMBER` in `e2e/pagestate/network.ts` | `e2e/build-page/build.ts` keeps `ME` as a literal equal to `MEMBER.id` so that `src/` can import it without Playwright; `src/dev/fixtures/iht.test.ts` holds the two together. The MV fixture does the same. |
| The pictures the builds name are to hand | Partly. The IHT build's six (`compare`, `gifts`, `calculator`, `bill`, `print`, `timeline`) are in `design/reference/build-page/pictures/`. The other three builds' box pictures (`newsletter.jpg`, `cover.jpg`, `mood.jpg`, `labels.jpg`, `poster.jpg`) are nowhere in the repo: the source's picture server read them from a scratch folder outside it. Reported, not invented. |
| Dev pages are mounted behind `import.meta.env.DEV` in `App.tsx` | True: `/dev/map-sandbox` (MS-00) is the nearest, a lazy route of its own. |
| Main's build page Map is `ReaderMap` | True: `BuildSteps.tsx` loads `ReaderMap` lazily when the reader picks Map. It draws `SessionMapColumn` over `MapCanvas` in reader mode at 768 and up, and `MapStack` below. |
| The build page's view of a build comes from one function | True: `readerViewOf` in `src/pages/site/build/readerView.ts`, which `BuildPage` and the BP tests use. |
| Branch `mv-00-foundation` | This session must work on `claude/dreamy-feynman-nfiykm`; the work goes there. |

## Plan

- Part 1: `design/audits/map-visualiser/inventory.md`, the three tables -> verified by: each row checked with `grep` against main.
- Part 2: `e2e/fixtures/map-visualiser/` (the four builds, their pictures, the picture server), with `map_lines` dropped -> verified by: `src/dev/fixtures/mapVisualiser.test.ts` (each build's Map keys name its own steps and sessions, no `map_lines`, every picture named is beside the fixtures or on the missing list).
- Part 3: `src/pages/dev/MapVisualiserDemo.tsx` at `/dev/map-visualiser`, `?build=` and `?shot=` -> verified by: `src/pages/dev/MapVisualiserDemo.test.tsx` (each build draws through `ReaderMap`, a bad `?build=` falls back) and the screenshots.
- Part 4: `npm test`, `npm run lint`, `npx tsc --noEmit -p tsconfig.app.json`; screenshot the dev page for each build in Noon and Dusk into `design/audits/map-visualiser/mv-00/`.
