# SW-07a before: Tool and Agent answers, the last "run" words and the groups test

Part 0, answered by Miles (below). It was **stopped until PR #582 ("SW-07 tool and agent") merges and SW-06b finishes**, as the prompt's Order says. On
2026-12-09 PR #582 is open (not merged) and SW-06b's last commit on main is "SW-06b Part 0: audit, measurements and settled plan,
stopped until PR #581 merges". PR #582 merged (fe328d7) and SW-06b finished as PR #583 (open), so Parts 1 to 4 run from
main. #583 also changes `sessionAccess.ts`'s `ACCESS_LABEL` ("run the app" to "Run the app"); this PR changes that one label to
"Start the app", and whichever PR merges second takes the other's casing.

Branch: this environment only pushes `claude/keen-maxwell-vddblb`, which is PR #582's head. As SW-06a's Part 0 did (31c3d63, on
the branch of the PR it waited for), this plan file is committed there; it changes no code. Parts 1 to 4 go on a new branch from
main, `sw-07a-tool-agent-follow-up` or the branch the environment then requires, in the PR `SW-07a tool and agent follow-up`.

## Assumptions (checked at `e1c2428` main and `e2ce5aa`, PR #582's head)

- A team agent's behaviour: `AddAgentDialog.tsx` holds one `followTeam` flag for questions 2 to 4, and `saveAgent`
  (`tileEdits.ts`) writes `behaviourPatch` (`starts`, `finishes`, `at_once`) as one. `ownsBehaviour(view)` is true when any of
  the three keys is stored. `agentBehaviourOf` reads the three keys together; a missing key reads as empty, not as the team's.
- The session's approvals already override one key at a time: `approval_mode` on the agent, else `sessionApprovals`. Part 1 does
  the same for each of the three: a key present on the agent is its own; a key absent follows the team (`teamBehaviourOf` in
  `detailsView.ts`).
- An agent #582 saved with all three keys keeps them: all three stored, all three its own. No data is rewritten.
- "Not recorded" for approvals with no session and no answer: the review row already reads it (ProgressionWindow's empty
  answer). The build page leaves an empty fact out (`partFieldsOf` adds nothing for an empty value). Part 1 adds a test of each.

## Part 1 plan: a team agent's answers, one at a time

1. `teamFollow` becomes three flags, `{ starts, finishes, atOnce }`, each opened true when the agent has no key of its own for
   it. Each question shows "From the team: …" with "Change for this agent" while it follows; once changed, "Use the team's
   answer" sets that one flag back.
2. `behaviour()` returns a partial: only the answers the agent owns. `behaviourPatch` writes the owned keys and `null` for a
   followed one (`cleanExtras` drops a null key), so "Use the team's answer" takes the key off.
3. `agentBehaviourOf(payload, team?)`: a key the agent has wins; a missing one reads the team's. `stepOf` (graph.ts) passes the
   parent team's payload for an agent inside a team, so a later change to the team's finish reaches the agent.
4. Review rows: "From the team: Once" or the agent's own answer, with source "Changed for this agent".
5. Tests: change only the start; change the team's finish afterwards; "Use the team's answer" restores one; an agent with all
   three keys reads as before.

## Part 2 audit: "run", "runs", "running" on screen

Searched string literals and JSX text in `src` (tests, dev pages, fixtures and comments left out), then read each. Code
identifiers, stored keys and values (`source: "run"`, `runs_where`, `RunPer`, `CONNECT_LABELS` values) and comments stay.

### A. The prompt's table

| File | Key or place | Today | Now |
| --- | --- | --- | --- |
| `components/build/partFields.ts` | `PART_FIELD_COPY.runsWhere` | Runs where | Where it worked |
| `lib/build/tileExtras.ts` | `runs_where` cleaner label | Where it runs | Where it worked |
| `pages/site/compose/detailsOptional.tsx` | `runs_where` row label | Where it runs | Where it worked |
| `lib/build/mapInside.ts` | map inside rows | Runs | Where it worked |
| `components/build/partFields.ts` | `PART_FIELD_COPY.exampleRun` | Example run | Example transcript |
| `lib/build/teamFields.ts` | example copy `label`, `head`, `note`, `range` | Example run · n steps; not recorded from a run; An example run has… | Example transcript · n steps; not recorded from a session; An example transcript has… |
| `lib/build/buildSummary.ts` | `schedule`, `event` | runs on a schedule; runs when something happens | starts on a schedule; starts when something happens |
| `lib/classify/derive.ts` | the trigger question | An agent runs on a schedule or an event, but nothing shows it ran | An agent starts on a schedule or an event, but nothing shows it worked |
| `lib/build/tileLines.ts`, `lib/build/tileSections.ts`, `AddCheckDialog.tsx` | `lastRun`, `AddCheckDialog` `lastRun` | Last run …; Last run date | Last used …; Last used date |

### B. Not in the table: nearest plain word from CONNECTIVITY.md (each listed in the report)

| File | Key or place | Today | Proposed |
| --- | --- | --- | --- |
| `deployment.ts` | host line, meta | Machine the agent runs on; Runs on Mac Mini | Machine the agent works on; Works on Mac Mini |
| `tileSections.ts`, `RunsWhenField.tsx` `RUNS_WHEN_COPY.label`, `decision.ts` `runsWhenLabel`, `runsFrom.ts`, `detailsModel.ts` `notRunsWhen` | Runs when | Runs when … | Only when … |
| `decision.ts` refusals | … runs when something was decided; can only run when … | … goes ahead only when something was decided; can only go ahead when … |
| `readerSteps.ts` | `runsByItself`, group label, team detail | runs by itself · last run X; How it runs; n agents a run | starts by itself · last used X; How it starts; n agents at a time |
| `BuildSteps.tsx` | built-piece line | the agent then runs by itself | the agent then works by itself |
| `tileSections.ts`, `modelRun.ts` `RUN_COPY.how`, `partFields.ts` `modelRun` | How it was run; How the model was run; Where the model ran, and its size | How the model was set up; Where the model was hosted, and its size |
| `agentFields.ts` | harness help; `SANDBOX_LABEL.none` | A harness runs an agent for you; None, runs on the host | A harness hosts an agent for you; None, works on the host |
| `setup.ts` | hook events | Before a tool runs; After a tool runs | Before a tool is called; After a tool is called (CONNECTIVITY: a tool is something a model called) |
| `AgentSetupFields.tsx` | `memoryLine` | Stored between runs | Kept between sessions (#582's word) |
| `setupWindow.ts` | `when` | When it runs | When it starts |
| `toolPickerModel.ts` | `runsItself` | X runs prompts by itself | X answers prompts by itself |
| `PairNote.tsx` | `runsNoModel` | X doesn't run a model | X doesn't use a model |
| `OutsideWarning.tsx` | `line` | Before you run it | Before you use it |
| `PartWindow.tsx`, `HelpersField.tsx`, `helpers.ts`, `agentCode.ts` | helper stop and saving | Stops the run at; Stop the run when; On the run; tokens a run | Stops the agent at; Stop the agent when; While the agent works; tokens each time |
| `sessionFacts.ts` | `cached` | Later runs cost less | Later prompts cost less (prompt caching) |
| `tileSections.ts`, `CostFields.tsx` `COST_COPY.run` and per labels, `cost.ts`, `compare.ts`, `SandboxCard.tsx`, `signals.ts`, `BuildsTableView.tsx`, `classify/taxonomy.ts`, `CompletenessPanel.tsx` | running cost | Running cost; Time, tokens and cost of each run; Each run; To run; Running cost per month; Cost to run; what it costs to run | Ongoing cost; Time, tokens and cost of each use; Each time; Cost to use; Ongoing cost per month; Cost to use; what it costs to use |
| `certainty.ts`, `decision.ts`, `pipelineFields.ts` `SOURCE_WORD`, `SessionDialog.tsx`, `SessionExtrasFields.tsx`, `deploymentCost.ts`, `EvalHarnessFields.tsx`, `DecisionFields.tsx`, `AddRetrievalDialog.tsx`, `CostFields.tsx`, `HelpersField.tsx` | a figure's source | From the run | Measured |
| `tileSections.ts`, `AddRepoDialog.tsx` `run`, `readerFacts.ts`, `sourceTiles.ts` | repository | Run instructions | How to use it |
| `codePart.ts`, `SandboxView.tsx`, `tileSections.ts`, `sessionAccess.ts` | code and decisions | Run this as a setup script; Source code written or run; runs in the app; run the app | Use this as a setup script; Source code written or used; works in the app; start the app |
| `evidenceKinds.ts`, `EvidenceControl.tsx` | measurement | Test run output; Runs measured; Runs is a whole number | Test output; Times measured; Times measured is a whole number |
| Check and eval: `AddCheckDialog.tsx` `runs`, `SessionExtrasFields.tsx` `RUNS_FIELD_COPY`, `CheckCasesField.tsx`, `EvalHarnessFields.tsx`, `evalHarness.ts`, `comparison.ts`, `graph.ts` check lines and refusals, `tileSections.ts`, `PartWindow.tsx`, `partFields.ts` `perRun` and `runsPerCase`, `pipelineSetup.ts` | a check's repeats | Runs; Add a run; run n; Cases in each run; Runs of each case; Across runs; Runs per case; Runs per arm; Each run in a fresh context; Run ID; Baseline run; Passed 3 of 4 runs; Newest run; Change one thing per run | Rounds; Add a round; round n; Cases in each round; Rounds of each case; Across rounds; Rounds per case; Rounds per arm; Each round in a fresh context; Round ID; Baseline round; Passed 3 of 4 rounds; Newest round; Change one thing per round ("round", as the Agent progression's "at most 3 rounds") |
| `evalHarness.ts`, `EvalHarnessFields.tsx` | the CI gate | Where the gate runs; When the gate runs; when run by hand; over N runs | Where the gate is checked; When the gate is checked; when started by hand; over N rounds |
| `DeploymentDialog.tsx` | toggles | Starts runs; Test runs are tagged apart | Starts the agent; Test traffic is tagged apart |
| `sessionMap.ts` | map verb | runs after | starts after |
| `patterns.ts`, `compare.ts` | pattern | Long-running agent; used a long-running agent | Agent that keeps going; used an agent that keeps going |
| `useComposePrompts.ts` | save errors | Couldn't save the model run; the runs; change the run method | Couldn't save how the model was set up; the rounds; change when it starts |
| `graph.ts` | refusal | … can be used before it runs | … can be used before it starts |
| `setupPrompt.ts`, `harnessMap.ts`, `pipelineSetup.ts`, `runtimeFolder.ts`, `agentCode.ts` | descriptive lines in the setup text | Run commands in a container (and in a virtual machine); Also run a keyword search; Runs in: | Work in a container (and in a virtual machine); Also do a keyword search; Works in: |
| `portable.ts`, `mapFile.ts` | export and map file text | Running at; What can run at the same time | Live at; What can happen at the same time |
| `mapLines.ts`, `MapLineTools.tsx`, `making.ts` | a drawn line, the map | The line already runs there; can't run through; runs where the map routes it; no other gutter to run through; The map runs horizontally | goes, in each (not about a piece, reworded so the scan holds without exceptions) |
| `components/build/renderers/configuration.tsx` | legacy renderer | Sample run; Tests x/y, run DATE | Sample transcript; Tests x/y, on DATE (if still drawn; else listed as dead code) |
| `pages/site/build/buildModel.ts`, `layers.ts`, `RunBody.tsx`, `PartViewer.tsx` | reader tabs and layers | Run it yourself; Run it; runnable; Run | Checked in Part 2: if drawn, "Use it yourself", "Use it"; if not, dead code |

### C. Left as they are (not what an agent, tool, session or step does)

- Commands a reader types in their own terminal or harness keep "Run", the right verb for an instruction to a person (Miles,
  answering Part 0). The scan lists each by its exact string, not by file, so a new "run" in those files still fails:
  `setupPrompt.ts` `runsLine` ("Run it on a schedule", "Run it again until …", "Run it all the time as a background service",
  "Run it when …", "Run N at the same time", "Run it from a script", "Run it …" of where it ran), `runtimeFolder.ts` "# Run it",
  `pipelineSetup.ts` "Run each case N times …", `agentCode.ts` "# Stop the run when …" and "# Fill in when to stop the run."
  (code comments a reader pastes), `harnessMap.ts` sandbox commands, and `ConnectorGuide.tsx` "Run this in your terminal:".

- Who runs the site and the spaces: legal pages, `ContactPage.tsx`, `openBuildsSeo.ts`, `OpenBuildsFeedParts.tsx` (CONNECTIVITY's
  own Space row says "made and run by its members").
- Retired surfaces still in the tree (`ContentBlockBuilder.tsx`, `ContentBlockViewer.tsx`, `canvas-templates.ts`, `CodeBlock.tsx`,
  `ConnectorGuide.tsx` "Run this in your terminal", an instruction to the person at a terminal): listed in the report, not changed.
- `activityModel.ts` `reproduced: "Runs"`, `notifications/keys.ts` "was run": reproduced is retired and not drawn (Synth 12);
  checked in Part 2, listed as dead code if so.

The Part 2 test scans every exported `*_COPY` object (calling each function copy with sample arguments) and the rendered build
page, composer and windows of `?build=grouped`, for `\b(run|runs|running)\b` and C's place names as the only exceptions.

## Part 3 audit: `e2e/sw/groups.spec.ts` on main (`e1c2428`)

Run on main with `npx vite --port 8081` and `npx playwright test e2e/sw/groups.spec.ts --project=desktop --trace off`: **4 of 4
fail, all at the same line**, `openList` (groups.spec.ts:25):

| Test | Message |
| --- | --- |
| Sent together, by keyboard: Session 1's dataset and repository go inside Step 1, numbered 1.2 and 1.3 | `expect(getByRole('group', { name: /^Step 3: owner\/support-bot/ })).toBeVisible()`: element(s) not found |
| Undo puts the three steps back as they were | the same, at openList |
| Send separately, in Step 1's menu, makes each tile a step of its own again, in the same order | the same, at openList |
| the prompt window lists what was sent with the step, under Sent with it | the same, at openList |

Cause (one line, all four): **the spec is out of date.** The fixture's repository (`g3` in `src/dev/fixtures/grouped.ts`,
`usage: ["context"]`) is a model-context repository, which SW-05a (065fd00) placed on Session 1's setup line
(`together-line`), so it is no longer Step 3. The page is right. Session 1's List now reads: Step 1 Plan the ticket router
(1.2 categories.png, 1.3 routing-plan.md), Step 2 tickets.csv; Session 2 starts at Step 3 Build the router.

Part 3 plan: the spec sends Session 1's two steps together (the dataset goes inside Step 1 after its file and before its
output, Decision 2, and Session 2's prompt becomes Step 2), and checks that the repository stays on the setup line throughout.
No fixture or page change; the spec takes the numbers the page draws and the report says which. Then 5 runs in a row.

On PR #582's head the same four fail the same way, after a first failure that #582 fixed in its last commit ("Cannot access
'WHEN_DETAIL_MAX' before initialization").

## Miles's answers to Part 0 (table B)

Table B as written, with: Running cost is "Ongoing cost" ("Ongoing cost per month", "Each time"; "To run" and "Cost to run" are
"Cost to use"; "what it costs to use"; "Time, tokens and cost of each use" stays). The helper's stop and saving stop the agent:
"Stops the agent at", "Stop the agent when", "While the agent works", "tokens each time". `cached` is "Later prompts cost less".
"Where the model was hosted, and its size". The repository's "How to use it". Commands a reader types keep "Run" and are
exceptions in C by exact string; only the setup text's descriptive lines are reworded.
