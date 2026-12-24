# LP-10 plan

Built after LP-09, on this session's branch. Copy reads a group's definition out of the build and hands it over with what a reader needs. No migration.

## Assumptions

- A group's files are, in order: its setups, the piece its `definition` names, and every piece that says it defines the group. Each is given at its newest version (LP-09 Part 4).
- The step that started agents was a prompt, so that prompt is part of how they were set up and is given too. A loop's turns are never given.
- What a file is for is read from its place and its first lines: `.claude/settings.json` with a Stop hook is "The Stop hook". A file in no known place is named plainly.
- A chat's loop is a prompt. Nothing starts it but a person, so it says "Readable, not runnable as is".
- Text is data: nothing in a file is run or followed.

## Plan

- Part 1: `groupCopy.ts` (what it gives, needs and leaves out), `groupDownload.ts` (the zip), `GroupCopyWindow.tsx` -> verified by: `groupCopy.test.ts`, `lp10.test.tsx`, the walk.
- Part 2: each file kept in its own format and folder -> verified by: the per harness cases in `groupCopy.test.ts`.
- Part 3: "Copy the loop instead" in the window of a turn or a conversation (`RecordedIn`) -> verified by: `lp10.test.tsx`.
- Part 4: the fixture's loop, and a key in a file -> verified by: `groupCopy.test.ts`.

## Differences from the prompt

| The prompt | What was built |
|---|---|
| "What you need", and the picture's "You will need". | The prompt's words. |
| The picture's `{repo}`. | The sample file has `{base_branch}` and `{max_reviews}`, so those are what it says to replace. |
| "The builder's paths". | "The builder's home folder": a file's place in the project (`.claude/agents/`) is kept, because it is what makes the file work. A home folder inside a file becomes `{home}`, listed under What you need. |
| "README" | `README.md`, which is written for the copy: the loop's lines, the files, what is needed and the credit. |
| Sessions that ran beside each other. | Often nothing defines them. Copy then gives the README alone, which says how each was set up. |
| The menu of a definition piece. | Its Copy opens the window. A step that is both a turn and a definition copies as itself. |
| Four buttons in the builder's group window at 390. | Done is left out there, since Close stands at the top. |

## Done

- **Part 1:** Copy is on each group, in its window, on the pieces that define it and under Used by. The window shows the files with their folders, what is needed, what is left out and a preview, and gives a zip or the clipboard. The credit is in the window and in the README.
- **Part 2:** hooks, agents, skills, commands, rules, saved workflows, GitHub Actions, scripts and platform workflows are each given as they are. A workflow file kept as an upload is cleaned as it is downloaded.
- **Part 3:** the window of a turn, or of a conversation an agent had, offers the group instead.
- **Keys** are taken out before the text is shown, copied or zipped, and the reader is told what to supply. A task file goes with nothing ticked, and a progress file empty.
- Focus now lands on the title when a group's window opens. It stayed on the page before (`GroupWindow.tsx`).
- The walk's LP-10 step passes at 1440 and 390; pictures in `lp-10/` at four widths in both themes.

## For Miles

- Nothing to apply.
- A build with no builder named on the page shows no credit line, because there is nobody to credit.
