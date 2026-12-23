# AG-02 before: what Add an agent asks

Read on 22 December 2026, after AG-01.

## Today

**Agent progression** (`AddAgentDialog.tsx`), one list for every agent:

| Question | Fields |
| --- | --- |
| What is it called, and what is it for? | Single agent or Multi-agent team; name; purpose; instructions |
| When does it start? | starts, each with its line |
| When does it finish? | finish, its line, at most |
| How many at once? (a schedule, an event or a script) | count |
| What can it use? | models, where it runs, tools, memory, helpers |
| What could it do without asking? | approvals |
| What did it produce? | output, limits, transcript, trace |

**Team progression** (`AddTeamDialog.tsx`): agents, together, where, when, finish. Five questions.

**A subagent** (`AddSubagentDialog.tsx`): one form, opened from a step.

**A change to an agent**: only the agent's own window, from its tile.

## What each path needs

| Path | From what is there | New |
| --- | --- | --- |
| Used | name, purpose, where and models, approvals, produced | the first question's words |
| Made | name, purpose, instructions, where and models, tools, approvals | each on its own screen |
| Change | the agent window's fields and its save, with AG-01's version | which agent; what changed |
| On its own | starts, finishes, produced | which agent, or a new one |
| Inside a step | `addSubagent` and its fields | which step |
| Team | the Team progression | nothing |

## Assumptions

- "What it did" is kept in `purpose`, the one line an agent has about its work. No new key.
- An agent added from inside a team keeps today's full list of questions: AG-08 rewrites teams.
- A run of an agent that is in the build is recorded on that agent: there is no separate run in the stored shape. When it changes how the agent starts or ends, AG-01's rule keeps the setup before it.
- A new agent on "A run that started on its own" is not asked its model, so none is stored. Today the writer refuses that and the window would store a default nobody chose.
- Nothing is chosen on the first screen, so no path is recorded by accident. "Add as an agent" starts on "An agent I made", since it brings instructions.
- Questions a path does not ask are rows under "More detail" on the review, each with Edit: one thing a screen still holds.

## Plan

1. `AGENT_PATHS` in `progressionModel.ts`: a path is its list of question ids, and the count is that list's length. Two marks on a question: `lead` (before the questions, never counted) and `aside` (only under More detail).
2. `AddAgentDialog.tsx`: the first screen, the paths' screens, and saving to a new agent, an agent in the build or a step.
3. `SandboxPage.tsx` gives it the build's agents and steps. "Not available yet" and the Type cards go.
4. "Paste its file instead" is written and hidden until AG-03 gives it something to open.

## After review (22 December)

- **A run of an agent that is there is kept apart from its setup.** An answer the agent did not have is filled in, with no new version. The same answer saves nothing. A different one asks "Did the agent change, or just this run?". Only "The agent changed" changes the agent, under AG-01's rule for keeping versions. "Just this run" adds a line to the step's note. There is no run record.
- **"A team" is shown switched off, with "Not available yet",** when the site's `team` type is not switched on.
