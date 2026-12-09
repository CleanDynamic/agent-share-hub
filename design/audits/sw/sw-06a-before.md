# SW-06a before: the Session progression, answers and one gap

Branch: `claude/tender-franklin-gmm54n` (the branch this environment requires, not `sw-06a-session-follow-up`).

## Stopped at Part 0

SW-06a runs after PR #580 "SW-06 progression and session" has merged. On 2026-12-09, #580 is open and not merged (`merged: false`). The rule says that when a prompt it relies on has not merged, the work stops at Part 0 and says which one. So Parts 1 to 4 wait for #580, and no SW-06a pull request is open yet. This file is the audit and the plan. Its line numbers are as of #580's head, bf193a1.

## Assumptions (what Part 0 found)

### Where the session's model and effort live, and how `effectiveSettings` reads them

- SW-01 keeps a session's facts in `making.sessions_meta[key]` (`SessionMeta extends SessionExtras`, in `src/lib/making.ts`).
  - Effort is `extras.effort`. Model ID is `extras.model_id`.
  - `SessionMeta.model?: string | null` exists, but the builder can't set it yet. The `onSessionMeta` change type, at `DetailsPanel.tsx:409`, is `{ tool?, date? }`.
- `SandboxPage.tsx:1157` runs `onSessionMeta`. It calls `setSessionMeta(id, key, stored => ({ ...(stored ?? {tool, date}), ...change }))`, or `claim(key, change)` for legacy keys. `setSessionMeta` and `sessionMetaRefusal` are in `making.ts`, around lines 720 to 770.
- `sessionGroups` in `graph.ts` reads the session's model in `recorded()`:
  - for an import, around line 1617: `session?.model ?? own?.model ?? (prompt step's model)`;
  - the same order again around line 1673.
  - So an imported model always wins over a stored one. For Part 1 the stored value must win once it is set: `own?.model ?? session?.model`.
- `effectiveSettings.ts` takes the model as `session?.model ? modelLabel(session.model) : null`, and the effort from `session.extras.effort`. A prompt's own model still wins.
- `effectiveSettings` has three callers: `FullPromptWindow.tsx:208`, `portable.ts:354` (the export and Copy for AI) and `readerSteps.ts:591`.
- `modelsRunOn` feeds `models_used`, which Builds filters read. Its callers are `buildCountsWrite.ts:53` and `SandboxPage.tsx:1870`.
- `refreshMakingStats` (`making.ts`, around line 510) builds `modelsUsed` from an import's `session.modelName`. It doesn't go through `effectiveSettings`, so Part 1 moves it there.

### Every place the approval label is built

| Where | What it builds |
|---|---|
| `harnessMap.ts:187` `approvalWithHarness` | "… · Claude Code calls this acceptEdits" (to be retired) |
| `harnessMap.ts:194` `approvalOption` | "… · acceptEdits" (the form Answer 1 keeps) |
| `SessionDialog.tsx:447` | review answer, uses `approvalWithHarness` |
| `SessionDialog.tsx:457` | options, use `approvalOption`, and the chosen row's note `SESSION_DIALOG_COPY.approvalNote` |
| `sessionReader.ts:34` | build page session window, uses `approvalWithHarness` |
| `readerSteps.ts:583` | reader step line "Approvals: …", uses `approvalWithHarness` |
| `portable.ts:349` | export and Copy for AI, uses `approvalWithHarness` |
| `AgentRuntimeFields.tsx:298` | agent runtime field: plain `APPROVAL_LABEL`, a different object (an agent's runtime, not a session), left alone |
| `rebuild.ts:686`, `architectureMap.ts:113`, `harnessFacts.ts:34` | plain `APPROVAL_LABEL` or harness defaults. Not a session's approval with a harness, left alone |

### Every place the access grid is drawn or stored

- Stored as `extras.access` (`AccessEntry[]`, systems from `ACCESS_SYSTEMS` in `sessionAccess.ts`). It is checked in `sessionFacts.ts:144` and `:209`. The stored keys don't change.
- Drawn by `AccessControl` (`SessionExtrasFields.tsx:549`), with `accessHeld` as the summary (`:547`).
- The only place it is drawn is `SessionDialog.tsx:466`, folded under "More detail" in question 4. That happens only when `extras.access?.length`, so a new build can't add access.
- Read through `accessLine`, in `sessionDetailLines` (`sessionFacts.ts:286`). That feeds `readerSteps.ts:571`, `sourcesModel.ts:303` and `buildListModel.ts:57`. `sessionReader.ts` has no access section yet.

## Plan

### Part 1: the session's model can be changed

- Widen the `onSessionMeta` change type to `{ tool?, date?, model? }` and pass it through `SandboxPage`'s `setSessionMeta` and `claim`, and through the `WriteBuffer` handlers, so it saves on Save.
- In `graph.ts` `recorded()`, use `own?.model ?? session?.model ?? step model` in both places.
- Question 2 becomes a `ChoiceRows` of models, with Model ID and effort under it. Its answer is "From the import" while an imported model is unchanged, and it drops that once the builder picks one.
- `effectiveSettings` reads the session's model as it does now. Prompts with their own model keep it, and keep "Changed for this step".
- `refreshMakingStats` goes through `effectiveSettings` or `modelsRunOn`, so every reader goes through `effectiveSettings`.
- Tests:
  - changing the model carries to prompts with no model of their own, and changing it back restores them;
  - Builds filters (`models_used`), `portable` export and Copy for AI read the new model;
  - an imported session opens on the review with "From the import" on the model row.

### Part 2: one approval label

- Make `approvalLabel(mode, harness)` in `harnessMap.ts`, giving "Asks before risky actions · acceptEdits". Its words go in the approvals' existing `APPROVALS_COPY`.
- Remove `approvalWithHarness`, and switch `SessionDialog` (options and review), `sessionReader`, `readerSteps` and `portable` to it.
- The `approvalNotes` note shows in `t.text2`: under the chosen option in the progression, and under the value in the build page's session window.
- Tests: for every mode of Claude Code and for one other harness, the option, the review and the build page show the same label; the note shows under it in both places; no "calls this" text is left on screen.

### Part 3: access for every build

- Question 4 always has its folded "More detail".
  - With no access stored, the line reads "Add access details" and opens the `AccessControl` grid.
  - With access stored, it reads as now, with `accessHeld` as the summary.
- The review lists access under More detail only when some is filled in. The build page's session window gains an access section, through `accessLine`, only when some is filled in.
- Tests:
  - a new build adds access from question 4, it saves, and it shows on the review and the build page;
  - a build that already has a grid shows it as before;
  - with nothing filled in, access is left out of both.

### Part 4: checks

- Run `npm test`, `npx tsc -p tsconfig.app.json --noEmit`, and lint on changed files. List what already fails on main as "also fails on main", and add no new failures.
- Rerun #580's three Playwright specs (`e2e/sw/session-progression.spec.ts`).
- Take pictures with a copy of `design/audits/sw/sw-06-shots.cjs`, at 1440 and 390 in both themes, into `design/audits/sw/sw-06a/`, each exactly the window's width:
  - question 2 with the model changeable;
  - question 4 with the note;
  - "Add access details" open on a new build;
  - the review;
  - the build page's session window.

## Decisions (Miles, 2026-12-09)

1. **A picked model replaces the imported one everywhere, Builds filter counts included**, for builds imported before or after SW-06a.
   - This applies only once the builder changes the model. A build nobody touches keeps its imported model and counts as before. No data is written and there is no backfill.
   - The counts update through the existing save path. `models_used` is a stored column. After a save, `SandboxPage.tsx:1870` works it out again from the saved groups with `modelsRunOn`, and `useStoredModelsUsed` writes it. A change of session elsewhere goes through `refreshMakingStats` and then `refreshStoredCounts` (`buildCountsWrite.ts:47`), which writes `modelsRunOn` too.
   - So once `graph.ts` prefers the stored model, the column updates on save with no new job or migration. `refreshMakingStats`'s imports-only list is put right by `refreshStoredCounts` in the same pass, as it is today.
2. **Agent runtimes are left to SW-07.**
   - Part 2's one label function takes a missing harness and returns the plain label, "Asks before risky actions", with no "· acceptEdits" and no note.
   - `AgentRuntimeFields.tsx:298` uses that function with no harness, in place of `APPROVAL_LABEL[mode]`.
   - A test checks that an agent runtime's label has no harness name and no "calls this" text.
