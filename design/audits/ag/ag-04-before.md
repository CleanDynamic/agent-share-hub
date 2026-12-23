# AG-04 before: how the review lists answers

Read on 22 December 2026, after AG-03.

## How it lists them

`ProgressionWindow.tsx` draws one review for every progression. One row a question: the question's whole title, its answer in one line, Hide (an optional question), Edit.

- An agent's questions its path did not ask are rows under More detail (`aside`), in the same shape.
- The rows are one list, answered first. Nothing says what kind of answer each is.
- One question can hold several answers in one line: "Claude Code · Haiku 5.5".
- Instructions are written out whole.

## Where an answer came from

Said in three places only, none of it stored:

| Words | Where | When |
| --- | --- | --- |
| From your description | the review's note | an answer Describe it found, until it is changed |
| From Session 8 | the approvals answer | an agent follows its session |
| From the team: … | starts, finishes, at once | an agent follows its team |

## The states there are

`src/lib/classify/states.ts` has four, with their words: Not recorded, Unknown, Not applicable, Not shared. They are the classification's. In the Agent and Team progressions:

- Not recorded shows on an answer left empty. Nothing is stored for it.
- Not shared is one checkbox, on a subagent's own work (`internals: "not_shared"`).
- Unknown and Not applicable cannot be chosen.
- Nothing says "Chosen during the run" or "Some of it".
