# SW-08 · Team, Manual step and Check progressions

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** After SW-07 has merged. Read the README and `design/audits/sw/inventory.md` table 1. Pull main. Branch `sw-08-team-manual-check`. Open one pull request titled `SW-08 team manual check`.

The last three progression windows: the team (`AddAgentDialog.tsx`'s Multi-agent team and `AgentTeamDetails.tsx`), the manual step (`AddManualStepDialog.tsx`) and the check (`AddCheckDialog.tsx`, `CheckCasesField.tsx`), with their `TileEditDialog` edit forms. Each moves onto SW-06's `ProgressionWindow`. Stored keys stay; new keys are listed per question.

## Part 0: plan

As SW-07 Part 0, for these three windows. Name the store for each new key and write a migration only if a key cannot be stored (written, not applied).

## Part 1: the Team progression

1. **Which agents are in it?** The agents, the lead first, each added through SW-07's Agent progression and listed as its tile row with its number (3.1, 3.2). Required: two or more.
2. **How do they work together?** `AGENT_PATTERN_LABEL`, each option with one line under it in `t.text2` saying what it means ("The lead hands work to the others and collects it").
3. **Where do they work?** `WORKSPACE_LABEL`, then `MERGE_LABEL` when each agent has its own git worktree.
4. **When does it start, and when does it finish?** SW-07's start and finish questions on one screen, with the team's keys.
5. **What happens when it finishes?** New key `on_finish`: "The lead merges the work", "Each agent's work is kept as it is", "The builder chooses", with one optional line.

## Part 2: the Manual step progression

1. **Who did it?** New key `who`: "The builder" or "Someone else", with a name or role line for someone else.
2. **Where?** `WHERE_CHOICES`, then the app picker or the website link as today.
3. **What was done?** The lines, in the notepad layer, up to `MANUAL_LINES_MAX`, as today.
4. **What came of it?** The picture, then new key `outcome`: "As planned" or "Needed changes", with one optional line on what changed.

A manual step is never grouped (README Decision 3); its window gains nothing from SW-02 but its number.

## Part 3: the Check progression

1. **What did it test?** The step, session or part of this build it tested, picked from a list of the build's pieces with their numbers. A step is stored where a check already keeps what it tests: an output in `payload.uses`, which the map already draws as a dashed tests line (`sessionMap.ts`, `mapLines.ts`). No second key. A session or part is stored as a new key `tests_scope` (`{ session_key }` or `{ part_key }`), read defensively; the map draws its dashed line to that session's or part's frame. Then the test description and pass criteria as today.
2. **How was it tested?** Test method, then reviewer, then scoring method and target, each as today.
3. **What happened?** Passed and total ("38 of 40"), or From test cases (`CheckCasesField`). No worked-out rate or percentage: CONNECTIVITY.md rules out scores shown to readers, and readers see every filled detail. Then failure notes and the date.
4. **Where can it be seen?** A log, a screenshot or a link, as today's fields. The word evidence never shows on screen (CONNECTIVITY.md, "Words that are out"): the label is "Where to see it" and the line "Log, screenshot or link". Today's "Runs" and "Last run date" labels take CS-15's replacements.
5. **Which model and version?** Model tested and version, optional.

A check stays a step of its own. Its place line names what it tested ("Tests Step 2").

## Part 4: the rest of the site

As SW-07's, for `on_finish`, `who`, `outcome` and `tests_scope`: Copy for AI and the export, `changeSet` and `serialiseChangeSet`, and `matchNodes` read each one.

- What a check tests is a `node_id` in `payload.uses`, which rebuilds remap (`fork.ts`, `remap`) and the export already writes as a path. `tests_scope` holds a session or part key, which rebuilds keep as it is. Register `made_by` as a node reference for the export (`format: "node_id"` in the field registry, read by `isNodeRefKey`'s caller in `portable.ts`) if Part 0 finds it is not.
- "Tests Step 2" uses `pieceLabel` (SW-05), so a check that tests a built piece or a session reads "Tests Ticket router · Built in Session 2" or "Tests Session 2".

## Part 5: phone

All three in the phone sheet at 390 wide in both themes: the team's agent list with its numbers, the manual step's lines in the notepad layer with the keyboard open, the check's passed and total boxes side by side.

## Part 6: check

Tests: a check that tests a step saves it in `payload.uses` and draws one dashed line on the map; one that tests a session draws its dashed line to the session's frame; the export writes `made_by` as a path; a rebuild keeps the tested step pointing at the copied piece; a suggestion changing only `outcome` shows a change; each progression saves today's payload for the answers today's dialog can give, plus the new keys; old steps open on the review; no rate or percentage is drawn in either mode; "Tests Step 2" follows the step's number after renumbering (SW-02). Playwright: each progression with the keyboard only. Dev page `?window=check`, `?window=manual`, `edit-team`, `edit-manual`, `edit-check`. Screenshots at 1440 and 390 in both themes into `design/audits/sw/sw-08/`. `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`.
