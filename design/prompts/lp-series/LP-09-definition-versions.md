# LP-09: definition versions

Branch `lp-09-definition-versions`. Pull request title: **LP-09 turns pinned to the version of what defined them**.

Reference README Decision 6 and Stored shape (`rule_from`).

## Part 1: versions for files and code

A File, Code or Workflow that `defines` something keeps versions the way `codeVersions.ts` does for code: a new version when its text changes after a turn has used it. AG-01's agent versions are unchanged.

## Part 2: pinning

A link's `definition.version` is set when turns are recorded or confirmed. Each turn's window says "Used version 1 of settings.json"; the loop's window says "Older turns used version 1" when versions differ.

## Part 3: the version the lines came from

A loop's four lines (When, Then, Continue, Stop) are read from a file and are then the builder's to change. They never update by themselves: the builder may have edited them, and older turns ran on the older file.

Store the version they were read from on the link, as `rule_from: { node, version }`. `definition.version` can't do this job, because Part 2 sets it when turns are recorded.

- Set it when the builder saves lines that were read from a file, in LP-06's Repeats questions or in a proposal they confirm (LP-07). A file with one version is version 1.
- Leave it out when the builder typed the lines. It stays when they change some of them. It goes when none of the lines is as the file gave it, because then they typed them all.
- Loops made before this prompt have none. Show nothing for them, and never fill it in from `definition.version`.
- Add it to the one reader and the one writer (`buildLinks.ts`, `buildLinkWrites.ts`). A copy of the build points it at the copied file, and leaves it out when the file didn't come along, as `definition` does.

## Part 4: when the file has a newer version

In the loop's window, for the builder only, one line: "settings.json has a version 3. These lines are from version 2." After it, a link: "Read the lines again". It shows whenever the file has a later version than `rule_from.version`, and nothing changes until the link is used.

The link opens LP-06's Edit at "When did it go round again, and when did it stop?":

- The new file's lines stand beside the current ones, each side named: "Now" and "Version 3". The fields hold the new lines, still the builder's to change.
- A line that can't be read from the new file keeps the current one, and says so.
- Nothing is saved until the builder confirms. Closing leaves the lines, `rule_from` and the notice as they were.
- Confirming saves the lines (and the limit LP-06 reads from Stop) and sets `rule_from` to the new version. It doesn't change `definition.version` or which version any recorded turn used.
- When no line can be read from the new file, say so and keep everything, `rule_from` included.

Readers never see the notice. The loop's window tells them which version the lines describe: "From settings.json, version 2". The builder sees the same line when there is no newer version.

Two things in LP-06's code to know:

- Every version of a file is its own piece, in one chain (`codeView.chain`), so "newer" means later in the chain of `rule_from.node`.
- "Which file?" offers each file once, at its newest version (`definitionChoices`). A loop that names an older version must still show its file's name there.

Edit on its own reads nothing from the file the loop already names, so a line the builder cleared stays cleared. Keep it that way.

## Part 5: tests

- Edit `settings.json` after four turns: the loop shows version 2, turns 1 to 3 say version 1, and Copy offers the current version.
- Add a version 3: the lines stay as they were, the builder sees the notice with its link, and a reader sees "From settings.json, version 2" and no notice.
- Read the lines again and close: nothing is stored. Read them again and confirm: the lines and `rule_from` change, and `definition.version` and every turn's version don't.
- A version 3 with no Stop that can be read keeps the current Stop.
- A line the builder edited is still there after version 3 is added, and beside the new one when they read the lines again.
- Lines the builder typed store no `rule_from`, and show neither the notice nor the reader's line. The same for a loop made before this prompt.
- A copied build points `rule_from` at its own copy of the file.
