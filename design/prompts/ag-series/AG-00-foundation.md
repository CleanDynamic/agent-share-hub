# AG-00: foundation

Branch `ag-00-foundation`. Pull request title: **AG-00 agents and teams foundation**.

Nothing visible changes.

## Part 0

Plan file. Under `Assumptions`, check and record:

- **`AddAgentDialog.tsx`:**
  - its six questions;
  - `AddAgentInput`;
  - the Single agent / Multi-agent team choice and why the team shows "Not available yet";
  - "Add as an agent" (`AgentSeed`).
- **`AddTeamDialog.tsx`:**
  - its five questions;
  - "The first is the lead.";
  - "A team has two agents or more.";
  - the patterns and their lines;
  - the workspace and merge fields.
- **`src/lib/build/agentBehaviour.ts`:** `AGENT_STARTS`, `AGENT_FINISHES`, `atOnce` and its 2 to 20 range.
- **`src/lib/build/agentFields.ts`:**
  - `APPROVAL_MODES`;
  - `APPROVALS_COPY.withHarness`;
  - each harness's own mode note (where it is read from);
  - `ModelRouting`.
- **`src/lib/build/helpers.ts`:** `Helper` and its jobs.
- **`src/lib/build/tileExtras.ts`:** `AGENT_PATTERNS` and their labels.
- **The progressions:**
  - `ProgressionWindow`;
  - `progressionModel.ts`;
  - SW-09's Describe it and how found answers go into the controls (`describeIt`);
  - its flag.
- **Display:**
  - how an agent tile and its details panel are drawn (`AgentTeamDetails`, `DetailsPanel`);
  - "Built in this session" (`PartWindow`, SW-05).
- **What RT left in place:** what RT-01, RT-03, RT-04 and RT-06 left in place that this series builds on (jobs, custom entries, the connection screen, subagents).

## Part 1: the words

Change the six words in the series README's table, in CONNECTIVITY.md's terms, with a line saying they replace the old ones. Change no screen yet.

## Part 2: facts that changed

Write `src/lib/agents/changedFacts.ts`. It holds the facts the audit found changed, each with its source and date. Later prompts use it so imports and labels stay right:

- Claude Code's subagent tool is `Agent`; `Task` is its older name.
- Claude Code subagents can start subagents.
- Agent teams are experimental, and each teammate is its own session.
- AutoGen was archived on 20 November 2026; AG2 is a separate project.
- OpenAI Agent Builder and the Agents SDK's saved prompts ended on 30 November 2026.
- MCP sampling is deprecated from protocol version `2026-07-28`.
- Deep Agents' planning is opt-in from v0.7.
- Zapier Agents are moving into AI by Zapier steps.

A test checks each has a source.

## Part 3: the walk

- Copy `design/reference/agents/source/frames.spec.ts.txt` to `e2e/agents/frames.spec.ts`.
- Mark it `test.skip` unless `AG_FRAMES=1`.

## Checks

`npm test`, lint, typecheck.
