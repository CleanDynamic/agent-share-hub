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

## Report

### Done

- Part 1: the `command` type is a migration, written and not applied. Before a command is stored its folder becomes a label ("cli", never "/Users/sam/code/cli"), and keys found in the command and its output are taken out and counted. This runs in the draft writer and wherever the app writes a row.
- Part 2: a command's tile says "Command · Claude Code", the command in mono, two lines of output only where the footer leaves something out, and "Exit code 1 · 1.8 s · 31 lines". Two or more in a row sit under "3 commands", open for three or fewer.
- Part 3: the window has Inputs, Command, Output (the first 10 and last 6 lines, with the exact count between), what is missing, Facts, More details, Copy output and Copy command.
- Part 4: a Manual step that ran a command reads as a command, keeps its own step number, and its window says "Ran by hand".
- Part 5: `commandFacts.test.ts`, `tr05.test.tsx`, the walk's TR-05 step, and pictures in `tr-05/` at 1440, 1180, 900 and 390 in both themes.

### Differences

- Every command has "Open command". The picture leaves it off 5.3 and 5.5; TR-03 gives every piece one Open link.
- The window's first line keeps the app's order, "5.4 · Command · Step 5".
- 15 lines are folded, where the prompt says 16: the fixture's output is 31 lines, and 10 and 6 are shown.
- Where says "project root". Whether it ran on a computer or in the cloud is not recorded, so "Local" is not said.
- More details lists the shell and the line in the session log only when they were recorded.
- The site keeps the word "run" off the screen, with a list of exact exceptions. "Run in the project root" is the prompt's own wording, so it is on that list; any other folder reads "In the folder cli."
- The command and its output have a drawn edge, as every code block in a window does, so they stand out on the light theme's white window.
- "Expand all" shows every command, so the "3 commands" row is not drawn then.

### For Miles

- Apply `20270112120000_tr05_command_type.sql` before a build with a command can be saved.
- The composer does not offer a command yet. TR-10 adds it.
- The Deno tests under `supabase/functions/` could not run where this was built. The same code is covered by the vitest files.
