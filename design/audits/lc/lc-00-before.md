# LC-00 before: the "said above" context and the repeat inventory

Branch `lc-00-foundation`. Main at `beb5782` (WD-15 merged).

## Part 0: check and ask

- WD-15 merged (`4bbe540`), WD-04 merged (`4d11620`), MV-03 merged (`7d69cf6` to `cf71dc5`). Part 0 passes.
- **Decision 2 (output named by its file, else by its step):** nobody was there to answer. The README's choice stands: file name when there is one, otherwise "Step n · <title>". Listed under `Questions`.
- **Decision 3 ("3 attached", not "3 attached to Step 1"):** same. The README's choice stands. Listed under `Questions`.
- LC-00 changes no word, so neither answer is used until LC-01 and LC-03.

## Assumptions

| Assumption (README / prompt) | Found |
| --- | --- |
| `edgeStack` is the one reader of a step's tabs | `src/lib/build/edgeStack.ts` exists. |
| `tileLines.ts`, `sessionFacts.ts`, `readerFacts.ts` are pure | True. `sessionFacts.ts` and `readerFacts.ts` hold no line R1 removes today (see below), so only `tileLines.ts` and `codeReader.ts` take `said`. |
| The reference's Today pictures are main | They are main on 15 Dec. WD-14 and WD-15 have since removed several red lines (marked "gone"). |
| `?said=1` outlines on the dev kit pages | Added for `/dev/kit/pages/*` and `/dev/map-visualiser`. Other dev pages (`/dev/map-sandbox`, `/dev/kit/phone`) are LC-08's. |

## Plan

- Part 1: this file -> verified by: `check-output.txt` and the 13 pictures in `design/audits/lc/lc-00/`.
- Part 2: `saidAbove.ts` (context, `mergeSaid`, `repeats`, `saidProps`, `useSaidCheck`), `saidSources.ts` (what each container draws), providers in `SessionTiles`, `StepTile`, the step group, `FullPromptWindow`, `PartWindow`, `MomentMap` -> verified by: `saidAbove.test.tsx`.
- Part 3: film every view with `?said=1` beside its Today picture -> verified by: `check-output.txt`.

## Inventory

Every line the Today pictures outline in red, checked against main now (`check-output.txt` has the raw count of each on the live page). "Outlined" means `?said=1` outlines it. "Pending" means it is a real repeat that the check does not outline yet: its `SaidLine` kind and its site are named, and the LC prompt that removes it wires it. "Gone" means WD-04, WD-14 or WD-15 already removed it.

| Line | Component and copy key | What already says it | Rule | Removed by | Now |
| --- | --- | --- | --- | --- | --- |
| Part of Step 1 (on an item in Step 1) | `BuildList.tsx` `SentWithTile`, `AttachmentTile` (`NEST_LIST_COPY.sentWith`, `STEP_GROUP_COPY.partOf`) | the step group it sits in | R1 (stays outside its step, R2) | LC-02 | Outlined (`partOf`) |
| Output (on the output item in its step) | `BuildList.tsx` `OutputTile` (`STEP_GROUP_COPY.output`) | the "Output" section heading | R1 | LC-02 | Outlined (`outputItem`) |
| Last used 2 Nov 2026 | `tileLines.ts` `lastRun`, drawn by `TileFooter` | the "since 2 Nov" status line (`graph.ts` `checkStatus`) | R1 | LC-04 | Outlined (`lastUsed`) |
| 3 test cases · Last used 6 Oct 2026 | same | same | R1 | LC-04 | Outlined (`lastUsed`) |
| Generated with Claude Code | `renderers/artefact.tsx` caption | the session header's harness | R1 | LC-04 | Gone from tiles and footer (WD-14 Decision 21). The artefact renderer's caption is wired (`generatedWith`) |
| Code · CSS · 8 lines | `codeReader.ts` `codeLineOf` | the code shown in full | R1 | LC-04 | Gone on the build page (WD-14). `codeLineOf` takes `said` for the rest |
| Build the router… (untitled step's title) | `BuildList.tsx` step tile | the prompt text under it | Decision 4 | LC-04 | Gone |
| Uses, Output of 2 · Homepage copy, Output of 3 · … | `PartWindow.tsx` | window Inputs (WD-04) | R1 | LC-05 | Gone (WD-04) |
| 1 prompt | `tileLines.ts` `footerFactsOf` (agent) | the prompt listed inside the agent | R1 | LC-04 | Pending: needs a `listedInside` fact |
| Read each new ticket (agent's note under its title) | `BuildList.tsx` agent tile | the instructions tile inside it | R1 | LC-04 | Pending |
| Add a prompt to this agent | `BuildList.tsx` `placeholderAgent` | the agent it sits in | R1 (a word) | LC-01 | Word change, not a context fact |
| Remove step | `componentMenus.ts` `removeTile` | the menu's own step | word | LC-01 | Word change |
| What it built (Response box on the tile) | `tileBodies.tsx` `tile-box-row` field Response | the Response line | R1 | LC-04 | Pending: needs `responseShown` provided where the line is drawn |
| Show less (per step, Expand all on) | `PostThread.tsx`, step group | the one Collapse all | Decision 6 | LC-04 | Pending (state, not a said fact) |
| MCP server (tool tile's type word) | `tileLines.ts` `typeLineOf` tool | to inspect in LC-04 | R1? | LC-04 | Pending: not yet decided to be a repeat |
| crumb-bakery.vercel.app · Deployed app (link row) | `ResultFrame` / `graph.ts` result words | the result's title and kind above | R1 | LC-06 | Pending |
| a deployed app · from step 9 | result footer | "From Step 9" | R1 | LC-06 | Pending |
| Copy prompt | `FullPromptWindow.tsx` `copy` | the "Prompt" heading above | R1 (a word) | LC-01 | Word change |
| Sent from · A harness · Claude Code | `readerSections.tsx` `sentFrom` | the place line and heading name the harness | R1 | LC-05 | Pending: needs the window header to provide `harness` (`sentFrom` kind exists) |
| Paste in: what step 2 gave you | `FullPromptWindow.tsx:234` | window Inputs | R1 / Decision 8 | LC-05 | Pending |
| Comment on Step 4 | `stepWindowKit.tsx` | the window's own step | R1 | LC-05 | Pending (`commentCount`, `stepNumber`) |
| 3 comments (second count in one window) | `stepWindowKit.tsx` | the comments heading | R1 | LC-05 | Pending (`commentCount` kind exists) |
| 2 sent with it · 1 output | `StepStripTiles.tsx` | the output shows where it is drawn | R1 | LC-02 | Pending |
| 1 output | `StepStripTiles.tsx` | same | R1 | LC-02 | Pending |
| 1 variable · 1 output | `StepStripTiles.tsx` | same | R1 | LC-02 | Pending |
| When a calculation is saved, draft… (agent note) | `MomentMap.tsx` tile | the prompt tile | R1 | LC-04 | Pending |
| Brand brief, Set up the repo (second mention on a map tile) | `StepTile` edge tags | the tile that makes them | R3 | LC-03 | Pending |

## Repeats the pictures do not show

Looked for in other fixtures and layouts; none were found that are not above, except these, which belong to later prompts:

- **Phone layout:** the session's date is drawn twice on a phone (the head and the line under it): `SessionHead.tsx` `PHONE_DATE`. Kind `date` exists. LC-06.
- **Details:** `detailsView.ts` `sentWithLine` says "Part of Step 1" for an item shown under Step 1's own Details. Kind `partOf`. LC-02.
- **Comment quotes and post attachments:** "Part of Step 2" there is R2 (nothing else says it). They stay. LC-08 confirms.

## What the pure functions take `said` for

| File | Takes `said` | Leaves out |
| --- | --- | --- |
| `tileLines.ts` `footerFactsOf` | `options.said` | "Last used" under a "since" line |
| `codeReader.ts` `codeLineOf` | `said` | "8 lines" with the code shown in full |
| `sessionFacts.ts`, `readerFacts.ts` | none | Neither holds a line R1 removes. `sessionFacts` words change in LC-01 ("Length: 3 messages") and `readerFacts` has no harness line since WD-14. |

No caller passes `said` yet, so nothing on screen changes in LC-00.

## Part 3 result

13 pictures, each beside its Today picture, in `design/audits/lc/lc-00/` (`*-today-vs-said.jpg`: Today on the left, `?said=1` on the right). `check-output.txt` has the outlines and the count of each reference line on the live page. Of the reference's red lines, those marked "Outlined" are outlined; "Gone" lines no longer exist; "Pending" lines are real repeats the check does not outline yet. This is short of the prompt's "every red outline": see `Differences from the prompt`.

Extra outlines the check finds that the reference does not outline: `lastUsed` in `c1-inputs` (the check below the fold in the same fixture, a real repeat the picture crops) and `lastUsed` on the Map views (`p1-map`, `p2-map`). On the Map the tile provides `sinceShown` the same way the List does, but whether the map tile draws the "since" line at that width is not checked here; R2 says "Last used" stays if it does not. LC-07 decides, and this is listed under `Questions`.
