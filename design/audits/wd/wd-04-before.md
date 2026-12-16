# WD-04 before

Branch: `claude/magical-rubin-rai656` (the branch the session was given, in place of `wd-04-inputs-and-outputs`). Read after WD-03 (`design/audits/wd/wd-03-before.md`), merged as #617.

## Part 0: every section that names other pieces

What each window said before, where it read from, and whether the tile's tabs (`EdgeTabs`, in `UsesTabs` on the List and `MomentMap` on the Map) already carry the same pieces.

| Section (label before) | Where it was drawn | Read from | Tabs carry it? |
| --- | --- | --- | --- |
| "Output of 2 · Prompt 2" chips under "Uses" | Prompt window (`FullPromptWindow`, `bodyFacts`) | `step.uses` of kind output, labelled with the maker's number | Yes: a top tab named for the maker, "Step 2" on point. The window read the same uses by its own code |
| "Used by" chips | Prompt window | `all.filter(... uses ... step.id)` in `bodyFacts` | Yes: the bottom tabs, "Used in Steps n" (`UsesTabs`' `users` loop). Written twice |
| "Uses" (`UsesBlock`), "Makes" (`MakesBlock`), "Used by" / "Goes into" (`GoesBlock`) | Every builder window (`TileEditDialog`, `PromptEdits` in `editKit.tsx`) | `view.uses`, `view.makes`, `view.goesInto`, `view.usedBy` from `detailsModel.ts` | Uses and Used by: yes. Makes: the files a step makes are the bottom tab only once a step takes them in; one nobody takes in was no tab, only the "Output" tile under the step |
| "Output of n" as the label of an input row and of an option in "Add input" | `inputRows`, `inputOptions` in `detailsModel.ts`, 8 windows (audit B-02) | The same uses | Yes, same pieces |
| "Uses", "Makes", "Used by" sections | Details panel (`tileSections.ts`: `USES`, `MAKES`, `GOES`, and `usedBy` for a file and a tool), every kind | The same views | As above |
| "Sent with it" / "Test cases" (`SentWithSection`, `PartWindow.tsx`) | Prompt window (builder and reader), `PartWindow` | `step.sentWith` | No. A tile sent with a prompt is a tile in the group, not a file passed between steps, so no tab carried it. Added to `stepEdgesOf` (Part 1): a tab on the prompt's top edge and a row in Inputs |
| "Part of Step n" (`PartOfSection`) | Prompt window, `PartWindow` | `step.inside` | No tab, and Inputs does not say it either (a nested tile's inputs are its own). **Kept** |
| "Attached" (`AttachedSection`) | Prompt window, builder | `step.attachments` | No, on purpose: MV-03 gives an attachment no tab because the prompt's strip of files and pictures already draws it (`tabOfUse`, test "gives an attachment of the step no tab"). It is the builder's control to add, order, note and edit them, not a list of pieces. **Renamed "Files and pictures"; the word Attached goes** |
| "Uses" / "Used in" as the tab groups' accessible names | `MOMENT_MAP_COPY.uses`, `usedIn` | | Now "Inputs" and "Outputs" |
| "Used by" next to the Result pill | `GoesInto` on the List's tiles | | Now "Outputs" |
| "Output of this prompt" (the result dialog's subtitle) | `AddResultDialog` | | Now "What this prompt gave" |
| `usedBy` in `readerSteps.ts` | The build page's reader model (what a step's tile says it goes into) | | Not a window section; left. It is not a label |

The two places that built tabs: the List's `UsesTabs` (from `tabOfUse` and `takenOrderOf`) and the Map's `handoffOf` (from placement). The Map builds its own from the moment order (its numbers are moments, not step numbers), and was not changed: it draws with the same `EdgeTabs`, with the same keys (`u-<id>`, `m-<id>`) and the same colour rule, and the Map shows no window rows of its own. Listed under Differences.

## Plan

- Part 1: `src/lib/build/stepEdges.ts`, `stepEdgesOf(step, ctx, made)`: the rows of a step's top and bottom tabs; `topTabsOf` and `bottomTabsOf` draw them as `EdgeTab`s. The List's `UsesTabs` reads it; the windows read it -> verified by `src/components/build/EdgeSections.test.tsx`.
- Part 2: `EdgeSections.tsx` (`InputsSection`, `OutputsSection`, a row = the tab at 20px high and 12px mono, then `1.2 · Dataset`); prompt window, `PartWindow` and the builder windows draw them; Details reads `Inputs` and `Outputs` (`tileSections.ts`); the words leave -> verified by the same test ("no window says Output of, Uses, Used by, Makes or Goes into") and `tileSections.match.test.tsx`.
- Part 3: `edgeLink.ts`: a row and its tab outline each other with `focusRing` -> verified by the test of that name.
- Part 4: pictures in `design/audits/wd/wd-04/`, A-06, A-12, A-13 below.

## Part 4: pictures and checks

`design/audits/wd/wd-04/`: `<step1|dataset>-<tile|window>-<dusk|exhibition>-<1440|1180|900|390>.png` and `compare-*.jpg` (tile, window, and for Step 1 in Dusk `proposed/prompt-reader-with-tile.png`). Filmed by `e2e/wd/film-edges.spec.ts`. The tile's three top tabs (tickets.csv, owner/support-bot, categories.png) and bottom tab (routing-plan.md) are the window's Inputs · 3 and Outputs · 1, in the same order and colours.

| Check | Result |
| --- | --- |
| A-06 body order | Holds for the prompt window (Inputs, content, Outputs, then Model and settings) and for Details' prompt order. Partly for the edit windows of other kinds: Inputs and Outputs still follow the kind's fields (their order is WD-07 and later) |
| A-12 heading grammar | Holds: "Inputs · n" and "Outputs · n", at most one action on the right (Add an input) |
| A-13 relation rows | Holds: the tab, then `1.2 · Dataset`; a reader's row opens the piece |

## Differences from the prompt

- The Map still builds its tabs in `handoffOf` (its numbers are moments); only the List and the windows read `stepEdgesOf`.
- Attachments get no tab and no row (MV-03 decision); their section is renamed "Files and pictures".
- Reader rows show a chevron only where the page gives the window `onGo`; the dev fixture gives none.
- Failing before and after: `readerSessions`, `TileOptions`, `wholeTile`, `sessionNumbers`, `typeSize`, `components/compose` and `src/test` suites.
