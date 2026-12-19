# LC-08 before: sweep and cleanup

The session's branch is `claude/friendly-cannon-hrhc47` (the prompt's name would be `lc-08-sweep`), from `main` with LC-00 to LC-07 merged (`8f67a3f`).

## Plan

- Part 1: the dev check on every surface and every dev-kit fixture, both themes, 1440 and 390 -> verified by: `lc-08/sweep.cjs` and `lc-08/sweep-output.txt`, then the surfaces the prompt names (comment quotes and suggestions, post attachments, Library, notifications, phone sheets) read by eye.
- Part 2: delete the `*_COPY` keys nothing reads, replace string tests with rule tests, keep `?said=1` to the dev build -> verified by: the scan below, `npx tsc`, the tests named under Part 2.
- Part 3: film the 13 pairs again beside their Proposed pictures and write "As built" -> verified by: `lc-08/*-proposed-vs-built.jpg` and `design/reference/language/README.md`.

## Part 1: everywhere else

`sweep.cjs` opens 66 pages: every `/dev/kit/pages/*` entry, with the WD, bakery, team, manual, shape, parts, links and references builds and every `connected` shot, plus `/dev/map-visualiser` (and `&shot=map`), `/dev/map-sandbox` with each of its six fixtures in maker and reader mode, and `/dev/kit/phone`. Each page is opened at 1440 and 390, in Dusk and Exhibition, with `?said=1` (264 page loads). For each one it counts the lines the check outlines and every phrase the README's words table retired that is still drawn.

- **The check outlines nothing anywhere.** `Total outlined: 0`. LC-01 to LC-07 removed every line the check knows, and a line R1 removes is not drawn at all, so it cannot be outlined.
- `/dev/map-sandbox` and `/dev/kit/phone` had no check (LC-00 left them to LC-08). Both now call `useSaidCheck()`.

The retired words the sweep found, and what the surfaces the prompt names showed when read by eye:

| Where | Line | What already says it | Rule | Now |
| --- | --- | --- | --- | --- |
| Build page side panel, "Before you send it" (`BeforeYouSend.tsx`, desktop and phone) | "Paste what step 2 gave you", then "Homepage copy · Claude Code", then the link "Step 2" | the words table: "what step 2 gave you" becomes "Step 2 · Homepage copy" | R3, then R1 | "Paste Step 2 · Homepage copy", then "Claude Code", then "Open" (aria "Go to Step 2"). Each group is headed "Step 4 · Build the homepage", not "Step 4". The words moved into `READER_USES_COPY`. |
| Inside an agent or a team, the same panel and `ReaderDetails` (`readerSteps.ts` `uses`) | "what 3.1 gives it", "what 3.2 gives it × 3", "what 3.4 sends back" | | R3 | "Step 3.1 · Lead", "Step 3.2 · Researcher × 3", "Sent back from Step 3.4 · Checker" |
| Notifications and Activity (`stepNumbers.ts` `stepNameOf`) | "suggested an edit to Step 4 of Bakery homepage" | | R3 | "suggested an edit to Step 4 · Build the homepage of Bakery homepage"; an untitled prompt is `Step 4 · "Write three reply…"` (Decision 4) |
| The attach picker (`attachLabels.ts`) | "Step 1.2 · Dataset · tickets.csv" with "Part of Step 1" beside it | the row's own number, and it sits indented under Step 1 | R1 | beside it, the build, as a step's row has. `partOf` is still carried. |
| Library, a saved build (`LibraryView.tsx` `ItemRow`) | "App · Edited · 1w ago" under a card whose foot says "App" | the card's foot | R1 | "Edited · 1w ago" |
| A step window's Outputs (`EdgeSections.tsx`, the phone's step sheet and builders' windows) | "1 · Prompt · Used in Step 2" under a row named "Step 1 · Homepage copy" | the window header "Step 1 · Prompt" | R1 | "Used in Step 2". A file the step makes keeps "File · Used in Step 2" (R2). |
| `/dev/kit/phone`'s form sheet (`KitPhoneSheets.tsx`) | "Deployed app or website" | | words table | "Deployed app" |
| Comment quotes and suggestions | "on Step 4" over a quote of Step 4 | the quote's tile badge "4" | R2 | stays: it links to the step whether or not the comment quotes it |
| Post attachment of one tile | "Part of Step 1" (`postCardModel.ts`) | nothing | R2 | stays, as LC-00 found |
| Library, a saved step | "Part of Step 2" on 2.2 | its step's badge is "·", so nothing else says Step 2 | R2 | stays |
| Library, a saved piece | "Prompt · Used in 2 · 2d ago" under a tile that says "Prompt" | the tile, when it can be drawn | R2 | stays: the tile is drawn from the copy, and a copy that cannot be read draws no tile to say it (`LibraryPage.test` "lists the kept steps") |

The phone sheets (`/dev/kit/phone`, every "Open …" button) were opened one by one: apart from the two rows above, nothing in them repeats.

## Part 2: the dead words

A scan of every `*_COPY` object in `src` (TypeScript's parser; a key is dead when nothing outside its object reads `OBJ.key` or `OBJ["key"]`, and objects read whole are skipped) found 158 unread keys. 19 are in the files the LC series changed or carry a retired word. They are deleted:

`FULL_PROMPT_COPY.noVariables`, `PART_WINDOW_COPY.answer`, `READER_SECTION_COPY.response`, `TILE_COPY.response`, `.noPreview`, `.cases`, `.allPassed`, `.failing`, `ATTACHMENT_COPY.context` ("What the app added"), `MENU_COPY.convert`, `CLEAR_COPY.shortcuts`, `STEP_GROUP_COPY.sentTogether`, `LIST_COPY.check`, `NEST_LIST_COPY.nowIn`, `MAP_CANVAS_COPY.noteOf`, `CHECK_COPY.tested`, `.passing`, `.failed`, `GROUP_SNAPSHOT_COPY.more` ("and 3 more sent with it").

The keys LC-01 to LC-07 stopped reading (`FULL_PROMPT_COPY.before`, `STEP_GROUP_COPY.sentWith` and the rest) were already deleted by those prompts. No test read any of the 19. The rest of the 158 are in files the series never touched, and are listed under `Dead code seen`.

Tests that checked a retired string now check the rule:

- `readerSteps.test.ts`: every paste-in is named `Step n · <title>`; nothing inside a team says "gives it", "sends back" or "gave you".
- `BeforeYouSend.test.tsx`: each paste-in row names its step once.
- `sw03aAttach.test.ts`: no picker row says "Part of Step" beside its own number.
- New: `stepNumbers.test.ts` (a notification names a step by number and title, untitled and nested too), `libraryTiles.test.tsx` (a saved build's type is said once), `EdgeSections.test.tsx` (the step's own output row never repeats its place), `saidAbove.test.tsx` (the check is off outside the dev build).

`?said=1` stays in the dev build only: `saidCheckOn` is false whenever `import.meta.env.DEV` is false, so a shipped page never puts `data-said` on a line even with the flag in its address. Before, only the stylesheet was dev-only.

## Part 3

`film.cjs` films the 13 views where the reference's `shoot.cjs` stood, with nothing edited, at 1440 Dusk, 1440 Exhibition and 390 Dusk. `pair.py` puts each beside its Proposed picture (`*-proposed-vs-built.jpg`). The differences the series accepted are in `design/reference/language/README.md` under "As built".
