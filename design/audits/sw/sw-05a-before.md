# SW-05a · before

## Status: stopped at Part 0

SW-05a's order says it runs after PR #579 ("SW-05 setup and built parts") has merged, and before SW-06. On 2026-12-09 PR #579 is still open: its head is `3d2af59`, and `origin/main` is still `0e5fc36`. Every part of SW-05a changes code that #579 adds: `placement.ts`, `pieceLabel`, `BuiltPieces.tsx`, `SetupRow` and `isSetupRepoNode`. The house rule says that if a prompt this one relies on has not merged, it stops at Part 0 and says which. So this file is the only change, and it is the plan for when #579 has landed.

## Assumptions (what Part 0 found, on #579's branch)

### The drop that sends a tile with a step, and its Undo

- On the List, `src/pages/site/compose/useBuildSorting.ts` handles a drop with `send` (around line 387). A drop onto a step calls `base.onNest(id, parentId, MAX)`. The commit for `nested` calls `base.onNest` too.
- The keyboard move path is the same hook. It uses `coordinateGetter` with ArrowUp and ArrowDown (line ~781), and `keyboardAt`. It has no menu today: a keyboard drop onto a step sends the tile with that step straight away.
- In `SandboxPage.tsx`, `onNest` reaches `prompts.nest` (around lines 1523 and 2788). That call is wrapped by `asStep` / `track`, which gives the one-edit Undo and its announcement.
- The List has no drop menu today. The new menu is anchored to the dropped tile, using `MenuContent` and `menuItem`, as the prompt allows.

### The window each setup kind opens today

- Instructions, skill, server and rule have no window of their own anywhere.
- In the composer, setup items are rows in `DetailsPanel` (its `SetupRow` interface, line 177) and in `SessionDialog`. Both open the whole Setup.
- On the build page, `PartWindow` shows only "Setup · n items" (from `setupCounts`, `BuildSteps.tsx:742` and `PieceView.tsx:98`).
- SW-05's `onOpenSetupItem` opens a repository's own tile window, and opens the whole Setup for every other kind.
- So for Part 4, every setup kind except a repository needs an edit window in the composer. The prompt says a kind with no window anywhere gets CS-04's read-only window built from its payload. Here that is all four kinds, on the build page as well as in the composer, and the report will say so. A new edit window per kind would be a premise the prompt does not give.

### Where `pieceLabel` is read, and where it still isn't

- It is read in `src/lib/build/placement.ts`, where it is defined, in `src/lib/notifications/stepNumbers.ts` (`stepNameOf`) and in tests.
- It is not read yet in these places:
  - `serialiseChangeSet` (`src/lib/build/rebuild.ts:1004`), whose Δ lines still name pieces by title or "Step n";
  - Line up steps (`src/pages/site/openbuilds/postModel.ts`, `comparedOf` at line 359). These rows come from `numberedSteps`, and they pair tiles by kind in order, as `matchNodes` does (`rebuild.ts:378`);
  - the attach picker (`attachLabels.ts`);
  - `portable.ts`.

### Other premises

- **Map:** MV prompts exist in `design/prompts/mv-series`, but no MV code is in `src`. The map for Part 2 is therefore `MapCanvas.tsx`, the map main draws today.
- **SW-04a's leave choice:** SW-04a stores it as `payload.unplaced === true`, at `graph.ts` around lines 226 and 1111. The leave path deletes it around line 1411. A model-context repository uses the same flag.
- **Trigger:** SW-05 reads `payload.trigger` as a string, in `graph.ts` `stepFor`. Under the answer to #579's question 2 it must become `payload.trigger.event`, and a `payload.trigger` with no `event` is not a trigger.

## Plan (one line per part)

- **Answers to #579's questions:**
  - `placementOf` puts a top-level model-context repository off the numbered steps, unless `payload.unplaced` says to leave it as its own step.
  - The composer adds it to "Not sent with a step", with "Send with Step n" and "Leave as its own step".
  - The build page shows an unanswered one with the session's setup, labelled by its Usage.
  - `stepFor` reads `payload.trigger.event`.
- **Part 1:**
  - `useBuildSorting` holds a drop onto a step as pending, and opens a `MenuContent` at the dropped tile with three choices: "Send with Step n", "Add to Session n setup" (setup-capable kinds only, written to `payload.setup`) and "Its own step".
  - Enter or a click commits the choice through one `asStep` edit, with its announcement. Escape puts the tile back.
  - The keyboard drop opens the same menu.
- **Part 2:** `MapCanvas` draws `builtBySession` as unnumbered compact tiles after each session's last step, with no lines to them. Clicking a tile picks it; clicking "Made by Step n" picks that step.
- **Part 3:**
  - `serialiseChangeSet` names pieces with `pieceLabel`. Stored Δ lines keep their words.
  - In `comparedOf`, setup items go first in each session and built pieces go after its steps, paired through `matchNodes`, with an empty cell where a piece has no partner.
- **Part 4:**
  - A setup name opens CS-04's read-only window, built from the item's payload, with "Session n setup" in its place line.
  - On the row, Edit opens the whole Setup, for the builder only. Back returns to the session.
- **Part 5:**
  - `STEP_KIND_COPY` gains "Started by an event" and "What started it".
  - The Prompt edit window gains the folded line. It writes `payload.trigger.event`, or removes `payload.trigger` when the field is cleared.
- **Part 6:**
  - `npm test`, tsc and lint on the changed files. The baseline on main is 20 failing tests and 1456 lint problems.
  - Pictures go in `design/audits/sw/sw-05a/` at 1440, 900 and 390, in both themes.
