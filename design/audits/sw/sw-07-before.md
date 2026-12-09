# SW-07 before: Tool and Agent progressions

Branch: `claude/keen-maxwell-vddblb` (the branch this environment requires, not `sw-07-tool-agent`).

SW-06 (#580) and SW-06a (#581) have merged into main (`e1c2428`). SW-06b has only its Part 0 on main (`sw-06b-before.md`); it touches access names and three tests, nothing SW-07 relies on, so SW-07 runs now and SW-06b stays open.

## Assumptions (checked at `e1c2428`)

- `ProgressionWindow.tsx` and `progressionModel.ts` (SW-06) take questions with `render`, `answer`, `required`, `shownWhen`, a review with Edit, More detail, Skip through `snapshot` and `restore`, and `held` to open on the review. `SessionDialog` is the one caller. They are used as they are.
- Node payloads are free JSON (`build_nodes.payload jsonb`). No schema validates a payload's keys: the client checks them through `cleanExtras` (`tileExtras.ts`), with cleaners each module registers (`registerCleaners`). So every new key is stored in the node's payload beside the existing ones, read defensively. **No migration.**

### The Tool window (`AddToolDialog.tsx`, edit through `ToolEdit` in `TileEditDialog.tsx`)

| Field | Stored key (integration node `payload`) | Writer | Question |
| --- | --- | --- | --- |
| App | `service` | `addToolTile`, `onFields` | 1 Which app? (required) |
| Connection method | `connection` | `addToolTile`, `onToolConnection` | 2 How was it connected? |
| Where it ran (MCP, edit only today) | `runs_at` (`web`, `local`) | `onToolConnection(id, connection, runsAt)` | 2, the second control for MCP |
| Actions performed | `scopes` | `onFields` | 3 What did it do? |
| Permissions | `permissions` (`read`, `write`, `delegated`) | `onExtras` (`toolRows`) | 3 (read or write) and 4 (account) |
| Whose account (new) | `account` (`own`, `shared`, `service`, `none`) | `onExtras` | 4 Whose account did it use? |
| Required plan | `plan` | `onExtras` | 5 What does it need? |
| Setup steps | `setup` | `onExtras` | 5 |
| Alternatives | `alternatives` | `onExtras` | 5 |
| Tools used, Used by, runtime (edit only) | read only, `RuntimeBlocks` | | review, More detail |

- **`app.transport` is `runs_at`.** An MCP server's "where it ran" is already stored as `payload.runs_at`, `web` or `local` (`toolConnectionOf`, `setToolConnection`, `TOOL_RUNS_AT` in `graph.ts`), and the edit window asks it as "Where it ran". "Local (stdio)" and "Remote (HTTP)" are the same fact. A second key would make two answers that can disagree, so question 2 asks it once, with the prompt's two labels, stored in `runs_at` (`local`, `web`). Reported under Differences.
- **The permission mapping.** One pure function, `toolAccessOf(payload)` in a new `lib/build/toolAccess.ts`: `read` reads Read only; `write` Read and write; `delegated` Read and write with "The builder's own account". `account` wins where it is stored. A saved tool writes `permissions` (`read` or `write`) and `account` only when the answer changed, so a `delegated` tool saved unchanged keeps `delegated`.

### The Agent window (`AddAgentDialog.tsx`, edit through `AgentEdit`)

| Field | Stored key | Writer | Question |
| --- | --- | --- | --- |
| Type (Add only) | node type `agent_config` or `team` | `addAgentOrTeam` | 1 (Add only, above the name) |
| Name | node `title` | `addAgentOrTeam`, `onRename` | 1 What is it called, and what is it for? (required) |
| Purpose (new) | `purpose` | `setExtras` on add, `onExtras` | 1 |
| System instructions | `instructions` (agent), `system_prompt` (team) | `addAgentOrTeam`, `onInstructions`, `onExtras` | 1, in the notepad layer |
| Trigger (Add), How did it run (edit, `RunsGroup`) | `runs` (`Runs`) | `addAgentOrTeam`, `onRuns` | 2, 3, 4 read it through the mapping; new keys written |
| Starts (new) | `starts`, a list of `{ on, detail? }` | `onExtras` | 2 When does it start? |
| Finishes (new) | `finishes`, `{ how, detail?, at_most? }` | `onExtras` | 3 When does it finish? |
| How many at once | `at_once` (new, see Differences) | `onExtras` | 4 How many at once? |
| What it changes each round (edit) | `changes_each_round` (`onAgentNotes`) | `onAgentNotes` | 3, under the condition |
| Channels that start it (edit) | `runs.channels` | `onRuns` | 2, under the event or all the time |
| Models, Runs in, Available tools, Memory, Helpers | `setup` keys (`harness`, `models`, `toolRefs`, `memory`), runtime `helpers` | `addAgentOrTeam`, `onAgentSetup` | 1 (models, as today beside the name) and 5 What can it use? |
| Approvals | `approval_mode`, `reviewer_model` (`AgentRuntimeFields`) | `onExtras` (`approvalsPatch`) | 6 What could it do without asking? |
| Limits, Output and destination, Sample transcript, Trace link | `limits`, `output`, `sample`, runtime `traceUrl` | `setExtras`, `onExtras` (`agentRows`) | 7 What did it produce? |
| Orchestration pattern (team) | `pattern` | `setExtras`, `onExtras` | 7, for a team |
| Model run, runtime section, team work, Inside, Uses, Used by, runtime blocks (edit) | many | their own handlers, as today | review, More detail |

- `payload.runs` (`RunsHow` in `graph.ts`) is read by about twenty places (`step.runs`: `runsLabel`, `readerSteps`, `tileLines`, `buildSummary`, `tileSections`, `derive.ts`, `architectureMap.ts`, `setupPrompt.ts`). So that every reader agrees (Decision 18): one pure module, `lib/build/agentBehaviour.ts`, reads `starts`, `finishes` and `at_once` when any is stored, else maps `runs` as the prompt says (`behaviourFromRuns`). `parseStep` (`graph.ts`) sets `step.behaviour` from it, and `step.runs` to the nearest `Runs` of that behaviour (`runsFromBehaviour`), so the readers that still switch on `runs.how` read the new answers without each being rewritten. The stored `runs` is never rewritten.
- **"How many at once" has no key in the prompt's list.** `runs.count` held it. It is stored as its own key, `at_once` (2 to 20), beside `starts` and `finishes`, and read by the same function. Reported under Differences.
- `runsLabel(runs, behaviour?)` reads the new keys when they exist. Old agents read exactly as before.
- **Approvals.** A session's approvals are `sessions_meta[key].approval_mode` (`SessionGroup.extras`); `sessionApprovals` already makes the session's win over the agent's own. Question 6 opens on the session's answer ("From Session 2: Asks before risky actions") with Change for this agent, which writes the agent's own `approval_mode`. The runtime section's own Approvals field is hidden in this window so it is asked once.
- **Teams.** An agent inside a team (`view.parent`) opens questions 2 to 4 on the team's answers with Change. `AgentView` gains `sessionApproval` and `teamBehaviour`, worked out in `detailsView.ts`.
- Copy with run or runs: "Sample run" becomes "Sample transcript" (the field is a transcript and a trace link), "Stored between runs, and where" becomes "Kept between sessions, and where". CS-15 has no replacement table entry for either, so these are the nearest words, listed in the report.

### The rest of the site

| Reader | Today | After |
| --- | --- | --- |
| Activity (`activityModel.ts`, `ActivityPage.tsx`) | no agent behaviour drawn (Synth 12 removed runs) | nothing to read; said in the report |
| Trust line (`trustBoundary.ts` `actsOf`) | an agent's `tool_permissions` `write` or `delegated` | the same, and the tool tile's `account` through `toolAccessOf`: Read and write with the builder's own account reads "acts as the builder" |
| Export, Markdown (`portable.ts` `payloadLines`) | every payload key, humanised | `account`, `purpose`, `starts`, `finishes`, `at_once` under their labels, and `permissions` through the mapping |
| Copy for AI (`readerSteps` `stepsMarkdown`) | `stepRunsLabel` | reads `step.behaviour` through `runsLabel` |
| `copyText.ts` | a clipboard helper, holds no words | nothing to change |
| Comparing (`changeSet`, `serialiseChangeSet`, `matchNodes`) | every payload key compared | the same; a change only to a new key gets its own Δ line ("Changed when Ticket router starts") |
| Builds filters (`derive.ts` `triggerOf`) | `runs.how` | the behaviour's starts |

## Plan

- Part 0: this file -> verified by: read against the code above.
- Part 1: `toolAccess.ts` (labels, `toolAccessOf`, `accessPatch`, cleaner for `account`); `AddToolDialog` on `ProgressionWindow`, five questions; `ToolEdit` passes its edit-only blocks to More detail; reader mode and the tile read the mapping -> verified by: `toolAccess.test.ts`, `AddToolDialog.test.tsx` (same payload, new key, an old `delegated` tool opens on the review filled).
- Part 2: `agentBehaviour.ts` (labels, readers, `behaviourFromRuns` for every `RunsHow`, `runsFromBehaviour`, `behaviourLabel`, cleaners); `AddAgentDialog` on `ProgressionWindow`, seven questions; `AgentEdit` passes its blocks to More detail; `runsLabel` reads the new keys -> verified by: `agentBehaviour.test.ts`, `AddAgentDialog.test.tsx`.
- Part 3: an agent in a team opens questions 2 to 4 on the team's answers -> verified by: a test in `AddAgentDialog.test.tsx`.
- Part 4: trust line, export, Δ lines, Builds filters read the mapping -> verified by: `sw07Readers.test.ts`.
- Part 5: phone at 390 in both themes -> verified by: pictures.
- Part 6: Playwright (keyboard only), dev page `?window=tool`, `agent`, `edit-tool`, `edit-agent`, pictures in `design/audits/sw/sw-07/`; `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`.

## After (what changed from the plan)

- `runsOfPayload` (agentBehaviour.ts) is the one reader the old `runs` readers use: the architecture map, the setup prompt and
  `triggerOf` in `classify/derive.ts` (so the Builds filters too). It gives the nearest `runs` of an agent saved with the new keys.
- Activity reads no agent's behaviour, so it has nothing to change.
- Use this carries words, model and tool only; `takeSuggestion` spreads the payload, so an agent's `starts` and `finishes` survive it.
  A change to `starts` alone shows as its own Δ line when comparing ("Changed when Ticket router starts").
- `START_DETAIL_MAX` and `FINISH_DETAIL_MAX` read graph.ts's limits through getters: graph.ts imports agentBehaviour.ts, and a
  page that loaded agentBehaviour.ts first threw "Cannot access 'WHEN_DETAIL_MAX' before initialization".
- The phone sheet (`stepSheetStyle`) has a bottom scroll padding the height of its sticky footer, so a field focused with the
  keyboard open (At most) scrolls clear of Back, Skip and Next.
- `editTitle` says a piece with only its default name once ("Agent 5", not "Agent 5 · Agent 5").
