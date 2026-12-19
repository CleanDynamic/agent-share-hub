# LP-09: definition versions

Branch `lp-09-definition-versions`. Pull request title: **LP-09 turns pinned to the version of what defined them**.

Reference README Decision 6.

## Part 1: versions for files and code

A File, Code or Workflow that `defines` something keeps versions the way `codeVersions.ts` does for code: a new version when its text changes after a turn has used it. AG-01's agent versions are unchanged.

## Part 2: pinning

A link's `definition.version` is set when turns are recorded or confirmed. Each turn's window says "Used version 1 of settings.json"; the loop's window says "Older turns used version 1" when versions differ.

## Part 3: tests

Edit `settings.json` after four turns: the loop shows version 2, turns 1 to 3 say version 1, and Copy offers the current version.
