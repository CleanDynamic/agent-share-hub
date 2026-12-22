# AG-00 before

Read against main at `27899d6` (22 December 2026). The series was written against `a296b728a` (16 December 2026). RT-08 has merged (`1f08a3e`), and so have RT-09 to RT-11, so AG may run.

Work is on the session branch `claude/sharp-sagan-k5x3hi`, not `ag-00-foundation`: this session may push only there.

## Assumptions

### `src/pages/site/compose/AddAgentDialog.tsx`

- **Six questions: difference, there are seven.** In order: `name`, `starts`, `finishes`, `atOnce`, `uses`, `approvals`, `produced`. `atOnce` is asked only when it starts on a schedule, an event or a script (`asksAtOnce`), or already had a count. So an agent started by asking sees six, which is the "1 of 6" in the pictures.
- `uses` asks five things on one screen, as the README says: models, harness, tools, memory, helpers. Editing leaves helpers out.
- Required when adding: `name`. `uses` is always required (`setupReady`).
- `AddAgentInput`: `kind`, `name`, `model`, `models`, `instructions`, `harness`, `builtInCode`, `tools`, `memory`, `runs`, `helpers`, `limits`, `output`, `sample`, `traceUrl`, `pattern`, `purpose`, `behaviour`, `owned`, `approval`, `channels`, `note`. **No field says where an answer came from**: AG-04 adds `from`.
- **Single agent / Multi-agent team:** `ChoiceCards` at the top of `name`, only when adding and not from inside a team (`kindFixed`). Team is disabled with "Not available yet" when `teamsAvailable` is false. That is `Boolean(teamType?.is_active)` in `SandboxPage.tsx:546`: the `team` row of `node_types`, written by `20261001300000_sandbox_node_types.sql`. **It says that in the pictures because the `iht` fixture's `nodeTypes` has no `team` row.** Whether the live database has the row was not checked.
- When teams are available, choosing Team opens the Team progression in its place (`AddAgentOrTeamDialog`), so "blocked" is true only without the row.
- **"Add as an agent":** `AgentSeed` is `{ harness, instructions }`: the prompt field's tool and text (`BuildList.tsx`, `AddAsAgentInput`). Present.

### `src/pages/site/compose/AddTeamDialog.tsx`

- Five questions: `agents`, `together`, `where`, `when`, `finish`. **Present, as stated.**
- "The first is the lead." (`leadFirst`) and "A team has two agents or more." (`twoOrMore`): present. Two are needed only when adding. The lead is by position: nothing is stored. `BuildList.tsx` `TeamAgents` also draws "Lead" on the first row, so AG-08 changes both.
- The patterns' lines are `patternLine` here. A second set, `AGENT_PATTERN_LINE` in `tileExtras.ts`, holds only handoff's "LangGraph calls this a swarm."
- **Workspace and merge:** `workspace: { kind, merge?, merged_by? }` from `teamFields.ts`. Merge is `one_at_a_time` or `batched`, only for the kinds `takesMerge` allows. `merged_by` is offered only on a team that is there.
- `on_finish` (`stepAnswers.ts`): the lead merges, each is kept, or the builder chooses, with one line.
- An agent's own `handoffs` (`teamFields.ts`, SV-28) already store "who takes over, when, and does a person approve first". AG-08's `takes_over` link must read these, not add a second copy.

### `src/lib/build/agentBehaviour.ts`

- `AGENT_STARTS`: asked, schedule, event, script, background. `AGENT_FINISHES`: once, condition, goal, ongoing. Present.
- `atOnce` is stored as `at_once`, 2 to 20 (`RUNS_COUNT_MIN`, `RUNS_COUNT_MAX` in `graph.ts`). Inside a team, 0 means "follows the team" and 1 means "its own One". **AG-05 or AG-09 must keep those two meanings when the range goes.** `graph.ts:2140` also refuses an old `runs.count` outside the range.
- A finish's `at_most` is 1 to 20 (`AT_MOST_MIN`, `AT_MOST_MAX`), for condition and goal only, and reads "at most 3 rounds" (`finishLabel`). The older `runs` writes "at most 3 times" into its detail.

### `src/lib/build/agentFields.ts`

- `APPROVAL_MODES`: full, risky, every, reviewer. `APPROVALS_COPY.withHarness`: "label · own name". Present.
- **Where a harness's own mode is read from:** `HARNESS_MAP` in `harnessMap.ts`, not the tool registry. `approvalModes` maps our four to its names, `approvalNotes` says where one differs, each with `source` and `checked`. Read through `approvalLabel` and `approvalNote`. Claude Code maps full to `bypassPermissions`, risky to `acceptEdits`, every to `default`, reviewer to `auto`: **`plan` and `dontAsk` have no place today**.
- Entries exist for a few harnesses only. The file says why others (Cursor, Codex, GitHub Copilot, Antigravity and more) are left out: their documentation could not be read then.
- The tool registry has a separate `facts.defaults.approval_mode`, one of the same four.
- `ModelRouting`: `{ mode: "maker_switches" | "router", router?, rule? }`; fixed stores nothing.
- `autonomyFromApprovals` and `oversightFromApprovals` (classification) read `APPROVAL_MODES`. AG-05 must keep them working.

### `src/lib/build/helpers.ts`

- `Helper`: provider, job, model, trigger, tools, fields, labels, stopAt, questions, did. Jobs: summarize, compress, extract, classify, decide. Twelve at most. Present.
- "Helpers" on screen: `AGENT_DIALOG_COPY.helpers`, `HelpersField.tsx`, `tileSections.ts:214`, `PartWindow.tsx:430`. In copied text: `agentCode.ts`, `runSequence.ts` ("Helpers it used"), `costView.ts` and `helpers.ts` ("Helpers cut about 310k tokens a run").

### `src/lib/build/tileExtras.ts`

- `AGENT_PATTERNS`: sequential, lead, parallel, review, handoff, group, with `AGENT_PATTERN_LABEL`. Stored as the team's one `pattern`. Present.

### The progressions

- `ProgressionWindow` draws; `progressionModel.ts` decides. `shownWhen` hides a question, `positionOf` counts only those shown. **AG-02's "how many questions follow" can be worked out with `shownQuestions` on each path's own list.**
- `ProgressionScreen.source` already prints a source after an answer on the review ("From the import", "From Session 2"). AG-04 can reuse it.
- `ProgressionScreen.primary`, `back` and `uncounted` (RT-03, for a pasted config) are what AG-03's paste screen needs.
- **Describe it (SW-09):** `describe={{ kind, text, onText, apply }}`. The answer from `describe-step` passes `checkFound`, then `apply` (`applyFound` in each dialog) puts each found value into the window's own controls and returns the ids of the questions it answered. The window then shows Found, then only the required questions still open. Nothing is stored until Save. AG-03 can hand file answers to the same `apply` shape.
- **Its flag:** `describeItOn()`, on only when the site is built with `VITE_DESCRIBE_IT=on`. Not shown on a step that is already there.

### Display

- **Tile:** `ContainerCard` in `BuildList.tsx` draws both agents and teams (up to three tool marks, one line of instructions, prompts or agents folded). `TeamAgents` draws a team's agents. An agent inside another tile is `InnerCard`.
- **Panel:** `DetailsPanel.tsx` draws the sections `tileSections.ts` reads from `agentView` (`detailsView.ts`), then lazily `AgentTeamDetails.tsx`: Hands off to, Mentions not matched, Trust boundary. No section carries a source today.
- **"Built in this session":** the string is `PLACEMENT_COPY.builtHeading` in `placement.ts`, once. `BuiltPieces.tsx` draws the group; `PartWindow.tsx` (`builtPlace`) uses it only when the session has no number. Two more strings use the same word: `builtIn` ("Built in Session 2") and `builtInSetup` ("Built in Session 2 setup").
- A session "made" an agent, team, retrieval or decision when the top-level node's payload has `made_by` (`isBuiltNode` in `graph.ts`). **Such an agent has no number and is not a step.** The Estate letter drafter is Step 19, so it is not one.

### What RT left in place

- **RT-01, jobs:** `src/lib/tools/jobs.ts` (`JOBS`, 1 to 9) and `Tool.jobs` with `hasJob`. These are a product's jobs. **Two other things are also called jobs:** a helper's (`HelperJob`) and an agent's prompt's (`payload.job`, `jobOf`, SV-28). Only the last becomes Tasks. It is not a heading on any screen today: `setupPrompt.ts` writes "Job 1: …" into the copied setup prompt.
- **RT-03, custom entries:** `customEntry.ts` (`CustomEntry`, kinds harness, tool, server, model; `labelOf`), saved by `customEntries.ts`; pasted configs in `mcpConfig.ts` (`redactEntry`).
- **RT-04, the connection screen:** the `connection` question in `AddToolDialog.tsx` stores one `ToolConnection` (nine values) and `runs_at` (web or local, MCP only). `toolServer.ts` adds `server` and `models` beside them. Its comment already leaves AG-06's four fields room on the payload.
- **RT-05, routes:** `route.ts`, `routeShape.ts`, `routeView.ts` (`routeFactsOf`, `routeRowsOf`), which an agent's panel already uses.
- **RT-06, subagents:** an agent node nested in a step with `payload.subagent: true`, plus `returned` and `messages`; `addSubagent`, `AddSubagentDialog.tsx`. "A teammate is a session of its own, never a subagent (AG-01)" is in `stepModels.ts`. No `teammate_session` exists yet.
- The Claude Code readers already treat `Task` and `Agent` as one (`_shared/intake/readers/claude-code.ts`, `claude-code-export.ts`).

## Old `finishes` values, for AG-09

AG-09 Part 2 reads old values as this table maps them. Read, never rewritten. "Schedule ends" is always Not recorded: nothing stored it.

| Stored | What ends each run? | Limit |
| --- | --- | --- |
| nothing | Not recorded | none |
| `once` | It returns its output | none |
| `condition`, with its `detail` | A condition is met: the detail | `at_most` n, see below |
| `goal` | A condition is met: "A goal was reached" | `at_most` n, see below |
| `ongoing`, with its `detail` | It keeps running; the detail stays as its ongoing goal | none |
| no new keys, old `runs` | As `behaviourFromRuns` reads it today, then this table | `runs` "at most n times", the same way |

`at_most` counts rounds of whatever the condition checks. The README's table turns it into "At most 3 review cycles", so it reads as kind review cycles. That can be wrong for a condition that is not a review ("until the tests pass"). See Questions.

## Decisions taken without asking

- **The five words with no row yet go in a table of their own** in CONNECTIVITY.md, "Agents and teams (AG series)", with the word each replaces. "Built in this session" already had a row, so that row changes.
- **"Built in Session 2" stays as it is.** The README changes only "Built in this session". AG-01 should decide on `builtIn` and `builtInSetup` when it renames the heading.
- **"Runs in" is already gone from the screen:** the field reads "Harness" (`HARNESS_COPY.label`) since SV-27. AG-07 changes that label, not "Runs in".
- **Each changed fact was read again at its source today**, so `checked` is 22 December, not the audit's 16 December.
- **AutoGen's date is the audit's.** Its page says archived, without a day.
- **AG2 is a fact of its own,** and so are saved prompts: ten facts for the prompt's eight lines, one source each.

## Plan

- Part 0: this file -> verified by: reading it against the code (above).
- Part 1: the six words in CONNECTIVITY.md -> verified by: `git diff` touches only those rows and their table; no file under `src` changes a word.
- Part 2: `src/lib/agents/changedFacts.ts` -> verified by: `src/lib/agents/changedFacts.test.ts` (every fact listed once, each with a source and the day it was read).
- Part 3: `e2e/agents/frames.spec.ts` from the reference, skipped unless `AG_FRAMES=1` -> verified by: run once without the variable (skipped) and once with it (passes); `npm test`, lint, typecheck.
