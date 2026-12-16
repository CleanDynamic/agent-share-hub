# WD-11 plan: where code sits

Branch `claude/youthful-cori-j9w7qj` (the session's branch; the prompt names `wd-11-code-stored-shape`). WD-10 has merged (`c156ed7`).

## Part 0: what reads and writes a code node

| Place | What it does with code |
| --- | --- |
| `CODE_TYPE = "code"` (`graph.ts`) | The type. A step kind `code` (`KIND_OF_TYPE`), so a top-level code node is a numbered step |
| `addCode` (`graph.ts`) | Writes `source`, `language`, `filename`, `tool`, `model`, `entrypoint`, `session`; with `parentId` places it inside a step (`nestHomeRefusal`) |
| `setCodeSource` (`graph.ts`) | Changes `source` and `language` |
| `tileExtras.ts` cleaners for `code` | `filename`, `tool`, `model`, `part_of`, `runs_where` |
| `AddCodeDialog.tsx`, `TileEditDialog.tsx`, `tileSections.ts` | The windows; untouched here (WD-12, WD-13) |
| `portable.ts`, `convert.ts`, `buildWords.ts`, importers (`replyDraft.ts`, `setup.ts`) | Write `source`, `language`, `filename`; read as before |
| `nestRefusal` / `nestHomeRefusal` | A manual step held nothing (SW Decision 3) |
| `madeByOf`, `madeFilesOf`, `madeFileNamesOf` | Files only |
| `stepGroupsOf`, `groupOutputs`, `outputsOfFiles`, `groupCountsOfRows` | Made files only; a manual step grouped nothing |
| `placementOf` | A top-level file with `made_by` is an output |
| `sitsOffSteps`, `buildSteps`, `numberedSteps` | Built nodes and setup repositories sit off the steps |
| `madeByOfNodes` (`mapMoments.ts`) | Already reads `made_by` on any top-level node, files and code alike |

**A line diff already in the repo?** No. `sourceVersions.ts` (library) and `compare.ts` / lineage compare whole steps and versions, not lines of text. `lineDiff` is new, with no dependency.

**Database.** WD-00 found nothing checks payload keys (`wd-00-before.md`, step 4: `node_types.schema.fields` is read, never enforced). So WD-11 writes no migration.

**Code nodes in the fixtures today, by where they sit.** `grouped.ts`, `ca21.ts`, `shapes.ts`: top-level code (a code step) and code sent with a prompt; none made, none in a manual step. `wd.ts`: one top-level code step (Step 7). The WD fixture's nine steps keep their kinds, so every earlier WD test reads them as it did; the four places are `wdCodeTree()`.

## What this prompt does

1. `codeRoleOf(tree, node)` (`codeRole.ts`): prompt, sent, made, manual.
2. `nestRefusal` and `nestHomeRefusal` let code, and only code, into a manual step; `NEST_COPY.manual` says "A manual step holds code only." Code in a manual step is 6.1, 6.2 (a manual step has no instruction to number).
3. `made_by` on code: `madeFilesOf`, `madeFileNamesOf`, `stepGroupsOf`, `groupOutputs`, `groupCountsOfRows`, `placementOf` read it like a made file; `isMadeCodeNode` keeps made code off the numbered steps. `addCode` takes `madeBy`.
4. The keys (`codeFields.ts`): `ask`, `purpose`, `scope`, `based_on`, `earlier_effect`, `changed_after` + `changed_note`, `shared` + `not_shared_reason` + `removed_note`, `language_set`, `repo_ref`, `needs`, `how_used`, `what_happened`, `credit`, `licence`, `states`. Cleaners refuse out-of-range values with a plain sentence; `codeFactsOf` reads them defensively. `shared: "none"` lets `source` be empty and needs `purpose`.
5. `lineDiff`, `diffCounts`, `patchOf` (`lineDiff.ts`) and `codeVersionsOf` (`codeVersions.ts`).
6. `kindNameOf`: a top-level code step reads "Code prompt" in the List's place line, the copy line and the edges' place line; code inside a step stays "Code".
7. The fixture: `wdCodeTree()` in `src/dev/fixtures/wd.ts`.

Tests: `src/lib/build/codeWhereItSits.test.ts`.
