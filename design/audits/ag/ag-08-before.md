# AG-08: teams, before

What the code says today, read on 22 December 2026 at the end of AG-07.

## The patterns

`AGENT_PATTERNS` (`src/lib/build/tileExtras.ts`), stored as `payload.pattern` on the team. Labels from `AGENT_PATTERN_LABEL`, lines from `TEAM_DIALOG_COPY.patternLine` (`AddTeamDialog.tsx`).

| Stored | Label | Line |
| --- | --- | --- |
| `sequential` | Sequential | Each agent takes the work in turn |
| `lead` | Lead with delegates | The lead hands work to the others and collects it |
| `parallel` | Parallel then merged | They work at the same time, then the work is put together |
| `review` | Writer and reviewer | One writes, another checks and sends it back |
| `handoff` | Agents hand off to each other | Each passes the work on when its part is done |
| `group` | Agents talk in one group chat | They talk it through in one shared chat |

One is chosen, and nothing says who does what.

## What a team stores

- **Agents:** its child nodes, in position order. The Team window asks for two or more and says "The first is the lead."
- **Lead:** not stored. The List tags the first agent "Lead" and puts "Handed work to" over the rest.
- **Workspace:** `payload.workspace = { kind, merge?, merged_by? }`, merge only for Git worktrees and a shared folder.
- **Finish:** `payload.on_finish = { how: lead_merges | kept | builder, detail? }`.
- **How many at once:** `payload.at_once`, 2 to 20 (`RUNS_COUNT_MIN`, `RUNS_COUNT_MAX`). On an agent 0 follows its team and 1 is its own "One".

## The Map

- The Architecture view (`layoutArchitecture`) draws a team as one box and each of its agents as a box under it, in one column.
- Between agents it draws an agent's own handoff rules (`handoffs`), and a dotted "mentions" where instructions name another agent.
- The pattern is a word in the team's box. No line comes from it.
- The Sessions view draws a team as one piece, so it has no agents' boxes to join.

## Assumptions

- `pattern` stays stored as the layout the sentences started from, so a reader of the old key still works. It goes once the sentences no longer hold what that layout needs.
- `delegate` is a new value. `handoff` never said who to whom, so it reads as one plain sentence, draws no connection, and is not offered.
- An earlier team's first agent is its lead only where it was saved so: `lead`, or "The lead merges the work".
- `on_finish` keeps its own words until the question is answered again. It is then replaced by `output`.
- "How many ran at once" stays in `at_once`, with AG-04's states for "Chosen during the run". The limit is a new key, `at_once_limit`.
- Merging Git branches stays in `workspace`, and is asked under "Combined by code".
- Describe it asks `describe-step` for one line per thing that happens. Each line becomes a sentence in the browser. With Describe it off, the builder's own lines are read the same way and nothing is sent.

## Plan

- Part 1: `teamLinks.ts` with the stored shape, its reading, cleaning and redaction -> verified by: `teamLinks.test.ts`
- Part 2: six layouts that write links; old patterns read as links -> verified by: `teamLinks.test.ts`
- Part 3: the screen, its chips, Describe it instead, Add a sentence -> verified by: `AddTeamDialog.test.tsx`, `e2e/agents/team.spec.ts` against `06`
- Part 4: optional lead, the one-agent note, the two counts, the output question -> verified by: `AddTeamDialog.test.tsx`, `agentBehaviour.test.ts`
- Part 5: sentences in the List, connections on the Map -> verified by: `architectureMap.test.ts`, `BuildList` tests, `e2e/agents/team.spec.ts`
