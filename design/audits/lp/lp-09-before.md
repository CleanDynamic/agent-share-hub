# LP-09 plan

Checked on `claude/gifted-hawking-ezjdqn` after LP-08. Each version of a file is a piece of its own, joined by `based_on`, so a turn can name the one it used. No migration.

## Assumptions

- The stored shape has no place for a version on a turn, so a turn's version is worked out: the newest one made in a step before it, and never later than the one `definition` names. Step 17 made version 2, so turn 3 used version 1 and turn 4 used version 2.
- A first version whose step was not recorded was there from the start. Where the record can't tell, nothing is said.
- What the build holds of a file that is not code is its summary and what it says to do, so those are its "text" here. A change to anything else is not a new version.
- A prompt that defines a loop has no version.

## Plan

- Part 1: `definitionVersions.ts`, the pin in `linkProposals.ts` and `linkMaking.ts`, and the write in `useComposePrompts.ts` -> verified by: `definitionVersions.test.ts`, `lp09.edit.test.tsx`.
- Part 2: `rule_from` in `buildLinks.ts` and `buildLinkWrites.ts`; the notice in `GroupWindow.tsx`; the lines read again in `LinkMaking.tsx` -> verified by: `lp09.versions.test.tsx`, the walk.
- Part 3: "Used version 1 of settings.json" and "Older turns used version 1" -> verified by: the same.
- Part 4: `definers` gives the newest version of each file -> verified by: `definitionVersions.test.ts`.

## Differences from the prompt

| The prompt | What was built |
|---|---|
| Editing a file a turn used makes a new version. | It lands in the same session with "Producing step not recorded", and the builder can move it into the step that made it. A version no turn has used is edited in place. |
| Copy offers the current version. | "Copy the loop" comes with LP-10. What it will read, the newest version of each file that defines the loop, is here and tested. |
| The four lines and `rule_from`. | `rule_from` stays while any line is as the file gave it, and goes when the builder has replaced them all. A hook file gives no Stop, so the Stop the loop has is kept when the lines are read again. |
| The notice names the file. | By its short name, "settings.json". When the lines have a version, "From settings.json, version 2" stands in place of the "Set up in" line in the window. |
| Picture 08. | The window keeps LP-05's headings and turn rows. New here: the version line and "Older turns used version 1". "Copy the loop" is LP-10's. |

## Done

- **Part 1:** a loop's `definition` names the version its last turn used, set when the loop is confirmed or made by hand. New text for a file a turn used is a new version. The old one, the loop and its lines are untouched. Undo takes the new version back.
- **Part 2:** the builder is told of a newer version and can read its lines again. Now and Version 3 stand side by side, one above the other on a phone. Nothing changes until "Save these lines".
- **Part 3:** a turn's window names the version it used. A loop whose turns used one version says nothing of older ones.
- **Part 4:** the walk's LP-09 step at 1440 and 390; 32 pictures in `lp-09/`, at four widths in both themes.
- In the sample data the loop's lines say more than its file does. `rule_from` was added there by hand.

## Checks for LP-07 to LP-09

- Full suite on LP-08's commit: 16,719 tests, 39 failed, the same 39 that fail on main. LP-07's commit had one more, in `addPieceToDraft.test.ts`, put right in LP-08.
- Full suite on LP-09's commit: 16,740 tests, 41 failed: the 39 that fail on main, and two more.
  - `lp09.versions.test.tsx` compared the notice's words with a space that went when its link moved to its own line. The test is corrected and passes.
  - `SandboxPage.sessions.test.tsx`, "a 66-prompt session replaces the empty Session 1", found 67 rows, once, while a build and the walk ran beside it. It passed every time after: alone, and in 8 of 8 runs under load, the same as on LP-08's commit. That test has no loop, so nothing LP-09 added runs in it. The full suite was not run again after the test was corrected.
- Types are clean. Lint has no errors; the warnings are in files that had them. `vite build` passes.
- Deno format tests: 31 pass, 2 fail. The same 2 fail on main ("a label is accepted and turned into its id" and "mc06-iht-rows.json is draftOf's rows").
- The walk passes from LP-05 to LP-09, at 1440 and 390. LP-08's step read a row before it was saved in one run in three; it now waits for the save.

## For Miles

- `parse-transcript` and `mcp` need deploying before an upload or a connector send is read the LP-08 way.
- The OpenBuilds plugin does not send the settings file, or the threads a Codex session started. Until it does, a zip of the files is what gives a loop its definition.
- Versions of an agent (AG-01) work as they did. The two kinds of version are not joined.
