# SW-11a before: assumptions and plan

Written after the PR checks of Part 0 (not before them: the checks decided the plan, so the plan could not be written first).

## What the open PRs held

| PR | What it is | On main? | Carried here |
| --- | --- | --- | --- |
| #578 (SW-04a) | Add a session from an export, the groups the review draws | Every content commit is on main. Only `3a1ec6a87`, an edit to the plan note `sw-04a-before.md`, is not | Nothing to carry. Miles closes the PR |
| #584 (SW-07a) | Team agent changes each answer on its own; "no run on screen"; groups.spec follows the repository onto the setup line | None of its six commits were on main | All six, cherry-picked with `-x`, in order |
| SW-03a (#574, 8 commits) and SW-03b (#575, 5 commits) | Group suggestions, the rebuild marks in the List, the dev page fixes | Not on main. Both were merged into SW-03's branch, not into main, and #578's base is a stacked branch too | All thirteen, cherry-picked in order after SW-07a, because Part 1 items 2 and 5 stand on them |

The stacked-PR trap: a PR merged into another PR's branch is "merged" on GitHub and absent from main. Three PRs of this series sit in that state.

## Assumptions

1. The word table in `sw-07a-before.md` (table B), plus the five rows the prompt adds, is the whole word change. A reader's text keeps "Run" only where it is a command someone types, and each such place is an exception listed by exact string (`src/lib/build/noRunWords.ts`).
2. "n steps" on the build page counts top-level steps (what `numberedSteps` numbers), so a prompt that came with a file is one step, not two.
3. A reply suggestion is the comment suggestion with a different place to post, so it uses the comment box's own component (`WorkBox`), not a copy.
4. The session note is written by the builder for readers. Its help text does not call it private, so it is shown, as the last section of the session window, headed "Note".
5. A rebuild draft can open in the current composer only when that composer has what the legacy one has for a rebuild: the note, the "no changes" and "note required" gate, and the reply to the comment the rebuild answers. This is checked, not assumed (see Plan, item 5).
6. A page that scrolls sideways has a widest element. The fix is at that element. Never `overflow-x: hidden` on the page.
7. The fake database (`e2e/a11y/fakeDb.ts`) answers filters `eq`, `neq`, `in`, `is`, `not.is`. It does not answer edge functions or `cs`/`ov`. Flows that need those get the smallest answer added to the fake, and the PR says what.

## Plan

| Part | Work | Check |
| --- | --- | --- |
| 0 | Carry the missing commits (above), then the word sweep | `noRunWords.test.ts`, `e2e/sw/no-run-words.spec.ts`, the whole unit suite |
| 1.1 | `BUILD_COUNT_COPY`, `buildCounts` counts top-level steps | `readerSteps.test.ts` |
| 1.2 | `ReplyBox` draws `WorkBox` and posts as a comment suggestion does; `SuggestionEditor` is deleted | `ReplyBox.test.tsx` (group take-out) |
| 1.3 | `tileSections` gains the last SESSION section "Note" | `tileSections.test.ts` |
| 1.4 | The agent's `system_prompt` is its own tile in Line up steps, paired by `placeTiles` | `postModel.test.ts` |
| 1.5 | The rebuild draft opens in the current composer with CS-09's marks | The marks and the removed list are wired. Routing stays on the legacy composer: see the PR |
| 2 | Find the widest element of each SW dev page at 1440, 1180, 900 and 390 | `e2e/sw/no-sideways.spec.ts` |
| 3 | Four flows on the in-memory database | `e2e/sw/flows.spec.ts` at 1440 and 390 |
| 4 | Lint on this branch and on main, `audit:design`, the e2e suite, `groups.spec.ts` five times | Tables in the PR |
| 5 | `failing-on-main.md` | Written from what fails on a clean checkout of main |
| 6 | The pictures and the report | `design/audits/sw/sw-11a/` |

## What could go wrong, and what was done about it

- Carrying thirteen commits that touch `SandboxView.tsx`, `useComposePrompts.ts` and `postModel.ts` conflicts. Each conflict was resolved by keeping both sides' intent and the tests of both.
- The word sweep, applied with the prefer-ours strategy over 154 files, can leave a test that names a word that is gone. Four were found by the suite and fixed.
- Item 5 moves a route. A route change that loses a gate is worse than no change, so the route is the last thing changed, and only if the gate is there.
