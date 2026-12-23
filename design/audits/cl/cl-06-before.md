# CL-06: before

Read against main at `457b3570` (23 December 2026). CL-00 to CL-05 and AG-00 to AG-09 have merged.

## Assumptions

- **The Manual step for a person approving** is a `manual_step` with `payload.gate = { approves, by, reviewer_agent?, blocks, reason? }` (`teamFields.ts`, `gateOf`). `approves` is the builder's words for what is approved, up to 80 characters. `blocks` holds the ids of the steps that wait. `by` is the builder, the client, someone on the team, or a **reviewer agent**: that last one is a model, so it never covers an action.
- **The Check for a model reviewing** is an `eval_run` with `reviewer: "model"` and `reviewer_model` (AG-05). `tests` names the tile it tests. The other reviewers are people, but a Check still never makes a human review here.
- **Tool calls** are `payload.tools_used` (`{ name, calls?, targets?, from? }`) on a prompt, an agent or a code tile, by the harness's own names. The categories are in `src/lib/tools/builtInTools.ts`: Read files, Write files, Shell, Web search, Web fetch, Delegate, Plan, Ask, Schedule, Browser, Code execution, Other. An agent also lists what it could use (`built_in_tools`), its tool tiles (`tools`), and what it may do with each (`tool_permissions`: read, write, delegated).
- **The harness's own approval modes** are in `src/lib/tools/modes.ts`. An agent stores `own_mode: { harness, name }`, and beside it `approval_mode` (full, risky, every, reviewer) only where the mode's page plainly says one of them.
- **An agent's version** records its tools and access: `SETUP_KEYS` in `agentVersions.ts` has `tools`, `tool_permissions`, `approval_mode`, `own_mode`, `sandbox` and `network`. The payload itself is the version now, so that is what is read.

## Differences

- **Branch.** This session must work on `claude/ecstatic-cerf-t2sdk0`, for CL-06 to CL-08 together.
- **No tile says it belongs to the result.** Nothing stores the scope of an agent. It is worked out: an agent or a team is part of the result when a session made it (`made_by`, AG-01) or when it starts on its own. Where the builder counted a result that runs with AI (an agent, a workflow, an assistant), and nothing says which agent that is, every agent that is not a subagent is.
- **A tool category says nothing of email or payments.** AG's categories are the harness's own tools. Which services send, spend or move a device is a short table of tool names in `actions.ts`; any other tool with Read and write changes records.
- **Two lines can both be true.** "Approval before each action" and "Approval for selected actions" both hold when every consequential action is covered and another agent works with no approval. The unit test in the prompt asks for the second, so that is given.
- **"Asks before risky actions" gives no value.** Which actions are risky is not recorded, and missing is never no.
- **Review replaces Human oversight.** `migration.csv` splits `oversight` into the register's `review`, so the rules now write `review`. A stored `oversight` still reads as it did until its build is opened again.
- **What a Manual step reviews is in its words.** There is no field for a sample, an exception or stopping a run. Those are read from its title and lines, and only when it says so.

## Plan

- Part 1: `src/lib/classify/actions.ts`, what each action is and whether a person approves it; `derive.ts` writes the list, the state and the lines -> verified by: `actions.test.ts`.
- Part 2: `src/lib/classify/review.ts`, the Review list from Manual steps; a Check by a model gives AI-graded evaluation -> verified by: `review.test.ts`.
- Part 3: an autonomy value with no action facts is the old guess: read as "choose again", kept until answered; the `autonomy` and `oversight` rows go live -> verified by: `record.test.ts`, `ruleTests.test.ts`.
- Checks: `npm test`, lint, typecheck.
