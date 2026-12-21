# LP-00 before

Read against main at `75c08c0` (21 December 2026). The series was written against `8f67a3f4f` (19 December 2026).

## The gate: LP-00 stops here

The series README: LP runs after AG-08 and TR-10 have merged; "If either is missing, LP-00 stops at Part 0 and says so." **Both are missing.**

| Needed | On main today | Checked by |
| --- | --- | --- |
| AG-08, team links | Not started. No AG prompt has merged; AG waits for RT-08, and RT is at RT-02 (#698) | No `design/audits/ag/`; no `takes_over` or team `links` in `src/`; `AGENT_PATTERNS` is still the six patterns (`src/lib/build/tileExtras.ts:317`) |
| TR-10, the composer | Not started. TR is at TR-01 (#701) | `addMenuGroups.ts` still has Prompt, Agent, Tool, File, Dataset first and the rest by category; nothing in it offers a Command or Text |

Parts 1 to 3 of LP-00, LP-01 and LP-02 are not done. LP-00's fixture needs shapes that do not exist yet: subagents (RT-06), setup versions (AG-01), link kinds (AG-08).

What still has to merge first, in order: **RT-03 to RT-08, then AG-00 to AG-08; and TR-02 to TR-10.** The two lines are separate and can run beside each other.

Two pieces of LP-01 and LP-02 need neither. Both would be out of the series' order, so neither is started:
- LP-01 Part 2, a session's line. Everything it shows is stored today (item 2).
- LP-02 Part 1, the reader for `payload.defines`. Nothing writes it until LP-04.

## 1. AG-08's links

- Not stored, read or drawn. A team stores `pattern` (`patternOf`, `tileExtras.ts:346`), its `workspace` with merge and who merges (`workspaceOf`, `teamFields.ts:355`), and each agent its `handoffs` (`handoffsOf`, `teamFields.ts:106`).
- A part cannot be a step or a session. A handoff goes to an agent of the same team only.
- AG-08 as written gives a link a kind, its parts and a limit. LP's shape also needs `id`, `source`, `intent`, and parts typed as step or session.

## 2. Session facts

All in `src/lib/build/sessionFacts.ts`, stored in `builds.making.sessions_meta[key]`, read by `extrasOf` (from line 112).

| Fact | Shown to a reader | Set in |
| --- | --- | --- |
| `parallelWith` | "At the same time as Session 3", a line of its own under the session head, plain text with no links (`togetherLine`, `:366`; `BuildList.tsx:1252`); chips in the session window (`tileSections.ts:576`) | `SessionDialog.tsx:747`, "Ran alongside" (`SessionExtrasFields.tsx:57`); `togetherChanges` (`:385`) keeps the pair both ways |
| `ownCopy` | On that same line, "own copy: fix-totals"; in the window as "Own copy of the code" (`tileSections.ts:575`) | `SessionDialog.tsx:743`; also filled from `--worktree` in Started with |
| `isolation` | In the facts line, through `environmentLine` | `SessionExtrasFields.tsx:534` |
| `background` | In the facts line (`:284`) and the window (`tileSections.ts:572`) | `SessionExtrasFields.tsx:212` |
| `startedWith` | In the window only (`tileSections.ts:574`) | `SessionDialog.tsx:738` |

- `stages.ts:84` (`withAboveOf`) also reads `parallelWith`, to put a session in the same stage as the one directly above it.
- Removing a session leaves its key in the other sessions' `parallelWith`. `togetherLine` skips a key it cannot find, so nothing shows wrong.

## 3. Subagents and setup versions

- RT-06 has not run: no subagent step is stored, drawn or numbered. `helpers` on an agent (`src/lib/build/helpers.ts`) are helper models in the finished build, not delegated tasks.
- AG-01 has not run: an agent has no `version` and no `previous`. A step cannot name a setup's version.
- "How many at once" is 2 to 20 (`RUNS_COUNT_MIN`, `RUNS_COUNT_MAX`, `graph.ts:471`), and is one number for the limit and for what ran.

## 4. Pieces, inputs and menus

- **Pieces inside steps.** The fixture has them (TR-00); the page draws compact "4.2 name" rows. Full pieces are TR-03's. No migration adds `command` or `text` to `node_types`.
- **Inputs.** `payload.uses`, a list of `{ kind, node_id }` (`usesOf`, `graph.ts:553`): by id already, with no version and no way to name a session or a branch. TR-04's picker across sessions does not exist.
- **Session options** (`SessionHead.tsx:534`) and **step options** (`TileMenu`, `BuildList.tsx:1421`) have no relationship item. **Add** is described above.
- **The reader's menu** is `pieceMenuModel.ts`. LP adds nothing to it.

## 5. The map

- **Architecture map** (`architectureMap.ts`): a team and its agents are boxes in column 2 (`agentDraft`, `:106`), a team with its pattern as a line. Lines between a team's agents are its handoff rules, and dotted "mentions". Nothing is drawn for sessions beside each other.
- **Map visualiser** (`mapMoments.ts`): sessions are boxes and steps sit on rows; steps on one row read "At the same time" (`MomentMap.tsx:618`). That comes from `map_moments`, not from `parallelWith`, so the two can disagree. LP-11 must say which wins.
- No repeat, split or combine on either.

## 6. The readers (`supabase/functions/_shared/intake/readers`)

| | Claude Code | Codex |
| --- | --- | --- |
| Subagents | Placed in the step whose `Task` or `Agent` call names their `agentId` (`onToolResult`, `:272`). Each piece keeps `payload.subagent`; the subagent is not a piece itself. A log no call names goes on the session, with a doubt noted | Not read |
| Teammates | Not told apart from subagents | Not read |
| Hooks, `/loop`, schedules | Not read | Not read |
| Worktrees | Not read into `ownCopy` | The git branch is kept as a session event, not as `ownCopy` |
| Repeated parent history | Not applicable | Not removed: a child log that starts with its parent's turns would repeat them |

## 7. Can `builds.making` hold `links`?

**Yes. No table is needed, so LP-04 needs no migration.** `making` is a `jsonb` object with one check, that it is an object (`20261001280000_sessions_and_making.sql:98`). The CLI fixture's is 3.9 KB with nine sessions.

Most of the composer's writers go through `makingStep` (`making.ts:593`), which reads the row, changes its own keys and keeps the rest, one write at a time. The others found (`withRebuildPair`, `rebuildStored.ts:192`; the header merge, `mergeMaking`, `clash.ts:116`) also keep keys they do not know. So a `links` key survives them. `refreshMakingStats` keeps it too.

LP-04 has to change these, or links are lost or left stale:

| Where | What happens today | Needed |
| --- | --- | --- |
| Undo and Redo: `MAKING_KEYS`, `buildSnapshot.ts:26` | Only the listed keys are kept and put back | Add `links` |
| Rebuild: `insertForkHeader`, `fork.ts:308` | **The copy gets no `making` at all**: session names, dates, parts and `parallelWith` do not come across. Only node ids inside payloads are remapped | Copy `links` with node ids remapped. Links to sessions, and their branches, also need `sessions_meta` to come across |
| Clear the draft: `useBuildActions.tsx:368` | Empties four named keys | Empty `links` too |
| Remove a session: `useSessionEdits.ts` | Drops that session's own keys | Keep the link and say what was removed (LP-04 Part 1) |
| Saved copies: `treeOf`, `savedPiece.ts:122` | Makes a `making` with `sessions_meta` only | Carry links whose parts all came along |
| Two tabs: `mergeMaking`, `clash.ts:116` | Merges sessions and parts one by one; other keys as a whole | Merge `links` by id, so two tabs adding a link each keep both |
| Secret scan: `secretScan.ts:83` | Scans every string in `making`, so `links` is covered, but says "A session contains..." | Name the group instead |
| Connector: `published_build`, `20270101120000_mc13_reading_published_work.sql:331` | Returns title, tool, model and date for each session | Returning links would need a migration of that function. Nothing in LP asks for it |

## Differences, and the prompt that handles each

| Difference | Handled by |
| --- | --- |
| AG-08 and TR-10 have not merged | Stops LP-00 |
| AG-08's link has no `id`, `source` or `intent` | LP-04, or AG-08 if it is widened before it runs |
| Three wordings for one fact: "At the same time as" (page), "Ran alongside" (composer), "Ran beside" (reference) | LP-01, LP-13 |
| "Ran beside" is already said, on its own line and with no links | LP-01 |
| **The build format already has `links`** (MC-04), meaning "this piece is an input of that step", as `{ from, to }`; the checker and `draft.ts:452` read them. LP-07 adds `links` in another shape under the same name | LP-07 needs another name, or a `kind` that tells them apart |
| The reference's step numbers are not the fixture's. By `buildSteps`, today's fixture has 17 steps: Session 2 is Step 3 (reference: Step 5), and a join at the end of Session 5 would be Step 12 (reference: Step 14) | LP-00 Part 2; the text should follow the numbers TR-02 leaves |
| In pictures `01` and `06`, Session 6 is after the join in the story, though its branch is an input of the join | LP-03: an input can come from a session later in the column |
| Rebuild carries no session facts | LP-04 |
| Same row on the map and `parallelWith` are stored apart | LP-11 |
| Codex repeats parent history; neither reader reads hooks or worktrees | LP-08 |

## For Miles

1. LP can start once AG-08 and TR-10 have merged. The next prompts are RT-03 and TR-02.
2. Rename LP's links in the build format, or MC-04's? Suggested: LP's become `relations` in the format, since MC-04's `links` are live. `builds.making.links` can keep its name.
3. Should a rebuild bring its sessions' names, dates and branches? Today it does not, and a copied "ran beside" group would have nothing to name.

## Checks run

Reading only; no code changed. Step numbers and the size of `making` came from a throwaway script over `e2e/fixtures/map-visualiser/builds.ts`, not kept.
