# AG-07: the tile and the panel, before

Read on 22 December 2026, on `claude/focused-carson-3miwwt`, after AG-06.

## Every line the agent and team tiles draw

`BuildList.tsx` is `src/pages/site/compose/BuildList.tsx`; the build page draws the same component.

| Line | Agent | Team | Where |
| --- | --- | --- | --- |
| Kind line | "Agent · v2 · Opus 5.5" (the version only once there is one) | "Multi-agent team · Parallel then merged" | `typeLineOf`, `src/lib/build/tileLines.ts:52`; `cardLayoutOf`, `cardLayout.ts:104`; drawn at `BuildList.tsx:2220` |
| Title | its name, else "Agent 5" | its name, else "Team 3" | `TileTitle`, `BuildList.tsx:2222` |
| Route line | harness › model, only with a saved route or recorded tools | none | `routeLineOf`, `routeView.ts`; `RouteLine.tsx:69`, drawn at `BuildList.tsx:1534` (phone) and `1559` |
| Used tools, Show calls | when recorded | none | `RouteLine.tsx` |
| Instructions | their first line, on the notepad | none | `BuildList.tsx`, `agent-instructions-line` |
| Rules followed | each rule | none | `AgentRules` |
| How it starts | "Event · a calculation is saved" | the same, `runs-line` | `triggerLine`, `stepRunsLabel` |
| Apps | up to 3 logos with names | none | `agent-tools` |
| Agents | none | name, "Lead", harness and model for each | `TeamAgents` |
| Workspace and instructions | none | `TeamHead`, `src/components/build/teamLines.tsx` | |
| Answer shape, costs, outside content | when said | the first two | `ShapeChip`, `TileCostLines`, `OutsideWarning` |
| Inside | 5.1 Instructions, then its prompts | each agent, "Handed work to" before the second | `container-inside` |
| Foot | "1 prompt · 2 helpers" | "3 agents · Event trigger" | `footerFactsOf`, `tileLines.ts` |

## Every section of their panel

From `AGENT_SECTIONS(team)`, `src/lib/build/tileSections.ts`, in order: Models (or Route), System instructions, Available tools, When it starts, Memory, How the model was set up, Helpers, Limits, Output and destination, Sample transcript, Orchestration pattern (a team), Inside, Inputs, Outputs, Note, Only when, Defined in, Trace link, How to install, Answer shape, Build cost, Ongoing cost.

Then, from `AgentTeamDetails.tsx` in its own chunk: Access, Hands off to, Mentions not matched, Trust boundary, Source (the file and its text), Previous versions. Last, colour and linked text (`DetailsReferences.tsx`).

The build page's window (`src/components/build/PartWindow.tsx`) draws an agent's harness, trace, defined in, helpers, answer shape, copy buttons, instructions, trigger, models and tools, then `partFieldsOf`'s rows; a team's agents, then its rows. It never sees the payload, so it says no source, no access and no state.

## Assumptions

- `sectionsOf` keeps its order: the build format reads it. The four sections are a separate reading over it.
- The kind line stops saying the model where the line under the title says it. On the map, which draws no such line, it stays.
- A version of 1 is not drawn on the tile (AG-01's decision), and Version is a row of Setup from version 2; the head says v1.
- A source is said only where one is stored, or where the value is its session's or its team's. Nothing is guessed.
- A team has no Access of its own but where its agents worked, so that is its Access line.
- "Not recorded" is said for Harness, Model, Tools, Starts and Output. Limits, tasks and instructions are left out when there are none: an agent can have none.
- To a reader, "You said" is "The builder said".
- The edit windows' own words are AG-09's, except a label the panel shares with its window.

## Plan

- Part 1: the tile's line, `routeView.ts`, `tileLines.ts`, `RouteLine.tsx`, `BuildList.tsx` -> verified by: `agentPanel.test.ts` and `BuildList` tests.
- Part 2: `src/lib/build/agentPanel.ts` (pure), `AgentPanelBlock.tsx` (drawn), `DetailsPanel.tsx`, `AgentTeamDetails.tsx` -> verified by: `agentPanel.test.ts`, `agentPanel.ui.test.tsx`.
- Part 3: the words -> verified by: the tests that asserted the old ones.
- Part 4: `PartWindow.tsx`, `readerSteps.ts` -> verified by: `agentPanel.ui.test.tsx`, `e2e/agents/tile-and-panel.spec.ts`.
