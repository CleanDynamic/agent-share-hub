# TR-02 plan

Checked on `claude/jolly-gates-pxdl42` at `5849a62` (main, TR-01 merged). It follows TR-00 items 1 to 4 (`tr-00-before.md`).

## Assumptions

- The session runs on the environment's branch `claude/jolly-gates-pxdl42`, not `tr-02-one-home`.
- Commands and text are drawn as pieces inside their step from this prompt on. Their windows are TR-05's and TR-06's, their full card TR-03's.
- Where a step already numbers its own parts (an agent's instructions and prompts, a team's agents), those keep `n.1` and on. What the agent or team made is numbered after them.

## Code paths that number a made piece as a step

| Path | What it did |
| --- | --- |
| `graph.ts` `buildStepsBare` | Numbers every top-level step tile. A made File tile (`step: true` and `made_by`) and code with no `made_by` both took a number. Made code was already left out (`sitsOffSteps`). |
| `graph.ts` `numberedSteps` | The same for flat rows, but it also numbered a file attached to a prompt, which the List did not. |
| `stepGroups.ts` `stepGroupsOf` | A made File tile was also an output of its maker, so it had two numbers: "3" and "2.2". |
| `stepGroups.ts` `nestedNumberOf` | Numbered nested rows on its own, from n.2, for cards, posts and the attach picker. |
| `stepGroups.ts` `outputsOfFiles` | Numbered outputs from the page's file list, so a plan or a command before a file was skipped. |
| `BuildList.tsx` `attachmentNumber`, `commentPieces.ts`, `useThis.ts`, `PostPage.tsx`, `SandboxPage.tsx` (Add code) | Each worked out n.2 and on by itself. |

## Which record says a prompt wrote old code

Read in `makersOf` (`graph.ts`), never stored:

- `payload.made_by`: the step it names.
- Nested in a step (commands and text only): that step.
- Code with no `made_by`, directly after a prompt in the same session: that prompt, when the code's transcript turn is the reply to the prompt's turn (`source_ref.session_id` the same and `source_ref.index` one more), or when its "What did you ask?" (`payload.ask`) is the prompt's own words.
- Anything else stays where it was. Another step between the two ends the search.

`codeReader.ts`, `codeInside.ts` and `codeVersions.ts` hold no other record of the prompt: they read `made_by`, `parent_id` and `based_on`.

## Places that show or store a step count

| Place | Before | After |
| --- | --- | --- |
| Build page heading (`readerSteps.ts` `buildCounts`) | Its own `steps.length` | The one count |
| Session head (`BuildList.tsx`, `SessionHead.tsx`) | `run.steps.length` and its own sum of outputs | The one count |
| Stored `builds.step_count` (`buildCounts.ts`), read by the Builds table, its filter, cards and profiles | `steps.length` | The one count; stored numbers recounted, below |
| Post attachments of a session (`postRefs.ts` `countTiles`) | Every tile, nested ones too | The one count |
| Post cards (`postCardModel.ts` `tilesOf`) | Its own count of rows | The one count |
| Composer line and Clear the build (`SandboxPage.tsx`, `useBuildActions.tsx`) | `steps.length`; every tile but files | The one count |
| Compare (`compare.ts`) | `steps.length` | The one count |
| Rebuild cards (`BuildPage.tsx`) | Every node of the card | The stored count |
| Import destination (`imports.ts` `listClaimTargets`) | Rows of `build_events` | The stored count |

Classification (`src/lib/classify/derive.ts`) reads tiles and counts no steps. Nothing to change.

## Stored counts

`builds.step_count` is stored, so there is a migration: `supabase/migrations/20270105120000_tr02_step_counts.sql`. It clears the count of the builds whose number could have changed, and the existing admin backfill counts them again with the app's own function. Written, not applied.

## Links to a made file

A step that uses a made file stores `{ kind: "output", node_id: <the file> }`. The file is no longer a step, so `buildStepsBare` reads that link as `{ kind: "file" }` (`withMadeLinks`); the stored link stays.

## Plan

- Part 1: `makersOf`, `placementOf`, the List's pieces -> `src/lib/build/makers.test.ts`, `placement.test.ts`.
- Part 2: `stepGroups.ts`, `lightRows.ts`, the place lines -> `stepGroups.test.ts`, `windowPlace` tests.
- Part 3: `stepAndOutputCounts.ts`, the migration -> `stepAndOutputCounts.test.ts`.
- Part 4: fixtures, the walk's TR-02 step, contact sheets -> `npx playwright test e2e/tile-rule`, `design/audits/tr/tr-02-shots.cjs`.
