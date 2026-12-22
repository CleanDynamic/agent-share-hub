# TR-02 plan

Checked on `claude/practical-dirac-a53uuw` at `origin/main` (22 December 2026, TR-01 merged).

## Assumptions

- `buildSteps(tree)` (`src/lib/build/graph.ts`) is the one place a step gets its number, and every screen reads its steps from it. Moving a made piece inside its step there moves it everywhere.
- What a step made is in `made_by` (README, stored shapes). Nothing stores an output's number, so no node changes.
- The session runs on the environment's branch, not `tr-02-one-home`.

## Plan

- Part 1: `outputMakersOf(tree)` says which step made each piece; `buildSteps` puts the piece in that step's `made`, in the recorded order, and `placementOf` answers `{ sits: "output", step }` -> verified by: `placement.test.ts`, `codeWhereItSits.test.ts`, `tr02.test.ts`.
- Part 2: a step is `n`, its pieces `n.1`, `n.2`, what was sent first, then what it made -> verified by: `stepGroups.test.ts`, `windowPlace.test.ts`, `tr02.test.ts`.
- Part 3: `stepAndOutputCounts(tree)` and `countsOfSteps(steps)` in `stepGroups.ts` are the one count -> verified by: `tr02.test.ts`, which reads every place below.
- Part 4: the walk's TR-02 step, and pictures at 1440, 1180, 900 and 390 -> verified by: `npx playwright test e2e/tile-rule`, `design/audits/tr/tr-04-shots.cjs` (one set, taken after TR-04, for TR-02 to TR-04).

## What numbered a made piece as a step

| Where | What it did |
| --- | --- |
| `graph.ts` `buildSteps`, `numberedSteps` | A made file with `step: true` was a top-level step with a number, and also "n.2 · Output" in its maker. |
| `graph.ts` `madeCodeSteps`, `view.madeCode` | Made code was kept in a list of its own beside the steps. |
| `stepGroups.ts` `groupOutputs`, `outputsOfBuild` | Numbered the outputs a second time from the build's files. |
| `stepGroups.ts` `nestedNumberOf`, read by `attachLabels.ts`, `postCardModel.ts`, `postModel.ts` | Numbered pieces from rows, a third way, with no made pieces. |
| `mapMoments.ts` `placeSteps` | Took made pieces out of the steps again, by `made_by`. |
| `readerSteps.ts`, `commentPieces.ts`, `stepViewer.ts` | Each joined outputs to steps from `made_by`. |

## Where a step count shows or is stored

| Place | Read before | Reads now |
| --- | --- | --- |
| `builds.step_count` (`buildCounts.ts`), the Builds table, its filter, the topic pages | `steps.length` | `countsOfSteps` |
| Build page facts line, build card on the page (`BuildPage.tsx`) | `steps.length`; the rebuild card counted **every node** | `countsOfSteps`, `stepAndOutputCountsOfRows` |
| Session head (`SessionHead.tsx`) | `run.steps.length`, outputs from files | `countsOfSteps` |
| Composer Build line and phone line (`SandboxPage.tsx`) | `steps.length` | `countsOfSteps` |
| Clear build (`useBuildActions.tsx`) | every tile that is not a file | `countsOfSteps` |
| Post references (`postRefs.ts`) | every tile, nested ones too | `countsOfSteps` |
| Compare (`compare.ts`) | `steps.length` | `countsOfSteps` |
| Saved piece, "Show 12 steps" (`pieceSlice.ts`) | every tile, nested ones too | `countsOfSteps` |
| Feed card and post tiles (`postCardModel.ts`) | `numberedSteps` | `numberedSteps`, which leaves out what a step made |
| Removing a step: "and its 3 steps" (`componentMenus.ts`) | pieces, called steps | "and its 3 pieces" |

Counts are stored, so `20270109120000_tr02_recount_steps.sql` is written. It clears the count of the builds that change, and the admin's count page counts them again.

Classification facts that read a step count: none. `src/lib/classify` reads kinds, models and tools; the checks that ask "has it any step" (`publishChecklist`, `classify/readBuild`) ask for one or more, which this does not change.

## Old builds

A piece with no `made_by` is read as a prompt's output only when it is code, directly after that prompt in the same session, and its own payload answers "Changed after the AI wrote it?" with anything but "Not sure". Anything else stays a step, as today. Never across a step boundary.

## Done

- Everything a step made sits inside it, numbered `n.1`, `n.2`, after what was sent with it. The CLI build reads 9 sessions, 17 steps; Session 3 reads "3 steps · 7 outputs".
- One count (`countsOfSteps`, `stepAndOutputCounts`) behind every place in the table above.
- Migration `20270109120000_tr02_recount_steps.sql` written, not applied.

## Differences

| Difference | Where it goes |
| --- | --- |
| The newsletter build has 9 numbered steps; the reference README says 7. The two extra are a tool (Podcast RSS feed) and a system prompt (The newsletter's voice), each a card of its own with a number. | For Miles |
| Between applying the migration and running the count on the admin page, the affected builds show no step count and leave the "steps" filter. | For Miles |
| Pictures were taken once, after TR-04, not after each prompt. | here |

## For Miles

- Should a tool and a system prompt that sit between steps keep a number? If not, the newsletter reads 7 steps as the README says.
- Apply the migration and run the count straight after it, at a quiet time.
