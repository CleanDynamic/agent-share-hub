# AG-02: "What are you recording?"

Branch `ag-02-paths`. Pull request title: **AG-02 one question picks the path**.

Match `01-proposed-what-are-you-recording.jpg`.

## Part 0

Plan file. Record:
- the Agent and Team progressions' screens and which fields each asks;
- what every path in Part 1 needs from them.

## Part 1: the paths

The first screen of Add an agent becomes "What are you recording?". It has six answers, as radio rows. Each row has one muted line under it, and its question count on the right:

| Answer | Line | Asks |
| --- | --- | --- |
| An agent I used | Its setup and what it did | what it's called and what it did; where it ran and its model; what it could do without asking; what it produced |
| An agent I made | Its setup, to share or reuse | its name and purpose; its instructions; where it ran and its model; its tools; what it could do without asking |
| A change to an agent | A new version of one in this build | which agent; what changed |
| A run that started on its own | On a schedule, an event or in the background | which agent or a new one; what starts it; what ends each run; what it produced |
| Work an agent did inside a step | A subagent or a delegated task | which step; what it was asked and what came back |
| A team | Agents working together | opens the Team progression (AG-08) |

- Each path is a list of question ids in `progressionModel.ts`. The count shown comes from that list.
- Questions the path doesn't need are not asked. Their fields stay reachable from the review's "More detail".
- "A team" is available here. The "Not available yet" note goes.
- "Work an agent did inside a step" adds RT-06's subagent node under the chosen step.
- "A change to an agent" saves a new version (AG-01).

## Part 2: below the answers

After a rule, add "Paste its file instead", with "From .claude/agents, .codex/agents or .cursor/agents. Read, never run." AG-03 makes it work. Until then it is hidden.

## Part 3: editing

- Editing an existing agent opens on the review (AG-04), not on this question.
- An agent made before this series opens on the review with its fields as they are.

## Checks

- **Unit tests:**
  - each path asks exactly its questions;
  - the count matches the path's list;
  - Team opens the Team progression;
  - the inside-a-step path makes a nested node.
- **Playwright:** `e2e/agents/paths.spec.ts` takes `01` beside the reference.
