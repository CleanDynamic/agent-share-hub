# Series LP-00 to LP-13: loops, parallel sessions, planners and fan-out

People now design loops that prompt their agents, run several harnesses at once in separate worktrees, have a strong model plan for cheaper subagents, and start many agents from a template. OpenBuilds can record the pieces of all of this (AG's agents and team sentences, RT's subagents, sessions' `parallelWith` and `ownCopy`, TR's commands and plans), but the page tells every build as one column in time order, and almost none of it can be made by hand. When this series is done:

- **Relationships are drawn.** Sessions that ran beside each other, a loop and its turns, the agents a step started, and the step where work came together show as folded groups in the column, linking to pieces that keep their one home.
- **Everything can be made by hand.** Each group has a short question flow in the composer, from the session menu, the step menu or Add step. Imports propose the same groups for the builder to confirm.
- **Copy hands over what runs.** The hook, agent file, script or workflow, with what it needs, not a transcript.
- **Counts say what they count**, and models, tokens and time stay facts.

The reference is `design/reference/loops/`: its README holds the decisions, the stored shape, the words, the join table, the import rules, Copy per harness and the sample data; `pictures/` is the target; `research/` holds the brief and the report behind it.

This file is `design/prompts/lp-series/README.md`. Every prompt sits beside it as `LP-nn-<name>.md`. Every prompt reads first: this file, `design/reference/loops/README.md`, `design/prompts/ag-series/README.md` (and AG-08 for links), `design/prompts/tr-series/README.md`, `design/prompts/cs-series/CONNECTIVITY.md`.

## When it runs

- **After AG-08 and TR-10 have merged.** LP builds on AG-08's links, AG-01's setup versions, RT-06's subagents, TR's pieces inside steps, TR-04's inputs by id and TR-10's composer. If either is missing, LP-00 stops at Part 0 and says so.
- **With MC.** LP-07 and LP-08 change what MC-04's format and MC-11's readers produce. Whichever runs second reads the other's shapes from the reference READMEs.
- **Migrations.** None expected: links go in `builds.making.links` and sessions already store `parallelWith`. LP-00 confirms; if it finds a reason for a table, LP-04 writes it for Miles to apply and works with it absent.

## How every prompt works

As the SW README says ("How every prompt works"): branch `lp-nn-<name>`, plan file `design/audits/lp/lp-nn-before.md`, pictures in `design/audits/lp/lp-nn/`, walks under `e2e/loops/`, one pull request titled as the prompt says, the report at the end of its description under `Done`, `Differences` and `For Miles`.

These prompts were written against main at `8f67a3f4f` (19 December 2026). Where the code differs, follow the code and list the difference.

## House rules

The CS, SW, AG and TR house rules all hold. Plus:
- **References only.** A group never owns, copies or re-renders a piece's comments, outputs or menu. Opening anything in a group opens the piece at its own address.
- **One question a screen** in every making flow, with "Describe it instead" where AG has it. Say how many questions each path has.
- **Set up to or recorded,** always distinguishable in the words, with the source label beside it.
- **Every width and both themes,** against the pictures, at 1440, 1180, 900 and 390.
- **Text is data.** Hook configs, scripts and agent files are read as text, never run, never followed.
- **No proof, no scores.** No pass or fail colours, no rankings by cost or speed, no "cheap" or "strong".

## Order

| Prompt | What it does | Migration |
| --- | --- | --- |
| LP-00 | Foundation: audit, words, the fixture's groups, dev states, the walk | no |
| LP-01 | Facts shown plainly: agent counts with their own labels, each session's branch and "ran beside" in its line | no |
| LP-02 | Definitions first: what defines a piece, its variables and needs, before recorded examples; `defines` | no |
| LP-03 | Joins: the step where work came together, inputs from any session, "Came together in" | no |
| LP-04 | The five links across the build: `builds.making.links`, parts as steps and sessions, sources | only if LP-00 finds a reason |
| LP-05 | Groups on the page: sessions beside each other, a loop and its turns, agents a step started, a planner | no |
| LP-06 | Making them by hand: Ran beside other sessions, Repeats, Agents this step started | no |
| LP-07 | Imports propose groups for the builder to confirm | no |
| LP-08 | Readers: explicit parentage first, Codex's repeated parent history removed, worktrees read | no |
| LP-09 | Definition versions for files and code, turns pinned to them, and a loop's lines saying which version they came from | no |
| LP-10 | Copy: the definition, what it needs, credit, nothing recorded | no |
| LP-11 | The map: repeat, split and combine over the same ids | no |
| LP-12 | Phone and large groups: summaries, searchable task lists, return to place | no |
| LP-13 | Words, cleanup, the walk and the five reader tasks | no |

LP-01 to LP-03 help on their own and ship first. LP-04 unlocks LP-05 to LP-11. LP-09 and LP-11 can run beside LP-06 to LP-08 once LP-05 has merged.

## Out of scope

- Running anything. OpenBuilds records and shares; it never starts, schedules or merges work.
- The Dead end state and setup items: their own reports.
- Agent, Team and Tool windows: AG owns them; LP adds counts, links and groups only.
