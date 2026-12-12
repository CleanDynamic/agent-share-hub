# WD-11: Code, where it sits and what it holds

Read `design/prompts/wd-series/README.md` (Decisions 18 to 26), then `design/reference/code/README.md`, `RESEARCH.md` and `canvas/Main.dc.html`.

Pull request title: **WD-11 where code sits**. Branch `wd-11-code-stored-shape`. Nothing on screen changes in this prompt except through the fixture and the words "Code prompt".

## Part 0

Plan file `design/audits/wd/wd-11-before.md`: `CODE_TYPE` and every reader and writer of a code node's payload (`addCode`, `setCodeSource`, `AddCodeDialog.tsx`, `TileEditDialog.tsx`, `tileSections.ts`, `portable.ts`, `convert.ts`, `buildWords.ts`, the importers), `nestRefusal`, `madeByOf`, `madeFilesOf`, `groupOutputs`, `outputsOfFiles`, and any line diff already in the repo (Compare, lineage). Count the code nodes in the fixtures by where they sit today.

## Part 1: where code sits (Decisions 18 to 20)

- `codeRoleOf(tree, node)`: `"prompt"`, `"sent"`, `"made"` or `"manual"`. Every place that names or numbers code reads it.
- `nestRefusal` lets a code tile (and nothing else) go inside a manual step. Its test table gains the case.
- `made_by` on a code node: `madeByOf`, `madeFilesOf`, `groupOutputs` and `outputsOfFiles` treat a made code node as they treat a made file. Made code is never a top-level step.

## Part 2: the keys

All optional; existing keys keep their meaning (`source`, `language`, `filename`, `tool`, `model`, `entrypoint`).

| Key | Holds |
| --- | --- |
| `ask` | A code prompt's words: "What did you ask?" |
| `purpose` | "What does this code do in your build?" (or "What is it, and why was it sent?" for sent code) |
| `scope` | `whole`, `part`, `changes`, `unsure` |
| `based_on` | The id of the earlier code or file node this changes |
| `earlier_effect` | `replaces`, `adds`, `copy` |
| `changed_after` | `none`, `person`, `ai`, `both`, `unsure`, with `changed_note` one line |
| `shared` | `all`, `selected`, `none`, with `not_shared_reason` (`private`, `personal`, `permission`, `other`, `unsaid`) and `removed_note` |
| `language_set` | `true` when the builder picked the language; a guess never overrides it (Decision 24) |
| `repo_ref` | `{ repo, path, commit }` for code taken from the session's repository |
| `needs`, `how_used`, `what_happened`, `credit` | One short line each |
| `licence` | As the dataset's `terms`; read from the repository tile when there is one |
| `states` | As the dataset's: a fact's key to `not_recorded`, `unknown`, `not_applicable` or `not_shared` |

With `shared: "none"`, `source` may be empty and `purpose` is required. Cleaners refuse out-of-range values with a plain sentence. If WD-00 found the database checks payload keys, write the migration and leave it for Miles.

## Part 3: changes

`lineDiff(before, after)` in `src/lib/build/lineDiff.ts` (or the repo's own, if Part 0 found one): lines kept, added and removed, with counts for "+3 −1". `codeVersionsOf(tree, node)` follows `based_on` back to the first version and gives each version's step. A `based_on` that no longer resolves reads as "Changes only".

## Part 4: fixture

Add to the WD fixture the four places drawn in `design/reference/code/pictures/`: Step 3's prompt with `router.ts` sent with it from the repository and `Search.tsx` version 2 made by it (`based_on` Step 1's version, changed by a person); Step 4, a code prompt with part of `Search.tsx` and its question; Step 6, a manual step holding `deploy.sh`.

## Checks

Unit tests: `codeRoleOf` for each place; a manual step takes code and refuses everything else; made code numbers after what was sent with its step; every old code node reads unchanged (snapshot before and after); `lineDiff` on additions, removals, an empty side and identical text; `language_set` beats a file ending.
