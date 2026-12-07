# SW-01 plan

## Assumptions (checked at `7140c75` on main, 7 December 2026)

- SW-00 has merged: `7140c75` is the merge of PR #568 (SW-00 parts 1 to 4), so `design/audits/sw/inventory.md`, `groupedBuild()` and `?shot=windows&build=grouped` are on main.
- Table 4 holds: the session's facts are keys of `making.sessions_meta[key]` (`SessionMeta` in `lib/build/making.ts:56`, extras read by `extrasOf` in `lib/build/sessionFacts.ts`). Approvals have no session key; only an agent has `approval_mode` (`agentFields.ts`). A json key beside the others is the place for them, so no migration is written.
- `APPROVAL_MODES` and `APPROVAL_LABEL` are in `src/lib/build/agentFields.ts`; each harness's own name for a mode is `HARNESS_MAP[n].approvalModes` in `src/lib/build/harnessMap.ts` (`harnessEntry(tool)`); Claude Code's are `bypassPermissions`, `acceptEdits`, `default`, `auto`.
- The 11-row access grid is `access` (`ACCESS_SYSTEMS` in `sessionAccess.ts`), drawn by `SessionExtrasFields.tsx` inside the session window's folded `OptionalSection`.
- In `FullPromptWindow` maker mode the model is `PromptEdits` (`editKit.tsx`, "From session: <model>" hint), Model settings and "What the app added" are `OptionalField`s inside `PromptOptional`. "Earlier messages in that chat" is a number box in `PromptContextFields`, stored as `payload.context.earlier`.
- A step's model is read in three places today: `payload.settings.model`, `payload.model`, then the session's (`bodyFacts`, `FullPromptWindow.tsx:186`). Imported prompts carry `payload.model` equal to their session's model, so a stored model only counts as an override when it differs from what would apply without it (otherwise every imported prompt would read "Changed for this step").
- A session's model is `SessionGroup.model` (a label); its effort is `SessionGroup.extras.effort` (`SESSION_EFFORTS`: default, low, high). A prompt's effort is `settings.effort` (`EFFORTS`, six values, "default" meaning not given).
- The session facts are not in the node tree, so `effectiveSettings` takes the steps and their session groups (`buildSteps` and `sessionGroups`) rather than the raw tree alone; the prompt's `effectiveSettings(tree, nodeId)` becomes `effectiveSettings({ steps, groups }, nodeId)`.
- Builds' Model filter and the cards read `builds.models_used` (`gallery.ts`, `buildsModel.ts:310`, `homeModel.ts`, `profileEntries.ts`), written only by `refreshMakingStats` from import sessions. A step's override never reaches it today.
- Copy for AI is `stepsMarkdown` (`readerSteps.ts`); Download is `toPortable` + `toMarkdown` (`portable.ts`), which works on raw nodes and knows no session.
- `changeSet` diffs tree nodes and the header only; `sessions_meta` is not compared, so a session model change makes no line today.
- `trustBoundaryOf` reads `payload.approval_mode` on agents (`approvedBefore`, `actsOf`); `setupPromptOf`'s `approvalLines` reads the agent's own fields.
- `setupFolder.ts` writes hooks into `.claude/settings.json`; nothing writes a permission mode. `harnessMap.ts` names Claude Code's modes but not the settings key; the key is checked against Claude Code's settings documentation before it is written.
- The session runs on branch `claude/gifted-mayer-eigxf0` (the environment's branch), not `sw-01-session-facts`.

## Plan

- Part 0: this file -> verified by: read against the code above.
- Part 1: `approval_mode` on the session (`extrasOf`, `withExtras`, `SessionExtras`), one select in the session window with the harness's own name beside each label; the access grid moved under the session's optional details; the build page's session window draws approvals -> verified by: `sessionFacts.test.ts` (reads, refuses, round trips), `SessionDialog` test (the select, the harness name).
- Part 2: `FullPromptWindow` maker mode draws "From Session 2 · Claude Code · Sonnet 5.5 · High · Change" (or "Changed for this step … Use the session's"); Model settings keeps only custom instructions; "Sent from" leaves the window; `PartWindow`/`TileEditDialog` show the line where they hold a model -> verified by: `FullPromptWindow` tests (From Session drawn, no Model settings model, reader still shows a stored What the app added).
- Part 3: `effectiveSettings` in `src/lib/build/effectiveSettings.ts`; the window's place line and reader sections read it -> verified by: `effectiveSettings.test.ts` (no override, one, two, another session's).
- Part 4: the earlier messages box leaves maker mode; "Continues the chat after Step 2" in a chat harness session -> verified by: window test.
- Part 5: `sessionApprovals`; `models_used` from every effective model; the export carries effective model and effort and the session's facts once; `changeSet` gains session lines ("Δ Changed Session 2's model to Opus 5.5"); a suggestion's model change writes a step override; the trust line and the setup folder read the session's approvals -> verified by: a test for each.
- Part 6: the line under the prompt box on the phone sheet, one line with an ellipsis, Change with a 44 touch area -> verified by: screenshot at 390 in both themes.
- Part 7: `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`; screenshots at 1440, 1180, 900, 390 in both themes into `design/audits/sw/sw-01/`.
