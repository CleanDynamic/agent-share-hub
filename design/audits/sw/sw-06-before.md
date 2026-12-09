# SW-06 plan

## Assumptions (checked at `e04ff0e` on main, 9 December 2026)

- SW-01 has merged (PR #569 and on): the session holds `approval_mode` (`SessionExtras` in `lib/build/sessionFacts.ts`), and the session window draws it with `approvalWithHarness` (`lib/build/harnessMap.ts`). SW-05 and SW-05a have merged too (`e04ff0e`).
- The session window is `SessionDialog` (`pages/site/compose/SessionDialog.tsx`), opened by `TileEditDialog` for a session, by `Ca28Demo` (`?window=session`) and by `ConnectedGrouped`'s `WindowsShot`. Every write is held in a `WriteBuffer` (`editBuffer.ts`) through `bufferedHandlers` and run by Save as one step of the build's history; Cancel and Escape drop it.
- The session window today, every field, its stored key, required or not, and the handler it calls:

| Field | Stored key (`making.sessions_meta[key]` unless said) | Required | Handler |
| --- | --- | --- | --- |
| Harness | `tool` | no | `onSessionMeta(key, { tool })` for a session made here, `onSessionTool(key, tool)` when the client names none; read-only otherwise |
| Model | `model` | no | none: read-only today |
| Approvals | `approval_mode` | no | `onSessionExtras` |
| Date | `date` | no | `onSessionMeta(key, { date })`, made here only |
| Worked until (condition, at most, outcome, reached in, measurable target) | `goal` (`SessionGoal`) | no | `onSessionGoal(key, goal \| null)` |
| Model ID | `model_id` | no | `onSessionExtras` |
| Reasoning effort | `effort` | no | `onSessionExtras` |
| Where it ran, isolation, could install packages | `environment`, `isolation`, `can_install` | no | `onSessionExtras` |
| Access | `access` | no | `onSessionExtras` |
| What it cost (and Show readers) | `cost`, `currency`, `showCost` | no | `onSessionExtras` |
| How long it ran | `ms` | no | `onSessionExtras` |
| Tokens used | `tokens` | no | `onSessionExtras` |
| Trace link | `traceUrl` | no | `onSessionExtras` |
| Messages, compactions | `messages`, `compactions` | no | `onSessionExtras` |
| Output links | `outputs`, `showOutputs` | no | `onSessionExtras` |
| Human review | `review` | no | `onSessionExtras` |
| Method | `background` | no | `onSessionExtras` |
| Started with | `startedWith` | no | `onSessionExtras` |
| Own copy of the code | `ownCopy` | no | `onSessionExtras` |
| Ran alongside | `parallelWith` | no | `onSessionTogether(key, keys)` |
| Setup | setup item nodes (`payload.setup`) | no | `onNotShared(id)`, `onAddToSetup(key)` (opens the file picker at once), `onAddPlugin(key, plugin)` |
| Prompts shared | the steps themselves | no | `onToggleSessionPrompt(view, row, on)` |

- `harnessMap.ts` holds no surfaces: no entry names more than one place a harness runs, so question 1 asks the harness alone. It holds no word on effort either, so question 2 always offers effort (Skip leaves it Not recorded).
- A session has no sandbox key. `SANDBOX_LABEL` is an agent's (`agentFields.ts`). Question 3 asks environment, then isolation and "Could install packages", the two shown once an environment is given. No new key, so no migration.
- The session's model cannot be changed in its window today (no handler). Question 2 shows it as it is, then Model ID and effort.
- "Plan or access route" is not a session field today. Nothing to place.
- Approvals with the harness's name: `approvalWithHarness` ("Asks before risky actions · Claude Code calls this acceptEdits", SW-01's label, kept). The harness's note is `approvalNotes[mode]`.
- The bar: `ImportProgress` in `ImportingPieces.tsx`, a 4 tall track on `--hairline`, fill `--text2`, radius 2. Its style moves into `modalRecipes.tsx` so both read one recipe (`lookRules` holds a modal file to the recipes).
- The phone sheet: `FullPromptWindow`'s step sheet (fixed, 59 below the top, ends at the keyboard, `--module`, radius at the top). Its style moves into `modalRecipes.tsx` as one recipe both windows read.
- Readers: `PartWindow`'s `SessionBody` draws the facts line (harness, model, date), the trace link, effort, approvals and a setup count, then the steps. It does not draw where it worked, the goal, or time, tokens and cost.
- An imported session has no `editable` (only one made here does). That is how the window tells "came from an import".
- Tests that drive `SessionDialog` field by field: `SessionDialog.test.tsx`, `facts.ui`, `setup.ui`, `together.ui`, `goal.ui`, `started.ui`, `ux02.p11` and `sv27.harness`. They move to the progression's screens; the payloads they expect do not change.
- The session runs on branch `claude/tender-franklin-gmm54n` (the environment's branch), not `sw-06-progression`.

## Plan

- Part 0: this file -> verified by: read against the code above.
- Part 1: `progressionModel.ts` (questions, which are shown, next and previous, the start screen, the review's rows, the counter) and `ProgressionWindow.tsx` (head, bar, body that keeps its tallest height, footer with Back or Cancel, Skip, Next or Review, the review with Edit, Save, Escape's inline Discard your answers?, Enter as Next, focus and the live region); the bar and the step sheet as recipes in `modalRecipes.tsx` -> verified by: `progressionModel.test.ts`, `ProgressionWindow.test.tsx`.
- Part 2: `SessionDialog` on `ProgressionWindow`: seven questions in the prompt's order, More detail on the review with the rest, same keys and handlers; Skip puts that screen's writes back -> verified by: `SessionDialog.test.tsx` (same payload as before for the same answers, Skip stores nothing, an imported session opens on the review, Escape with and without changes) and the field tests moved to their screens.
- Part 3: the phone: the step sheet, the bar under the question, the footer pinned above the keyboard with 44 touch areas, no swipe -> verified by: screenshots at 390 in both themes, the goal question with the keyboard open.
- Part 4: the build page's session window draws each filled fact as a section in the progression's order (harness and model, effort, where it worked, approvals, setup, goal, time, tokens and cost); nothing about questions -> verified by: `PartWindow` session test.
- Part 5: Playwright: the session progression by keyboard only, and one answer edited from the review; dev page `?window=session&question=<id>`; pictures at 1440 and 390 in both themes, and the reader window at 1180 and 900, into `design/audits/sw/sw-06/`; `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`.
