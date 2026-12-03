# SW-01 · The session holds what every step shares

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** After SW-00 has merged. Read the README (Decision 5) and `design/audits/sw/inventory.md` table 4. Pull main. Branch `sw-01-session-facts`. Open one pull request titled `SW-01 session holds shared facts`.

Every step in a session ran in the same harness, with the same model unless it was changed, in the same place, with the same setup. Today the prompt window asks some of these again (Model settings, "What the app added"), so a builder can give two answers to one question. After this prompt the session owns them and each step reads them.

## Part 0: plan

The README's audit file and plan.

## Part 1: what the session owns

The session window (`SessionDialog`, and the session window on the build page) holds, in this order: harness and the surface it ran in, model, effort, where it worked, isolation, sandbox, approvals, plan or access route, setup, date, cost, tokens, time, goal and how it ended, human review, how it was started, ran alongside. Most are there today (table 4).

- **Approvals** are new on the session. Use the agent's options and labels (`APPROVAL_MODES`, `APPROVAL_LABEL` in `src/lib/build/agentFields.ts`) and the harness's own name for each mode (`approvalModes` in `src/lib/build/harnessMap.ts`), shown beside the plain label ("Asks before risky actions · Claude Code calls this acceptEdits"). Store them in `making.sessions_meta` beside the other session facts, read defensively as `sessionFacts.ts` reads the rest. If table 4 shows no place for them, write the migration (written, not applied).
- **Access.** The 11-row Read and Write grid stays readable for builds that have it, and is folded under the session's optional details. Its place in the session's order is taken by one select of the harness's own approval mode, above.

## Part 2: a step reads the session

- In `FullPromptWindow` (maker mode), Model settings and "What the app added" are replaced by one line in the window's own row recipe: "From Session 2" (label in `t.label`), then "Claude Code · Sonnet 5.5 · High" (value in `t.text`), then Change. Change opens the model and effort controls for this prompt only; the prompt's override is stored as today.
- A prompt that already holds its own model or effort shows "Changed for this step", its value, and "Use the session's".
- "What the app added": the sent-from chips are retired from the window. A prompt that has a stored value keeps it, and reader mode keeps showing it as CS-04 does. Web search, memory and project files stay on the prompt: each can differ per message.
- `PartWindow` and `TileEditDialog` for tool, code and agent show the same line where they hold a model or harness today.

## Part 3: changes carry forward

A pure function in `src/lib/build/` (beside `sessionFacts.ts`), `effectiveSettings(tree, nodeId)`: a step's model and effort are its own override, else the nearest earlier override in the same session, else the session's. Tests: no override, one override, two overrides, an override in another session that must not count.

The tile's place line and reader mode use it, so a reader sees the model each step ran on, not the session's alone.

## Part 4: the chat order

In a session whose harness is a chat harness (Claude, ChatGPT), Prompt 3 continues the chat after Prompt 2. The prompt window's "Earlier messages in that chat" number box is retired from maker mode. In its place a line: "Continues the chat after Step 2". A prompt that already holds a number keeps it, and reader mode shows it as today.

## Part 5: the rest of the site

README Decision 18. Part 0 lists every reader of a step's model, effort, approvals or access; each reads through `effectiveSettings` or a new `sessionApprovals(tree, nodeId)` (the session's approvals, else an agent's own), never the stored field:

- **Builds filters and cards.** The model filter on Builds (BF series) and the model and harness shown on Home, Builds and Profile cards count every model a build's steps ran on through `effectiveSettings`, so a step changed to Opus shows under Opus.
- **Copy for AI and the export** (`portable.ts`, `toMarkdown`). Each prompt carries its effective model and effort; the session's own facts, approvals included, are written once under the session.
- **Rebuild changes** (`changeSet`, `serialiseChangeSet`). A change to the session's model is one Δ line ("Δ Changed Session 2's model to Opus 5.5"), not one per step. A step's own override is a change to that step.
- **Suggest an edit.** Changing a step's model in a suggestion writes an override on that step, shown as "Changed for this step"; it never changes the session.
- **The trust line** (`trustBoundary.ts`, read by `setupPrompt.ts`). It reads the session's approvals through `sessionApprovals`, then an agent's own, then the tool permission (SW-07 adds the account).
- **The setup folder** (`setupFolder.ts`, `harnessMap.ts`). The session's approvals are written in each harness's own setting where `harnessMap.ts` documents one (Claude Code's permission mode); where it documents none, `notCarriedLine` names it, as other facts that cannot be carried are named today. No harness setting is added from memory, only from the harness's documentation.

## Part 6: phone

On a phone the same line sits under the prompt box in `FullPromptWindow`'s phone sheet, one line, cut with an ellipsis, Change as a text button with a 44 touch area. Check at 390 wide in both themes.

## Part 7: check

Tests: each place in "the rest of the site" reads the effective value (a Builds filter finds a step whose override is Opus; the export carries the override; a session model change is one Δ line; the trust line and the setup folder read the session's approvals); `effectiveSettings`; the prompt window draws "From Session 2" and not Model settings; a stored "What the app added" value still shows in reader mode; an old build with the access grid reads the same. Dev page: `?shot=windows&build=grouped` with the session and a prompt open. Screenshots at 1440, 1180, 900 and 390 in both themes into `design/audits/sw/sw-01/` (the place line and reader mode change on the build page; README, Every width). `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`.
