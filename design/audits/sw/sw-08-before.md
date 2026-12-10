# SW-08 before: Team, Manual step and Check progressions

Branch: `claude/lucid-mayer-iqs5xx` (the branch this environment requires, not `sw-08-team-manual-check`).

SW-07 (#582) and SW-06b (#583) have merged into main (`034f4f5`). SW-07a has only its Part 0 on main (`sw-07a-before.md`): its
Part 1 changes how a team agent follows its team one answer at a time, and its Part 2 rewords "run" across the site. SW-08 relies
on neither: it uses the Agent progression as #582 left it, and rewords only the labels of the three windows it moves.

## Assumptions (checked at `034f4f5`)

- `ProgressionWindow.tsx` and `progressionModel.ts` (SW-06) are used as they are; SW-07's `AddToolDialog` and `AddAgentDialog`
  are the pattern (a `Form` with its state, `questions`, `snapshot` and `restore`, `held` on edit, `edit.after` under More detail).
- Node payloads are free JSON. Keys are checked by `cleanExtras` with cleaners each module registers (`registerCleaners`): the team
  (`team`), the manual step (`manual_step`, which today takes only `gate`) and the check (`eval_run`). Every new key is stored in
  the node's payload beside the existing ones, read defensively, with a cleaner. **No migration.**
- The team window is `AddAgentDialog` with `kind: "team"` (adding: Multi-agent team, which describes the lead and makes the team;
  editing: `AgentEdit` with a team view). Its agents are `view.insideRows` ("3.1 · Lead"). `TeamWorkFields` (More detail) holds
  the shared workspace and the example transcript.
- A check already stores what it tested as `uses: [{ kind: "output", node_id }]`, written by `checkPayload` from `testedStep`
  (`testedStepOf`, the selected step or the last one). It names a top step only.
- A session is not a node: it is a key (`session_key`, `sessions_meta`). `pieceLabel` (placement.ts) names nodes only.
- The export (`portable.ts`) turns any whole uuid in a payload into its path; `isNodeRefKey` decides which keys the Markdown prints
  as "path. title". The registry that holds `format: "node_id"` is the `node_types` table's schema: changing it is a migration.

## The fields, their keys and their questions

### Team (`AddTeamDialog.tsx`, new; `AgentEdit` opens it for a team)

| Field | Stored key (team node) | Question |
| --- | --- | --- |
| Type (Add only), Name | node `title` | 1 Which agents are in it? (above the list) |
| Its agents | child `agent_config` nodes; the lead first | 1, each added through the Agent progression |
| Orchestration pattern | `pattern` | 2 How do they work together? |
| The team's instructions | `system_prompt` | 2, under the pattern |
| Shared workspace, merged | `workspace` (`kind`, `merge`) | 3 Where do they work? |
| Starts, finishes | `starts`, `finishes` (agentBehaviour.ts) | 4 When does it start, and when does it finish? |
| On finish (new) | `on_finish`: `{ how: "lead_merges" \| "kept" \| "builder", detail? }` | 5 What happens when it finishes? |
| Purpose, merged by, example transcript, runtime, inside, uses | as today | More detail |

### Manual step (`AddManualStepDialog.tsx`, `ManualEdit`)

| Field | Stored key (`manual_step`) | Question |
| --- | --- | --- |
| Who (new) | `who`: `{ by: "builder" \| "other", name? }` | 1 Who did it? |
| Where, app, website link | `where`, `tool` | 2 Where? |
| What was done | `text` (lines) | 3 What was done? (in the notepad layer) |
| Picture | `media_id` | 4 What came of it? |
| Outcome (new) | `outcome`: `{ how: "as_planned" \| "changed", detail? }` | 4 |
| Title, uses, makes, runtime (edit) | as today | More detail |

An Approval step (`gate`) keeps `ApprovalForm` as it is: it is not a manual step's progression.

### Check (`AddCheckDialog.tsx`, `CheckEdit`)

| Field | Stored key (`eval_run`) | Question |
| --- | --- | --- |
| What it tested (new) | `tests`: a piece's `node_id`, or `session:<key>` for a session | 1 What did it test? |
| Test description, pass criteria | `tested`, `passing` | 1 |
| Test method, reviewer, scoring and target | `method`, `reviewer`, `scoring` | 2 How was it tested? |
| Passed and total, or from test cases | `passed`, `total`, `cases` | 3 What happened? |
| Failure notes, date | `on_fail`, `run_at` | 3 |
| Where to see it | `evidence` | 4 Where can it be seen? |
| Model tested, version | `model_tested` | 5 Which model and version? |
| Rounds (edit), comparison and eval harness fields | as today | More detail |

- `tests` and `uses`: a new check writes both, as today's `testedStep` (when it names a top step) and `tests`. The question opens on
  `tests`, else on what `uses` names. Saving an old check writes `tests` only when the answer changed; `uses` is never rewritten
  here (the Uses block under More detail still edits it).
- No rate or percentage: today's "80% pass rate" and its bar go; the boxes read "38 of 40".
- Words: "Runs" becomes "Passed and total", "Last run date" becomes "Date tested", "Output" (`evidence`) becomes "Where to see it"
  with "Log, screenshot or link". CS-15 has no replacement table; these are the nearest plain words, listed in the report.

## The rest of the site (Decision 18)

| Reader | After |
| --- | --- |
| Export JSON (`portable.ts`) | `tests` and `made_by` are node references by name (`isNodeRefKey`), so the export writes their path whatever the registry says; a session's `session:<key>` stays as it is |
| Export Markdown, Copy for AI | `on_finish`, `who`, `outcome` under their labels; `tests` as "Tests: 2. Plan the router (Step 2)" |
| Rebuild (`fork.ts` `remap`) | already rewrites any copied node id in a payload; a test proves `tests` follows the copy |
| Comparing (`changeSet`, `serialiseChangeSet`, `matchNodes`) | every payload key is compared; a test proves a change only to `outcome` shows |
| Place line | a check's eyebrow reads "Step 5 · Check · Tests Step 2", through `pieceLabel` (and the session's number for a session) |

The registry itself is not changed: registering `tests` there is a migration, and the name rule gives the same export with none.

## Plan

- Part 0: this file -> verified by: read against the code above.
- Lib: `stepAnswers.ts`: labels, readers, cleaners for `on_finish`, `who`, `outcome`, `tests`; `testsLabel` -> verified by:
  `stepAnswers.test.ts`.
- Part 1: `AddTeamDialog.tsx`, five questions; the Agent progression adds each agent; `AgentEdit` opens it for a team; the add path
  makes the team, its lead and the rest -> verified by: `AddTeamDialog.test.tsx`.
- Part 2: `AddManualStepDialog` on `ProgressionWindow`, four questions; `saveManual` writes `who`, `outcome` -> verified by:
  `AddManualStepDialog.test.tsx`.
- Part 3: `AddCheckDialog` on `ProgressionWindow`, five questions; `tests` written on add and edit -> verified by:
  `AddCheckDialog.test.tsx`.
- Part 4: export, Markdown, rebuild, compare, place line -> verified by: `sw08Readers.test.ts`.
- Part 5: phone at 390 in both themes -> verified by: pictures.
- Part 6: Playwright (keyboard only), dev page `?window=check`, `manual`, `team`, `edit-team`, `edit-manual`, `edit-check`,
  pictures in `design/audits/sw/sw-08/`; `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`.

## After

What changed from the plan, and why.

- Team, merged by: it sits on question 3 with how the work is merged (a team that is there only, since a new team's agents have
  no ids yet), not under More detail. The example transcript stays under More detail (`TeamWorkFields` with `exampleOnly`).
- Team, merged: shown for one shared folder as well as git worktrees, as `takesMerge` has it, so a stored `merge` on a shared
  folder can still be changed.
- Team, at once: not asked on question 4 (the prompt names starts and finishes); a stored `at_once` is kept as it was.
- Team, adding agents: the Agent progression opens in place of the team's and the team's opens again on its first question.
  A team that is there writes agents added and taken out on Save (`onAddTeamAgent`, `onRemoveInside`). Two or more is required
  when adding; a team that is there with one agent says so on question 1 and can still be saved.
- `addTeam` takes the lead's name (`leadName`); it was always made untitled.
- The Agent progression's start and finish controls are `StartsField` and `FinishesField` (with `finishToSave`), shared by both.
- Check, adding: a refusal that only says an answer is required is not drawn as an alert (Next waits instead); refusals of
  what was typed, and a saved answer cleared in the edit window, still are.
- Export: `made_by` reads "Built in: 2. Title (Step 2)"; a check that tested a session reads "Tests: A session of this build",
  since the export carries sessions by number, not by key.
- The rebuild's comparison names a change to each new key alone ("Changed what came of Approval").
