# TR-00 plan

Checked on `claude/lucid-meitner-803zo0` at `96fde12` (main, 20 December 2026). The prompts were written against `0d1c38e1f`; where the code differs, the code is followed and the difference is listed at the end.

## Assumptions

- SW-11 has merged: `design/audits/sw/sw-11.md` and `e2e/sw/` are on main, and `stepGroups.ts`, `placement.ts` and `NestButtons` (`src/pages/site/compose/BuildList.tsx`) exist. Part 0 does not stop.
- The MC series has run well past MC-11 (MC-14 merged in `501157c`), so the connector already writes and reads some of the tile rule's shapes (item 6). TR-05 to TR-07 read what it wrote rather than define it again.
- The session runs on the environment's branch `claude/lucid-meitner-803zo0`, not `tr-00-foundation`.
- Pictures use the preinstalled Chromium (`/opt/pw-browsers/chromium`), as SW-00 did; the dev server listens on `127.0.0.1`.

## Plan

- Part 0: this file -> verified by: each file and line below read on disk.
- Part 1: the Map visualiser fixture under the rule, and `legacy` -> verified by: `src/dev/fixtures/tileRule.test.ts` (made_by and order on every output, no made file a tile, ids kept, 17 CLI steps, Session 3's plan, revision, commands and `tried_with`, the workflow, legacy as before); the fixture's existing tests.
- Part 2: `&build=cli` and `&build=newsletter` on `/dev/kit/pages/connected` -> verified by: `design/audits/tr/tr-00-shots.cjs`, every state loaded in Chromium at 1440 and 390, noon and dusk, with no page error and its step on the page; pictures in `design/audits/tr/tr-00/`.
- Part 3: `e2e/tile-rule/walk.spec.ts` and `e2e/tile-rule/sheet.ts` -> verified by: the walk run against the dev server (2 passed, 12 waiting for their prompt), sheets in `test-results/tile-rule/sheets/`.

## 1. Where a step's group is worked out

| What | Where | What it does today |
| --- | --- | --- |
| The numbered steps | `src/lib/build/graph.ts:1394` `buildStepsBare` | Top-level nodes that are steps (`isStepNode`, `graph.ts:744`), minus a prompt's attachments (`attachmentOwners`) and anything that sits off the steps (`sitsOffSteps`, `graph.ts:796`), numbered 1, 2, 3 in position order. `buildSteps` (`graph.ts:1386`) adds the code views. |
| What is a step | `graph.ts:694` `KIND_OF_TYPE`, `graph.ts:734` `isStepTile`, `graph.ts:741` `kindOfNode` | prompt, agent_config, team, manual_step, code, eval_run (with `tested`), decision, retrieval (tile) by type; a `document`, `integration`, `system_prompt`, `dataset` or `repo` only with `payload.step: true`. |
| Off the steps | `graph.ts:753` `isBuiltNode`, `graph.ts:760` `isMadeCodeNode`, `isSetupRepoNode`, `isContextRepoNode` | An agent, team, retrieval or decision with `made_by` is Built in this session; top-level `code` with `made_by` is that step's output (WD-11). |
| Made code read as steps for its window | `graph.ts:1422` `madeCodeSteps`, `placement.ts:165` `madeCodePieces` | Unnumbered steps carrying the number the group gives them ("3.3"), so a window can open them. |
| Attachments | `graph.ts:1447` `attachmentOwners` | A top-level `document` with `step: true` or `attached: true`, no `made_by`, used by exactly one prompt: drawn inside that prompt. |
| The group | `src/lib/build/stepGroups.ts:55` `stepGroupsOf` | Instruction first, then `sentWith` tiles, attachments, then outputs: every top-level `document` or `code` whose `made_by` names the step, in `position` order, then results whose first output use names it. A manual step groups only its hand-written code. |
| The numbers | `stepGroups.ts:84` | A group with pieces numbers its instruction `n.1` (SW Decision 2) and the rest `n.2` on; a group of one is `n`. `shownNumberOf` (`stepGroups.ts:107`) shows `n` for the instruction. |
| Placement | `src/lib/build/placement.ts:57` `placementOf` | Where each node sits (a step, inside one, setup, built), worked out from the same predicates. |

Stored fields that say a node came back from or went with a step:

| Field | Read by |
| --- | --- |
| `payload.made_by` (node id) | `madeByOf` (`graph.ts:571`); outputs for `document` and `code` (`stepGroups.ts:62`, `madeFilesOf` `graph.ts:579`); Built in this session for agent, team, retrieval, decision (`isBuiltNode`); counts (`groupCountsOfRows`, `stepGroups.ts:195`); `codeVersions.ts`, `portable.ts:138` (an id to remap on copy), `postModel.ts:121`, `cardWork.ts`, `mapMoments.ts:253`. |
| `parent_id` | Sent with a step (nesting, `NestButtons`), an agent's instructions and prompts, a team's agents. Any step kind but into an agent, team, file or result (`nestRefusal`, `graph.ts:3051`). |
| A prompt's attachments | `payload.attached` or `step: true` on a `document` used by one prompt (`attachmentOwners`). |
| `payload.order` | Read by nothing in `src/` today. Written by the connector (`supabase/functions/_shared/format/draft.ts:318`) for a piece inside a step. |

## 2. Why made code and made files are drawn as numbered cards of their own

- **Made code is not.** Since WD-11, top-level `code` with `made_by` sits off the steps (`isMadeCodeNode`, `graph.ts:760`) and is its step's output. The README's "the fixture writes code outputs with no `made_by`" is no longer true: `e2e/fixtures/map-visualiser/builds.ts` gave every output `made_by` on main.
- **Made files are, in the fixture.** The fixture gave each made file both `made_by` and `step: true`. `step: true` makes a `document` a step tile (`isStepTile`, `graph.ts:734`), and nothing in `isStepNode` or `sitsOffSteps` excludes one with `made_by`. So each made file was a numbered File step: the CLI build drew **23** steps on main (13 prompts, 3 checks, 1 manual step, 6 made files), not 30 (30 was before WD-11 took the 7 code outputs out).
- **Real builds are not affected.** Imports write a made file with `made_by` and no `step: true` (`src/lib/build/importGroups.ts:127`); a loose file gets `step: true, unplaced: true` and no `made_by` (`importGroups.ts:128`). The composer's `addMadeFile` (`graph.ts:3204`) and `addCode` with `madeBy` (`graph.ts:2637`) store no `step: true`. The connector's composed draft writes `made_by` on a made piece and `step: true` only on a sent tile (`draft.ts:316`). Only the fixture (and any hand-written data with both keys) has the shape. `addSession.ts` and `intake.ts` do not write `made_by` themselves; they go through `importGroups.ts`.

## 3. Why a made file shows twice

Two readers that do not know of each other: `buildStepsBare` numbers it as a File step (`step: true`), and `stepGroupsOf` lists it as an output of the step its `made_by` names (`stepGroups.ts:62`), whatever `step` says. So "2.2 · Output" inside the prompt and the next numbered File card are the same node. Seen on main with the old fixture: group 1 `1.1 prompt ; 1.2 output config-audit.md`, then group 2 `2 file config-audit.md`. With the fixture under the rule the second card is gone (item 2) and the page draws the output once, `4.2`, `5.2` (`design/audits/tr/tr-00/cli-page-dusk-1440-step.png`).

## 4. Every place a step number or step count is shown or stored

| Place | Where | Counts or shows |
| --- | --- | --- |
| Build page heading ("9 sessions · 17 steps · 3–10 Nov") | `src/pages/site/build/BuildSteps.tsx:1002` `steps-meta` <- `readerView.ts:33` <- `buildCounts` (`src/lib/build/readerSteps.ts:1097`) | Top-level reader steps (`steps.length`); outputs are not counted. Files are counted from attachments only. |
| Session head ("3 steps") | `src/pages/site/compose/SessionHead.tsx:72` `count`, fed `run.steps.length` (`BuildList.tsx:3252`) | Top-level steps of the session. |
| Session facts ("8 messages") | `src/lib/build/sessionFacts.ts:299` | Messages and compactions on one line of their own. Today it reads "8 messages"; the TR README's "Length: 8 messages" has no "Length:" on main. |
| Stored counts | `src/lib/build/buildCounts.ts:20` `storedCountsOf` (`step_count` = top-level steps), written by `buildCountsWrite.ts`, backfilled by `backfillCounts.ts` | Read by the Builds table and cards (`gallery.ts:905` sort, `gallery.ts:977`, `buildsModel.ts`, `BuildsTablePhone.tsx:100`), `galleryRanges.ts`, `imports.ts`, `ImportDestination.tsx`, `ComposeNew.tsx`. Profiles list builds as `BuildsTableBuild` rows from the same module (`src/pages/site/profile/profileEntries.ts:10`). |
| Post attachments ("2 steps") | `src/lib/build/postRefs.ts:108` `countTiles` (counts nested tiles too: every step plus what is inside it), `src/components/post/postCardModel.ts:44` `stepsWords`, `PostCard.tsx:118` | Its own count, not `storedCountsOf`. |
| Composer and other counts | `SandboxView.tsx:297`, `phone/phoneEditorModel.ts:91`, `SessionMapPanel.tsx:58`, `useSessionEdits.ts:504`, `useBuildActions.tsx:144,350`, `BuildPage.tsx:1085`, `pickLight.tsx:17`, `compare.ts:124`, `CompareView.tsx:43`, `rebuildModel.ts:354`, `rebuildRemoved.ts:11`, `PieceView.tsx:42` | Each counts its own list. There is no one function today (README Decision 4 asks for one). |
| Classification | `src/lib/classify/derive.ts` | Counts no steps; reads tiles (`tilesOf`, `derive.ts:145`) from the tree. Nothing to change for counts. |
| Before you send it | `src/pages/site/build/BeforeYouSend.tsx:115,180` with `READER_USES_COPY` (`readerSteps.ts:157`) | "Paste Step 2 · Homepage copy" and "Go to Step 2": LC-08 already replaced "Paste what step 8 gave you". The number is the producing step's, worked out when drawn from `pasteIns` (`readerSteps.ts:705`). |
| Comments | `src/pages/site/build/commentPieces.ts:100,106` | The piece's name "Step 3.2" and its badge, worked out when drawn; the comment row stores `node_id` (`src/lib/social/comments.ts:43`). |
| Notifications | `src/lib/notifications/stepNumbers.ts:17` | Store `metadata.node_id`, never a number; the number is worked out when the row is shown. |
| Library | `src/lib/library/savedItems.ts:108` `sourceOf` | A saved step snapshot stores `nodeId`; the title is copied. |
| Secret scan | `src/lib/build/secretScan.ts:37` | "Step 6" from `buildSteps` numbers; a piece at the top level that is no step (a made file, a command) is reported as "A tile" with no number. |

## 5. Every stored link between pieces

| Link | Stored as | Where |
| --- | --- | --- |
| Inputs | Node id: `payload.uses: [{ kind: "output" \| "file" \| "tool", node_id }]` | `usesOf`, `graph.ts:553`. A use of kind `output` names the made piece itself (the fixture's `uses` point at the file or code node). |
| Before you send it | Worked out from inputs, by id; nothing stored | `readerSteps.ts:705`: `context.byId.get(use.node_id)` looks only among the reader's **steps**, so an input that names a made file or code that is no step finds nothing and drops out of Before you send it. With the fixture under the rule, Step 4's two inputs (`config-by-command.md`, `config-issues.md`) are no longer steps. TR-04. |
| Check criteria | Node id or session key: `payload.tests` (`Tested = { node } \| { session }`) | `src/lib/build/stepAnswers.ts:110`. |
| A Check's commands | Not on main in `src/`. The connector writes `tried_with` (`draft.ts:417`) | TR-08 reads it. |
| Comment targets | Node id, session key or part key: `node_id`, `session_key`, `part_key` | `comments.ts:43,46`. The snapshot keeps copied text, and `facts` (`src/lib/social/work.ts:162`) includes each step's **number**, so renumbering alone marks a quote "Changed since". TR-04. |
| Suggestion targets | As comments, with the snapshot | `work.ts`. |
| Notifications | `metadata.node_id` | `stepNumbers.ts:17`. |
| Library | `nodeId` in the snapshot source | `savedItems.ts:108`. |
| Post attachments | Node ids; numbers worked out from positions | `postModel.ts:71`, `postCardModel.ts:137`. |
| `source_ref` | Object: `import_session_id`, the MC `source`, a copied build | `graph.ts:1171,1234`; never a number. |

No link is stored as a step number. The two places a number leaks into identity are the comment snapshot's `facts` and the reader's `byId` lookup of inputs among steps only.

## 6. The node type registry and every switch over kinds

- **Registry.** `supabase/migrations/20260823130000_node_type_registry_seed.sql` (26 rows), `20260827130000_node_type_help_copy.sql`, `20261001300000_sandbox_node_types.sql`. No `command` or `text` row on main. `src/lib/build/nodeTypes.ts` reads the rows, cached, inactive included.
- **The connector already uses both.** `supabase/functions/_shared/format/draft.ts:107-108` maps the format's `command` and `text` kinds to those types and writes `variant`, `heading`, `text`, `plan`, `workflow`, `completeness` and `order` (`draft.ts:295-320`); `supabase/functions/_shared/intake/readers/pieces.ts` (MC-11) reads commands, plans and file edits from session logs. But `create_composed_draft` refuses a node whose type is not in `node_types` (`20261227120000_mc06_composed_drafts.sql:283`, `BGTYP`), so a composed draft holding a command or text fails until the rows are applied. TR-05 and TR-06 write those rows.
- **Kind switches** (each needs `command` and `text`, or must skip them by name): `KIND_OF_TYPE` and `KIND_NAME` (`graph.ts:694,707`), `kindOfNode` (`graph.ts:741`), `tileSections.ts:657`, `tileLines.ts:53,106`, `mapInside.ts:193`, `phone/phoneEditorModel.ts:64` `KIND_ICON`, `PartWindow.tsx`, `partFields.ts`, `TileEditDialog.tsx`, `tileEdits.ts`, `duplicate.ts`, `stepKind.ts` (`STEP_KIND_COPY`, the instruction word), and the composer's tile recipes in `tileRecipes.tsx`.
- **What today's page does with them.** Neither kind is a step (`kindOfNode` is undefined), so neither is drawn in the List, the Map or the windows. But the side panel's "Other parts" (`readerSteps.ts:1060-1066`) lists every top-level node of an unhandled type by title or by its raw type, so the fixture's plan and commands show there as "text", "command" (`test-results/tile-rule/03-commands-in-a-step.png` from the walk). It lists made code there too, as it did before. TR-05 and TR-06.

## 7. Where secrets are scanned

- **Posting.** `src/lib/build/secretScan.ts:36` `scanTreeForSecrets` reads every string of every node's title, note and payload at any depth (`stringsOf`, depth 12), whatever its kind, with the patterns of `src/lib/secrets/scan.ts`. A command's output, a plan's text and a workflow's JSON are read already. Only the location is kind-blind: a piece that is no step is "A tile" (item 4).
- **Imports and the connector.** `supabase/functions/_shared/redact/index.ts` (`redactSecrets`, text) and `structured.ts` (decodes JSON and JSON Lines, redacts each string value with its key beside it, counts by kind). MC-11's readers run on the bundle after it, so a command's output arrives redacted; `Completeness.secrets_removed` carries the counts (`pieces.ts`).

## Differences from the reference README, and which prompt handles them

| Difference | Prompt |
| --- | --- |
| Made code is already off the steps (WD-11); only made files with `step: true` are numbered. The CLI build was 23 steps on main, not 30. With the fixture under the rule it reads 17 today. | TR-02 (keep it so for any `step: true` + `made_by`) |
| A made file shows twice only where both `step: true` and `made_by` are stored; no import or composer path writes both. | TR-02 |
| The newsletter build reads **9** steps under the rule with today's code, not 7: Step 1 is the RSS feed Tool and Step 4 the House style System prompt, both tiles (`step: true`). The README's 7 counts only prompts, the Check and the Manual step. Whether a Tool and a System prompt tile are setup (rule 5) is a decision. | TR-02 (question for Miles) |
| SW Decision 2 numbers the instruction `n.1` (`stepGroups.ts:84`). | TR-02 |
| "Paste what step 8 gave you" is gone: LC-08 made it "Paste Step 2 · Homepage copy". It still names the producing step, not the piece, and drops an input that names a made piece (item 5). | TR-04 |
| A comment snapshot's `facts` includes step numbers, so renumbering marks a quote "Changed since". | TR-04 |
| The session head counts top-level steps ("3 steps"), and session facts show "8 messages" on a line of their own (no "Length:"). There is no one count function. | TR-01, TR-02 |
| No `command` or `text` type in the registry or `KIND_OF_TYPE`; the connector already writes both and `create_composed_draft` refuses them until the rows exist. | TR-05, TR-06 |
| `tried_with` is written by the connector and read by nothing in `src/`. | TR-08 |
| `payload.order` is written by the connector and read by nothing in `src/`; outputs are ordered by `position`. | TR-02, TR-05 |
| "Other parts" lists the plan and commands by their raw type names. | TR-05, TR-06 |
| A made piece that is no step is "A tile" in the secret scan. | TR-03 |
| A prompt with one line shows it as the title and again in the notepad box (seen in every picture in `design/audits/tr/tr-00/`). | TR-01 |
