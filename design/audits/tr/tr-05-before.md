# TR-05 plan

Checked on TR-04 merged with main, TR-02 and TR-03 (`39ca740c`). It follows TR-00 items 1, 6 and 7 (`tr-00-before.md`).

## Assumptions

- The session runs on the environment's branch `claude/intelligent-shannon-ucx358`, not `tr-05-command`.
- A command's stored keys stay as the readers write them: `command`, `requested_by`, `harness`, `where`, `end`, `duration_ms`, `output`, `ran_against`, `completeness`. Nothing is renamed.
- TR-08 writes `tried_with` and TR-09 owns the completeness rows for every kind. The command window reads both now, so it says what is recorded today and needs no change when they run.
- The composer adds a command in TR-10, so nothing is offered here.

## What a command was

| Place | What it did |
| --- | --- |
| `node_types` | No `command` row, so a build with one cannot be stored |
| `format/draft.ts` | Stored a command as the document gave it: a full folder path and any key in its output went in |
| `BuildList.tsx` | One tile per command, no fold, no output on the tile |
| `PartWindow.tsx` | A plain window: the command, four facts, the output with nothing said about what is missing |
| A Manual step with a command | Drawn as a manual step; the command was not shown |

## Plan

- Part 1: `20270112120000_tr05_command_type.sql`, `_shared/format/command.ts` (`commandForStorage`), used by the draft writer and by every row the app writes (`commandCleaned`) -> `commandFacts.test.ts`.
- Part 2: `commandFacts.ts` (facts, sample, runs), `CommandsRun` and `CommandSample` in `BuildList.tsx` -> `tr05.test.tsx`.
- Part 3: `CommandWindow.tsx`, `completeness.ts` -> `tr05.test.tsx`, the walk.
- Part 4: `manualCommandOf`, `ManualCommandBody` -> `tr05.test.tsx`.
- Part 5: the tests above, the walk's TR-05 step, pictures in `tr-05/`.
