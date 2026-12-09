# SW-05 plan

## Assumptions (checked at `0e5fc36` on main, 9 December 2026)

- SW-02 has merged (PR #570), and SW-03, SW-04 and SW-04a after it (`0e5fc36` is the merge of PR #577).
- Setup items are top-level nodes with `payload.setup = { session, kind }` (`setup.ts`), kinds instructions, skill, server, rule, workflow, plugin. They take no number (`isSetupNode` in `graph.ts`). There is no setup kind for a repository.
- `SessionHead.tsx` today shows "Setup 2" as a text button that selects the session and scrolls Details to its Setup (`onOpenSetup`). The facts line ("Reasoning effort: high") is drawn under the head by `SessionLines` in `BuildList.tsx`, not by the head.
- `SetupPromptWindow.tsx` is **not** a setup item's window: it is SV-28's "Show setup prompt" of an agent or team. A setup item has no window of its own: in the composer it is a row of the session's Setup (Details and `SessionDialog`); on the build page it is listed in the session's window. So a name in the Setup row opens the session's setup (composer) or the session's window (build page); a repository placed as setup opens its own tile window in the composer.
- A repository's Usage is a list (`payload.usage`, `REPO_USAGES`: dependency, copied, docs, tool, context, fork). A step cannot name a repository through `uses` (`UseKind` is output, file or tool), so the only way a step "names" a repository is by holding it (nesting, the one stored move).
- `payload.made_by` is read by `madeByOf`. Its readers: `madeFilesOf` and `madeFileNamesOf` (File only), `attachmentOwners` (File only), `stepGroupsOf` (any top-level non-Result: **would make a built agent an output**), `groupCountsOfRows` (any row: **would count it**), `readerSteps.readFiles` (File only), `sourcesModel` (File only), `detailsView.fileView` (File only), `buildsMaps` (through `madeFilesOf`), `removeNodes` (through `madeFilesOf`), `useComposePrompts` (through `madeFilesOf`), `importGroups` (writes it on files).
- Flat-row readers number steps themselves with `topSteps`: `postCardModel` (feed strip), `postModel` (posts, Line up steps), `attachLabels` (the attach picker). Their rows carry `made_by` only from `cardWork`, and no Usage.
- Where the screen names the instruction by harness: none found. `BACK_KIND` does not exist; `typeLineOf` says "Prompt" and `FullPromptWindow`'s place line says `KIND_NAME.prompt` for every harness. Only the constant is added.
- Drop menu: dropping a tile on a step nests it at once (`useBuildSorting`'s `send`, `onNest`); the List has no drop menu.
- Repositories with no Usage in the fixtures: 0 in `grouped.ts`, 0 in `connected.ts`; a live count needs the database (not read from here).

## Where each kind sits

| Kind | Today | After SW-05 |
| --- | --- | --- |
| Prompt | a step | a step, the group's instruction |
| Prompt with no words and `payload.trigger` | (no such shape) | a step, kind word Trigger, titled by its event |
| File, image, dataset, code, link sent with a prompt | nested tile or attachment | unchanged: sent with that step |
| File a step made | a top-level File with `made_by`, drawn as the step's output (SW-02) | unchanged |
| Repository, nested in a step | sent with that step | unchanged, whatever its Usage |
| Repository at the top, Usage only dependency, tool, docs, copied or fork, with a session | a numbered step | setup of its session: the Setup row, not numbered |
| Repository at the top, Usage includes context | a numbered step | a step (it needs a step to be sent with) |
| Repository with no Usage | a numbered step | where it is |
| Agent or team set up and used | a numbered step | unchanged |
| Agent, team, retrieval, decision with `made_by` | a numbered step | Built in this session, below the session's steps, unnumbered |
| Manual step, check | a step | unchanged |
| Setup item | the session's setup, "Setup 2" on the head | the Setup row under the facts line |
| Result | the build's result | unchanged |

## Plan

- Part 0: this file -> verified by: read against the code above.
- Part 2: `isBuiltNode`, `isSetupRepoNode`, `sitsOffSteps`, `numberedSteps` in `graph.ts`; `buildSteps` leaves both out of the numbers; `placementOf` in `src/lib/build/placement.ts`; flat-row readers number through `numberedSteps` with `made_by` and `usage` in their rows; `stepGroupsOf` and `groupCountsOfRows` read `made_by` on Files only -> verified by: `placement.test.ts` (each kind, each Usage, old builds), `stepGroups.test.ts`.
- Part 3: `builtSteps`, `builtBySession`, `readerBuilt`; `BuiltPieces.tsx` below a session's steps in `BuildList` (composer and build page), "Made by Step 3" selects that step; the build page opens a built piece's window -> verified by: `placement.test.ts`, `sw05.setupBuilt.test.tsx`.
- Part 1: `setupEntriesOf`; `SetupRow` under the facts line; the head's "Setup 2" goes when the row is drawn; the build page draws it from `readerView` -> verified by: `sw05.setupBuilt.test.tsx` (none, one, many).
- Part 4: `STEP_KIND_COPY` and `instructionWord` in `src/lib/build/stepKind.ts`; `Step.trigger`; `typeLineOf` and the window's place line read it; CONNECTIVITY.md gains Trigger -> verified by: `placement.test.ts` (each harness, trigger).
- Part 5: `pieceLabel` (moved from `stepGroups.ts` to `placement.ts`, with `sessionNumbersOf`); comment labels and the output picker (`buildPieceDirectory`), notifications (`stepNameOf`, `stepPhrase`); `pieceMenuItems(size, builder, setup)`; What you need and the setup folder list a repository once (`runtimeNeeds`'s `setupRepos`, `repositoriesFile`) -> verified by: `placement.test.ts`.
- Part 6: phone: the Setup row is one line with an ellipsis that opens a `BottomSheet` of rows; Built in this session uses the inner tile; the phone place line keeps "Prompt · Claude Code" -> verified by: pictures at 390 in both themes.
- Part 7: `?build=grouped` gains a built agent and a setup repository; pictures at 1440, 1180, 900 and 390 into `design/audits/sw/sw-05/` (`sw-05-shots.cjs`); `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`.
- Drop menu ("Send with Step 2", "Add to Session 2 setup", "Its own step"): left for a follow-up; see the report.
