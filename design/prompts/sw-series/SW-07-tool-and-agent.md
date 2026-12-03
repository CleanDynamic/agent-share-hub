# SW-07 · Tool and Agent progressions

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** After SW-06 has merged. Read the README and `design/audits/sw/inventory.md` table 1. Pull main. Branch `sw-07-tool-agent`. Open one pull request titled `SW-07 tool and agent`.

`AddToolDialog.tsx` and `AddAgentDialog.tsx` (and their `TileEditDialog` edit forms) move onto SW-06's `ProgressionWindow`. Their look is the progression's; their stored keys stay. Two facts are split where one field asked two questions: a tool's permission (what it could do, and whose account it acted as) and an agent's trigger (how it starts, and when it finishes).

## Part 0: plan

The README's audit file and plan. For both windows: every field, its stored key, and which question below takes it. Say where the new keys below will be stored (the node's payload beside the existing ones, read defensively). If a key cannot be stored without a schema change, write the migration (written, not applied) and keep the old field until it is applied.

## Part 1: the Tool progression

1. **Which app?** The app, from the existing picker (`Select an app`). Required.
2. **How was it connected?** `CONNECTION_LABEL`'s nine ways, the six most used first and "Show all 9" for the rest, in the choice grid. For MCP server, a second control on the same screen: "Local (stdio)" or "Remote (HTTP)", a new key `app.transport`, optional.
3. **What did it do?** Actions (`did`), then what it could do: "Read only" or "Read and write" (`permissions` read and write).
4. **Whose account did it use?** New key `account`: "The builder's own account", "A shared or team account", "A separate service account", "No account". A tool stored with `permissions: "delegated"` (its label in `TOOL_PERMISSION_LABEL`, `tileExtras.ts`, which CS-15 rewords) reads as Read and write with "The builder's own account". The stored key is never rewritten; it is read through one mapping function with a test.
5. **What does it need?** Required plan, setup steps (key names only, as `setupKeyHint` says) and alternatives, each optional.

The review lists the five. The tile's line and reader mode (CS-04) read the new keys and the mapped old one.

## Part 2: the Agent progression

1. **What is it called, and what is it for?** Name (required), then a new one-line key `purpose` ("Writes the weekly menu from stock"). The instructions follow on the same screen in the notepad layer as today.
2. **When does it start?** Checkboxes, any number: "When I asked", "On a schedule" (with the schedule line), "When something happened" (with the event line), "From a script or GitHub", "All the time, in the background". Stored as a new key `starts`, a list.
3. **When does it finish?** One choice: "Once" (new), "When a condition is met" (with the condition line), "When a goal is reached", "It keeps going" (ongoing). Then "At most" (a number of rounds), shown for the condition and the goal. Stored as a new key `finishes`.
4. **How many at once?** One, or several with a count (2 to 20, as `setRuns` checks today). Shown only when it starts on a schedule, an event or a script.
5. **What can it use?** Tools (the agent's tool picker), memory (`memoryLine`) and the helper models.
6. **What could it do without asking?** Approvals, as SW-01's session question, opened on the session's answer: "From Session 2: Asks before risky actions" with Change for this agent.
7. **What did it produce?** Output and destination, limits and the sample transcript, each optional.

**The old key.** `payload.runs` (`RunsHow` in `graph.ts`) stays readable. One pure function maps it to `starts` and `finishes`: once → asked and once; schedule, event, script → that start and once; until → asked and a condition; goal → asked and a goal; parallel → asked, once and its count; background → all the time and keeps going; ongoing → asked and keeps going. A saved agent writes the new keys and keeps `runs` as it was. `runsLabel` reads the new keys when they exist. Tests for every `RunsHow`.

No label uses run or runs. Where today's copy does ("Sample run", "Stored between runs"), use CS-15's replacement and list it in the report.

## Part 3: teams' agents

An agent inside a team (Step 3.1) uses the same progression; its questions 2 to 4 open on the team's answers with Change, as the session's approvals do.

## Part 4: phone

Both progressions in the phone sheet (SW-06 Part 3) at 390 wide in both themes: the app picker, "Show all 9", the five start checkboxes and the At most number with the keyboard open.

## Part 5: check

Tests: the permission mapping; the `runs` mapping; both progressions save the same payload as today's dialogs for the answers both can give, plus the new keys; an old agent and an old tool open on the review with every answer filled. Playwright: add a tool and an agent with the keyboard only. Dev page `?window=tool` and `?window=agent`, and `edit-tool`, `edit-agent`. Screenshots at 1440 and 390 in both themes into `design/audits/sw/sw-07/`. `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`.
