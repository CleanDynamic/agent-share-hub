# LP-01 plan

Display only. Checked on `claude/nice-planck-6x4xwz` after LP-00.

## Assumptions

- The four counts are AG README Decision 5's. A count is said only when something stored it: a missing one says nothing, and "Not recorded" is for a count somebody stored as such.
- "The session head's facts line" is the line `SessionLines` draws under the head, in the composer and on the build page. It was two lines (the facts, then "At the same time as Session 5 and Session 6 · own copy: ..."); the prompt asks for one.
- A session's cost, tokens and access stay where they are.

## Plan

- Part 1: `src/lib/build/agentCounts.ts` says each count in its own words, and every place that shows one reads it: the tile (`stepRunsLabel`, `triggerLine`, `teamLineOf`, the tools line), the window (`partFields.ts`, `tileSections.ts`), the agent dialog and the copied text (`portable.ts`) -> verified by: `agentCounts.test.ts`, and the tests that named the old words.
- Part 2: `besideOf` in `sessionFacts.ts` and `SessionFactsLine.tsx` -> verified by: `sessionFacts.test.ts`, `together.ui.test.tsx`, `lp01.test.tsx` (the fixture's Session 4, and a press on "6").
- Part 3: `subagentFactsIn` in `stepModels.ts` and `PromptFacts` in `FullPromptWindow.tsx`; `payload.tokens` on a subagent -> verified by: `stepModels.test.ts`, `lp01.test.tsx`.
- Part 4: the tests above, the walk's LP-01 step, pictures at 1440, 1180, 900 and 390 in both themes in `design/audits/lp/lp-01/`.

## What counts said before

| Where | Before | Now |
| --- | --- | --- |
| An agent that ran several at once: tile, window, map, dialog | "Several at the same time · 4" | "4 ran at once" |
| The limit at once (`at_once_limit`) | In the panel's rows and the copied text only | On the tile and in the window too: "At most 10 at once" |
| A team of one setup | "1 worker setup × 120 runs", though 120 is how many ran at once | "1 setup · 120 ran at once" |
| The tools line's delegations | "2 delegated agents" | "2 agents started" |
| The agent dialog's answer | "Limit: 10" | "At most 10 at once" |

## Differences from the prompt

| Difference | What was done |
| --- | --- |
| Nothing stores "2 setups" as a count: a setup is a node. | Counted from the agents in the team, and only said when one of them also carries a count to keep apart. A plain team still says "3 agents". |
| "20 agents started" is on the link, not on an agent, in the sample data. | LP-05 draws the link; the words are ready in `countSaid("started", 20)`. |
| `ownCopy` does not say whether it is a branch, a folder or a repository. | Shown as stored, in the data font, with no word before it. |
| A subagent stored no tokens. | `payload.tokens`, a whole number, additive. The step's own tokens are never added. |
| Session 2's line named the same model twice. | "GPT-5.5 for 6 subagents". |
| A press on a step opens the step viewer, not the prompt window. | The same Facts are in both. The side panel stays short, as it is. |

## Done

- **Part 1:** every count of agents says what it counts. The four sets of words are in one file, so LP-05 and LP-06 can use them as they are.
- **Part 2:** one facts line under a session's head, in the composer and on the build page: today's facts, the branch or folder in the data font, "Ran beside Sessions 5 and 6" with each number a link, "In the background". The session's window keeps the full set.
- **Part 3:** a step with subagents lists Planner model, Subagent model and Tokens with how many recorded them, in the step viewer and the prompt window.
- **Part 4:** `agentCounts.test.ts` (6), `stepModels.test.ts` (3 new), `lp01.test.tsx` (3), the walk's LP-01 step at 1440 and 390. Pictures: `design/audits/lp/lp-01/`, 24, both themes, four widths.

## For Miles

- **Answered and done.** "Isolation: git worktree" stood before the branch on the session's line. Every isolation value (git worktree, container, virtual machine, no isolation) is now in the session's window, under "Own copy of the code", with or without a branch. The line keeps the branch or folder, "Ran beside ..." and "In the background". The composer's details panel and session window say it in the same place. "Where it worked" keeps the environment and whether it could install packages. The question "Where did it run?" still asks for it, and it can be changed beside Own copy of the code too.
