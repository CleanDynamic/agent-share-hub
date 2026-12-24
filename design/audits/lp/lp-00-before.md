# LP-00 plan

Checked on `claude/nice-planck-6x4xwz` at `b8d4b6d4` (main, December 2026, TR-12 merged). Where the code differs from the prompt or the reference, the code is followed and the difference is listed at the end.

## Assumptions

- AG-08 and TR-10 have merged: `src/lib/build/teamLinks.ts`, `src/pages/site/compose/TeamTogether.tsx`, `src/pages/site/compose/insideTarget.ts` and `src/lib/build/stepEdges.ts` exist. Part 0 does not stop.
- The session runs on the environment's branch `claude/nice-planck-6x4xwz`, not `lp-00-...`, and opens no pull request (nobody asked for one). The report is at the end of this file, as the TR audits did it.
- The fixture is hypothetical data. The build it is made from keeps its ids, so nothing that names a piece of it moves.

## Plan

- Part 0: this file -> verified by: each file and line below read on disk.
- Part 1: the reference README's words and its "Out" list in `design/prompts/cs-series/CONNECTIVITY.md` -> verified by: the ten words and eleven out words read back from the file.
- Part 2: `e2e/fixtures/map-visualiser/loops.ts` (the CLI build with the sample data) and `cli-plain` (the build as it was) -> verified by: `src/dev/fixtures/loops.test.ts`, `src/lib/build/mapMoments.test.ts` (its moments), and every TR and MV test and walk that asserts today's CLI build, pointed at `cli-plain`, unchanged otherwise.
- Part 3: `&build=cli-plain` and an anchor for each group on `/dev/kit/pages/connected`, the composer's making flows, and `e2e/loops/walk.spec.ts` with an empty step per later prompt and contact sheets beside `design/reference/loops/pictures/` -> verified by: the walk run against the dev server; pictures at 1440 and 390 in `design/audits/lp/lp-00/`.

## 1. AG-08's links

| What | Where | What it does today |
| --- | --- | --- |
| The kinds | `src/lib/build/teamLinks.ts:27` `LINK_KINDS` | sends, returns, takes_over, parallel, repeats, waits, reads, writes, combines, custom. There is no `each`. |
| A part | `teamLinks.ts:31` `LinkPart` | An agent by node id, a person or code, or custom words. **A part cannot be a step or a session**; the reader drops anything else. |
| What a kind may hold | `teamLinks.ts:144` `TAKES` | `repeats`: what, until, limit. `parallel`: who, most, ran, limit. `combines`: what, how, by, limit. A key a kind does not take is dropped on write. |
| Stored | the Team node's `payload.links` | Beside `decides`, `lead` and `output`. Nothing about how pieces relate is stored on the build itself. |
| Read | `teamLinks.ts` `teamLinksOf`, `linksIn` | Every reader goes through these. |
| Drawn | `TeamSentences.tsx`, `TeamTogether.tsx`, `AddTeamDialog.tsx`, `DetailsPanel.tsx`, `src/lib/build/agentPanel.ts` (`happens`), `src/lib/build/architectureMap.ts:270` (`teamConnections`), `src/lib/build/portable.ts` | Sentences from `sentenceOf`, with a chip for each part. "Reviews repeats until..." is the sentence for a `repeats` with `what` set. |
| Limits | `src/lib/build/runLimit.ts` | A kind and a number: "3 review cycles", "At most 3 times". |
| Counts | `teamLinks.ts` `LinkCount`, `countWords` | A number, "Chosen during the run" or "Not recorded". |

## 2. Session facts

| What | Where | What it does today |
| --- | --- | --- |
| Stored | `src/lib/build/sessionFacts.ts:44-46`, read by `extrasOf` (`:141`), in `builds.making.sessions_meta[key]` | `parallelWith` is the other sessions' keys. `ownCopy` is one line of at most 80 characters: a branch, a folder or a repository name, with nothing to say which. `isolation` is worktree, container, vm or none. `background` is a flag, `startedWith` one line. |
| Written | `SessionExtrasFields.tsx` (the session window), `SandboxPage.tsx:1360` (`togetherChanges` writes `parallelWith` on both sides), `SessionDialog.tsx:738-754` | |
| The List's session, in the composer and on the build page | `BuildList.tsx:1558` `SessionLines`, called at `:3702` | Under the head, each on a line of its own: the facts line (`sessionFactsLine`, which ends with the environment, isolation and "Ran in the background"), the goal, what runs when, the setup row, the detail line, and `togetherLine` (`sessionFacts.ts:422`): "At the same time as Session 5 and Session 6 · own copy: feat/wire-commands". The session numbers are plain words, not links, and the branch is in the text font. |
| The head itself | `SessionHead.tsx:405-420` | Model, date, counts, conversation, imported. Not the branch, the other sessions or "in the background": those are the lines under it. |
| The session window | `PartWindow.tsx:632` `SessionBody`, from `tileSections.ts:620-626` | "Own copy of the code" and "Ran at the same time as" sections, when stored. |
| Stages | `src/lib/build/stages.ts:79-84` | `parallelWith` naming the session above counts as "Same stage as the session above". |
| Branches | `src/lib/build/sessionBranches.ts` | `ownCopy` is the name a `{ kind: "branch", node_id: <session key> }` input reads. |
| Elsewhere | `src/lib/build/readerSteps.ts:669-715`, `sourcesModel.ts:242`, `buildListModel.ts:57`, `patterns.ts:31`, `accessLines.ts:138`, `agentPanel.ts:229` | Each reads through `extrasOf`. |

## 3. Subagents and versions

- A subagent is a nested `agent_config` with `payload.subagent: true` (`src/lib/build/stepModels.ts`): the task is its title, the model, `returned`, `messages`, `sent`, `tools_used`, `teammate_session`, `internals`. **It has no tokens and no field for the setup it was started from.**
- `subagentsIn(step)` reads them at any depth. `RouteLine.tsx:151-190` draws the eyebrow and the body, `BuildList.tsx` the nested tile, `routeView.ts` the "+ Haiku 5.5 · 2 subagents" line of the step.
- Order inside a step (`nestOrder`): other nested tiles, then subagents, then attachments, then outputs in `payload.order`. So subagents number before what the step made.
- An agent's versions (AG-01, `src/lib/build/agentVersions.ts`) sit on the agent's own node (`version`, `previous`). A step points at one with `payload.uses[].agent_version`. A setup made in a session is an unnumbered tile with `made_by`: "Issue reader · v1, made in Step 3" (`placement.ts` `builtLine`).

## 4. The tile rule's pieces, the input picker and the menus

- Pieces inside a step: `stepGroups.ts` `stepGroupsOf`. A manual step groups the outputs that name it in `made_by`, and commands and code among them.
- Inputs: `stepEdges.ts` `stepEdgesOf` gives each input its number, name, kind and why it is missing. **A row does not say which session it came from.** A branch input has no number and is named from the session's `ownCopy`.
- The picker (TR-04 Part 1b, `InputPicker.tsx`, `inputPickerModel.ts`) already groups by session, searches, and offers a session's branch. It takes one at a time. Picture `21` has a box to tick on each row, and says "Branch · 4 steps of changes" under a branch.
- Session options (`SessionHead.tsx`): Move up, Move down, Move to part, Same stage, Edit, Select all, Colour, Merge up, Remove. Nothing about sessions running together; that is a field of the session window.
- Step options (`BuildList.tsx`): Edit, Move, Copy, Remove and what its kind adds. Nothing about a loop or a fan-out.
- Add (`addMenuGroups.ts`): Steps (Prompt, Manual step, Code prompt, Check, Approval), Inside Step n, More types, Deployment, From Library. "Add step" opens the same menu aimed at a session.

## 5. The map

`src/lib/build/architectureMap.ts` draws the deployed system: channels, agents, teams with an arrow for each AG-08 link, and what the build runs on. It says nothing about sessions. The Map visualiser (`mapMoments.ts`, `MomentMap.tsx`, `ReaderMap.tsx`) places each step at a moment, draws a session as a box, lets a session share a row with the one above (`withAbove`) and draws an input as a line. Neither reads `parallelWith`, a subagent or a link.

## 6. The readers

| Reader | Keeps | Leaves out |
| --- | --- | --- |
| Claude Code, `supabase/functions/_shared/intake/readers/claude-code.ts` | A subagent's log becomes part of the step that started it when the bundle holds the log (`:337-360`): title, task, model, messages, what it returned. A log no step claims stays on the session with a doubt (`:525-551`). A log that is named and not there is counted. Branch from `gitBranch` (`:452`). | Hooks, teammates, worktrees. Tokens are not added up: the header says a subagent's usage may cover only its last request. |
| Codex, `readers/codex.ts` | Branch from `session_meta.git.branch` (`:360`). Compacted history is not read as a second conversation (`:22`). | Child sessions, worktrees, agent messages (`:410`). A child's log given on its own repeats its parent's turns, and nothing removes them. |
| Written by | `src/lib/build/importRun.ts:140-150` | A subagent is written with `subagent: true`, its model, what it returned, its message count and tools. |

## 7. Whether `builds.making` can hold `links`

It can. No table and no migration are needed for LP-04.

- `making` is JSONB with one check, that it is an object. The four links in the fixture are 2.1 KB of JSON; its `sessions_meta` for nine sessions is 1.9 KB.
- Writers that keep a key they do not know: `making.ts` (`makingStep`, `patchMaking`, `setSessionMeta`, `setMapLayout`), `sessionLayout.ts`, `buildCountsWrite.ts`, `removedLog.ts:131`. Each spreads the stored value.
- Two tabs or a save from offline: `clash.ts:116` `mergeMaking` merges key by key. When both sides changed a key other than `sessions_meta` or `workstreams`, this tab's value wins whole, so a link added in the other tab would be lost. LP-04 gives `links` a rule of its own, by link id.
- **Undo and restore keep only the keys in `buildSnapshot.ts:26` `MAKING_KEYS`.** LP-04 adds `links`, or undoing drops it.
- Rebuilding: `fork.ts` copies nodes with new ids and does not copy `making`. LP-04 decides whether a rebuild takes the links, and remaps the node ids in them if it does. `payload.defines` holds a link id, so `fork.ts`'s remap leaves it alone.
- Removing a step or a session leaves its id in a link. The reader LP-04 writes drops a part whose piece is gone.
- Publish path: `making` is a column of the row that is published; nothing filters it. `BUILD_COLUMNS` (`builds.ts:37`) selects it whole for one build; lists of builds leave it out. The connector's read (`supabase/migrations/20270101120000...`) returns only `session_order` and `sessions_meta`, so LP-10 has to add links if Copy for an agent should carry them. `export-my-data/export.ts:29` exports it whole.
- `secretScan.ts:83` scans `making` as one value, so words in a link are scanned before posting.

## Differences from the reference README and the prompts

| Difference | Handled by |
| --- | --- |
| AG-08's parts cannot be steps or sessions, and it has no `each`. | LP-04 |
| AG-08's `limit` is `{ n, of }`; the README's `Limit` is the same shape. `repeats` also needs `what` ("reviews") to be named "Reviews repeat", which the README's shape leaves out. | The fixture stores AG-08's `what`; LP-04 keeps it |
| The README gives counts for the whole fan-out only. The picture says 14 of one setup and 6 of the other. | The fixture puts `count` on each agent part; LP-04 keeps it or drops it |
| The README's sample numbers the plan 1.1 and the subagents 1.2 to 1.4. A step's subagents number before what it made (TR), so they are 1.1 to 1.3, the plan 1.4 and config-audit.md 1.5. | Order kept as TR has it; question for Miles |
| The README's "Step 5 starts 20 agents" is Session 2's step, which is Step 3 in this build. | The fixture |
| Session 2's step holds the six included conversations before config-issues.md, so it is 3.7. | LP-05 folds them |
| Pictures `04` and `06` count "4 steps" and "5 steps" with made files as steps. Under TR Session 4 has 3 steps and Session 5 has 4. | The fixture |
| The loop's two files are made in Session 3's last step (Step 7), and version 2 of the settings in Step 17. The README does not say where they came from, and a first step in Session 6 would have moved the turns off Steps 15 to 18. | The fixture |
| A turn's Check numbers before the code it was about (15.1, then 15.2), because a nested tile is "sent with" the step. | LP-05 draws the turn; noted |
| Session 2's line says "GPT-5.5 and GPT-5.5 for 6 subagents": the same model twice, because the line names the session's model and then the subagents'. | LP-01 |
| `ownCopy` is one line, so a branch and a worktree's path cannot both be stored, and nothing says which it is. | LP-01 shows it as it is; LP-08 |
| A subagent has no tokens and no setup version ("Explore v1" in picture `01`). | LP-01 adds tokens; the version is LP-08's |
| The dev page draws the composer's tiles without the composer's page, so a making flow's session menu is shown in the real composer with the sample database. | Part 3 |
| Branch names in the prompts (`lp-nn-...`) and a pull request each. | One branch, no pull request |

## Done

- **Part 0:** the seven items above. Main answer: `builds.making` can hold `links`, with no table and no migration; LP-04 has to add `links` to the keys undo keeps and give it a merge rule.
- **Part 1:** the words and the "Out" list are in `CONNECTIVITY.md`, section 3.
- **Part 2:** `cli` carries the sample data (23 steps in nine sessions, four links); `cli-plain` is the build as it was (17 steps), under ids of its own. Nothing on the real site changes: this is example data only.
- **Part 3:** `/dev/kit/pages/connected?shot=page&build=cli&group=planner|fan-out|parallel|join|loop` opens the build page on each group, and `?shot=list&build=cli-plain&group=...` the composer's List where each making flow starts. `e2e/loops/walk.spec.ts` takes ten frames of today's pages, has a step waiting for each later prompt and writes a contact sheet for all 23 pictures. Pictures: `design/audits/lp/lp-00/`.
- Tests: `src/dev/fixtures/loops.test.ts` (9) for the sample data and `cli-plain`. The TR and MV tests that count today's CLI build now read `cli-plain`; none of what they expect changed.

## For Miles

- **Answered and done.** The plan a step came back with was numbered after its subagents. It is no exception: subagents are part of what came back, so when every subagent and output of a step has an `order` they are numbered together by it, and when any has none the subagents stay first. The sample's plan is 1.1, its subagents 1.2 to 1.4 and `config-audit.md` 1.5, as in picture `01`. See "Numbers" below.
- `src/pages/dev/windowShell.test.tsx` ("ModalShell (adding)": the title is 20/500) fails on main without this work. It is not touched here.

## Numbers: a step's subagents and outputs in one recorded order

- One sort, `src/lib/build/insideOrder.ts`, read by `buildSteps` (`graph.ts`) and `stepGroupsOf` (`stepGroups.ts`). The composer's List, the windows' order, comments, reordering and the light rows read the same numbers.
- The sample data gives Session 1's and Session 2's subagents and outputs their `order`. `cli-plain` has none, so it is as it was.
- Tests: `insideOrder.test.ts`, `loops.test.ts` and `lp01.test.tsx` (the drawing).
- Pictures: `design/audits/lp/lp-00/numbers-planner-dusk-1440.png` and `-390.png`. The other LP-00 pictures are the pages before the series and are left as they were.

| Difference | What was done |
| --- | --- |
| The order can also be changed by hand. | A subagent of a step with a recorded order moves among its step's pieces, as an output does, and not out to another step by dragging. One without still moves as before. |
| A piece added by hand to a step whose pieces are all in order. | It goes last. A subagent moved in from another step gives up its old place and goes last too. |
| The composer drew subagents above everything a step brought back. | They are drawn in number order, with "3 subagents" as the heading of each run of them. An output that follows them has a heading only when something was sent with the step. |
| The number offered for a new tile inside a step counted the subagents, though the tile is put before them. | It is now the number the tile gets. |
