# LP-00: foundation

Branch `lp-00-foundation`. Pull request title: **LP-00 loops and groups audit, fixture and walk**.

## Part 0: plan

Write `design/audits/lp/lp-00-before.md`. For each, file and line, and what it does today:
1. AG-08's `links`: where they are stored, read and drawn; whether a part can already be a step or a session.
2. `sessionFacts.ts`: `parallelWith`, `ownCopy`, `isolation`, `background`, `startedWith`, and every place they are shown.
3. RT-06's subagents: how a nested subagent step is stored and drawn; AG-01's setup versions and how a step points at one.
4. TR's pieces inside steps, TR-04's input picker, TR-10's composer menus (session options, step options, Add step).
5. The map (`architectureMap.ts`, the map visualiser) and what it draws for sessions, teams and links.
6. The readers in `_shared/intake` for Claude Code and Codex: what they keep of subagents, teammates, hooks and worktrees.
7. Whether `builds.making` can hold `links` (size, every reader and writer of `making`, the publish path). If not, the table LP-04 would need.

List every difference from the reference README and the prompt that handles it.

## Part 1: words

Add the reference README's words to CONNECTIVITY.md, and its "Out" list.

## Part 2: the fixture

Give the CLI map-visualiser fixture the sample data in the reference README: the planner and three subagents in Session 1, the 20-agent fan-out in Session 2, `parallelWith` and `ownCopy` on Sessions 4, 5 and 6, the join Step 14 in Session 5, the loop in Session 6 with its two definition files and four turns. Keep a copy without any of it as `cli-plain`.

## Part 3: dev states and walk

Dev page states for each group on the build page and each making flow in the composer, at 1440 and 390. `e2e/loops/walk.spec.ts` with an empty step per later prompt and a contact sheet beside `design/reference/loops/pictures/`.

No change a reader sees.
