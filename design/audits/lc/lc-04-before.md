# LC-04 before: tiles say each thing once

Branch `claude/inspiring-heisenberg-oax6ak` (the session's branch, in place of `lc-04-tile-repeats`), from `main` with LC-00 to LC-03 merged.

## Every repeat, where it lives, and what decides it

Each removal reads `useSaidAbove()` in a component or `said` in a pure function (R1). None reads a page name. Where its fact is not provided, the line stays (R2).

| Repeat | Drawn by | Fact (`SaidAbove`) | Who provides it | LC-04 |
| --- | --- | --- | --- | --- |
| "Generated with Claude Code" on a code artefact | `renderers/artefact.tsx` | `harness` (and `model`) | the session's own `SaidAboveProvider` (`saidBySession`) | dropped when the harness is the same; a different harness keeps "Generated with Cursor"; a model is dropped when it repeats the session's model |
| "Last used 6 Oct 2026" in a check's footer | `tileLines.ts` `footerFactsOf`, `BuildList.tsx` `TileFoot` | `sinceShown` | `CheckCard`, only when it draws the status line with its run date | "3 test cases · Last used 6 Oct 2026" becomes "3 test cases" in the List and the map visualiser; the build page Map tile, which draws no status line, keeps it |
| "CSS · 8 lines" | `codeReader.ts` `codeViewOf` (`line` and the new `lineInFull`), `CodeReader.tsx` | `codeShownInFull` | `CodeReader`, when the window shows the code whole (shared, not a diff) | the window drops the count; the tile keeps it (WD-14 shows no code on the tile, so the count is the only size it has) |
| "What it built" (Response) box row | `BuildList.tsx` `BoxRows` | `responseShown` | `StepCard`, around its header, when the step has a reply | the row goes; the Response line already shows the words |
| "MCP server" under "Tool · MCP server" | `tileBodies.tsx` `ToolTileBody` | `kindLine` (new) | `PlainCard`, from the tile's type line | dropped when the type line already names it after its first part |
| An agent's own text under its 3.1 Instructions | `BuildList.tsx` `ContainerCard` | `instructionsShown` (new) | `ContainerCard`, when it lists its inside (not a team) | the agent's instructions line goes when 3.1 shows the same words (white space and case ignored) |
| "1 prompt" in an agent's footer | `tileLines.ts` `footerFactsOf` | `promptsListed` (new) | `ContainerCard`, around its footer, when its prompts are listed | dropped; a folded agent keeps it |
| "Add a prompt to this agent" | | | | LC-01 already made it "Add a prompt" |

## Titles

- `untitledName(step)` is in `graph.ts` beside `promptTitleOf`, with `isUntitled(step)` and `untitledWords(step)`. A prompt is untitled when it has no stored title, no summary and no trigger, and has words. The name is `Step 4 · "first eight words…"`, the "…" only when cut. `promptTitleOf` and the stored default title do not change.
- Inside its tile (List, composer, map tiles that show the text) an untitled prompt draws no title element. Its ⋯ menu is named `Step 4 · "first words…" options`.
- Where the number is already in a badge beside it (a map tile with its text folded, Details' Inputs and Outputs rows), the name is the quoted words alone, at `--text2` with `data-default-title`.
- Tags and window Inputs and Outputs use `outputNameOf`, which is now `untitledName`.
- Notifications and comment quotes name a piece as "Step 4" only, so they had nothing to change.
- A session of one step whose title equals the session's title draws no step title. `saidBySession(head, steps)` passes `sessionSteps`, and `MomentMap` passes the count of its box's tiles, so it holds in the List and on the build page Map.

## Show less and spacing

- `BuildSteps` keeps `expandedAll` (set by Expand all, cleared by Collapse all) and passes `all` to `StepsFullContext` while every step is open. `ShowAll` then draws no button, only a hidden `data-shown-full` marker so the tile still reads as shown in full. Turning Expand all off, or collapsing a session, brings each open step's own toggle back.
- `TileFooter` draws its facts only when there are facts. Its extra or link takes `margin-left: auto`, so "Open code", "Open check" and "Open tool" stay at the right of their row with nothing on the left. No wrapper kept a fixed `min-height` once its line went: the footer's own 24px row is the button's.

## Decisions taken

- Decisions 4, 5 and 6 are followed as the README sets them out; they were not re-asked in this session.
- Where a badge already gives the number (map tile headings, Details rows), the untitled name drops "Step n ·" and keeps the quoted words, so the number is not said twice. On the map visualiser the badge is a moment number, not the step's, so "Step n" there would be wrong.
- Find (`OutputProse`) now marks matches in a prompt's plain text, so an untitled prompt is found by its words.

## Part 4 notes

Pictures in `design/audits/lc/lc-04/`: `c2-untitled`, `b1-step`, `b1b-steps`, `p1-map` and `m2-mv`, each at 1440, 1180, 900 and 390, in Dusk and Exhibition.

- `c2-untitled` is filmed on the bakery sandbox (`sandbox?build=bakery`), whose Step 2 has no title. The `wd` demo's rename writes nothing, so its Step 2 cannot be made untitled there.
- `b1-step`'s Proposed picture draws the code on the tile; today's tile has no code since WD-14, so its "CSS · 8 lines" stays (R2).
- At 390 the composer dev page is wider than the screen, nav included; that is the page's shell, not LC-04's tiles.
