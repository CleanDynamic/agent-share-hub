# WD-00: Foundation

Read `design/prompts/wd-series/README.md` first, then the files it lists. Then `design/reference/step-windows/AUDIT.md` and `design/reference/step-windows/canvas/Main.dc.html`.

Pull request title: **WD-00 step window foundation**. Branch `wd-00-foundation`. Nothing a reader or builder sees changes in this prompt.

## Part 0: what main has

1. Confirm MV-09 has merged and that `EdgeTabs` and `edgeStack` exist and draw tabs on the List and the Map. If not, stop and say which MV prompt is missing.
2. Write `design/audits/wd/wd-00-before.md` with one row per window in `design/reference/step-windows/today/` (40 rows): the component that draws it today, the file and function, its dev kit address, its width, and whether it still matches its picture. Builder windows open at `/dev/kit/pages/sandbox?build=ca28&window=<kind>&question=<first|review>&theme=dusk`; edit and reader windows at `/dev/kit/pages/connected?shot=windows&window=<key>` with the keys in `WINDOW_KEYS` (`src/pages/dev/ConnectedGrouped.tsx`).
3. Add the reader windows the audit could not open (finding F-12 in `canvas/Log.dc.html`): the reader windows for an agent, a file and a result. Today `PartWindow` opens only steps and sessions from the dev page. Add `WINDOW_KEYS` entries for them and make the dev page open them, or say in the plan why a kind can't open from there.
4. Find how a node's payload is stored and checked, from the browser to the database: `cleanExtras` and `registerCleaners` (`src/lib/build/tileExtras.ts`), the dataset cleaners in `src/lib/build/sourceTiles.ts`, and any database trigger, check or function that reads `node_type_registry`'s `fields`. Write in the plan whether a new key in a dataset's or a prompt's payload needs only a cleaner, or also a migration. WD-06 depends on the answer.
5. List every place that shows a dataset's facts today: at least `DatasetTileBody` (`src/components/build/tileBodies.tsx`), `DatasetCard` (`BuildList.tsx`), `readerFacts.ts`, `mapInside.ts`, `tileSections.ts`, `postRefs.ts`, `signals.ts`, the copy and download text from BP-02, and any import path (`buildFileImport.ts`). WD-09 changes each one.
6. List every text box in a window and whether it scrolls inside: `areaStyle` (`resize: vertical`, a minimum height), `FieldArea`, `RefinedTextBox` in `FullPromptWindow.tsx`, `Notepad`, and any `maxHeight` with `overflow: auto` on a field. WD-03 changes each one.

## Part 1: the WD fixture

Add one build to the dev kit, `build=wd`, made for this series and used by every later prompt:

- Session 1, Claude Code, 2 November 2026, nine steps.
- Step 1, a prompt titled "Plan the ticket router" with the words in `source/proposed.py` (`PROMPT`, and the long version `LONG` as a second state), sent with three tiles: 1.2 a dataset `tickets.csv`, 1.3 the repository `owner/support-bot`, 1.4 an image `categories.png`. Its response is a summary. Its output `routing-plan.md` is taken in by Steps 2 and 5.
- The dataset as drawn: format CSV, 240 records, fields id, subject, body, team, three sample rows, version "Export of 1 Nov 2026 · 240 of 1,212", preparation "Removed names and emails", access not shared. Until WD-06 adds the new keys, store only what today's keys hold and leave the rest for WD-06 to add to the fixture.
- A second dataset with a link source and a licence, used for retrieval, so Not applicable and public states can be shown later.

Add the fixture's windows to the dev page as states: each window in reader and builder mode, the prompt with the long text, the dataset adding window empty.

## Part 2: baseline pictures

Film every window in the plan at 1440 and 390, Dusk and Exhibition, into `design/audits/wd/wd-00/`. Put the Dusk 1440 pictures beside `design/reference/step-windows/today/` in the plan and note any window that has changed since 11 December 2026.

## Checks

`npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`. The report says which windows exist, which can't be opened from the dev page, and the answer to Part 0 step 4.
