# TR-08 plan

Follows TR-07 on the same branch.

## Assumptions

- `payload.tried_with` is already in the schema, the import reader and the fixture (TR-01, MC-03). Nothing wrote it from the composer.
- Two keys are added beside it. `tried_with_proposed: true` marks links an import proposed and the builder has not kept. `tried_with_removed` counts linked commands deleted since the builder last changed the list.
- The builder's note on a command is the node's own note (`build_nodes.note`), so it is the same words in both windows.

## What a Check was

| Place | What it did |
| --- | --- |
| The tile's foot | Nothing about commands |
| `PartWindow.tsx` | The test's description and pass criteria; no commands |
| `StepCard.tsx` (the step viewer) | The same |
| The command window | Listed in, read from the fixture's own ids |
| The composer | No way to link a command |
| Results | "Passed", "Failed", "14 of 14 passed", with a green or red dot |
| Remove on a made piece | Did nothing: the action looked for it among the steps only |

## Plan

- Part 1: `src/lib/build/triedWith.ts`, one reader; Listed in is worked out from the Checks -> `triedWith.test.ts`.
- Part 2: the foot, `CheckWindow.tsx`, `TriedSection.tsx`, the step viewer's card, the command window's Facts -> `tr08.test.tsx`, the walk.
- Part 3: a picker in both windows; an import's links confirmed in the "How this was put together" panel -> the walk.
- Part 4: two Checks and one command, a deleted command, no words of proof.

## Report

### Done

- Part 1: a Check's links are read by one function. "Listed in" is worked out from every Check that lists the command and is stored nowhere.
- Part 2: the Check's foot says "Tried with 5.4 and 5.5", or "Tried with 6 commands" past three. Its window, and its card in the step viewer, have "How it was tried": each command's number, words, end and note, each going to that command. The command says "Listed in Step 6 · Check".
- Part 3: the builder links from the Check ("Add a command", newest first) or from the command ("Add to a Check"). An import may propose links; the builder sees them marked and keeps or removes them, and nobody else sees them until then.
- Part 4: `triedWith.test.ts`, `tr08.test.tsx` and the walk's TR-08 step, which links, unlinks and deletes. Pictures in `tr-08/` at 1440, 1180, 900 and 390 in both themes.
- Remove in a made piece's own menu now removes it, with Undo. It had done nothing since TR-03, and a deleted command could not have reached its Check without it.

### Differences

- A Check no longer says "passed" or "failed". Its results read "Met 14 of 14" and "Not met", and the dot beside them is neutral. The stored keys are unchanged. "Pass criteria" stays: it is what the builder set, not a result.
- On the build page a step opens in the step viewer (ST and VW series), so "How it was tried" is there as well as in the window the picture shows.
- Facts says "Added" with the day, and not "Written by The builder": the record does not say who wrote it.
- On the build page the builder's "Add a command" goes to the composer, where every other change is made.
- Copy check stands beside Suggest an edit.

### For Miles

- No migration.
- Duplicate has the same gap Remove had: it finds steps only. Nothing offers it on a made piece today.
- The phone's tile shows the Check kind's own icon, which is a tick. It was there before and means the kind, not a result.
