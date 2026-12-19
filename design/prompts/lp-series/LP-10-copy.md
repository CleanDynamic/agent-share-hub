# LP-10: Copy

Branch `lp-10-copy`. Pull request title: **LP-10 Copy gives the definition and what it needs**.

Reference README Decision 11 and Copy per harness. Picture `09-w-copy.jpg`.

## Part 1: what Copy opens

On a group, a definition piece, or the group window's button, Copy opens one window: What you get (each file by name, with its folder as a note), What you need (harness features, connections, variables to replace), Left out (the recorded turns, outputs, paths, earlier task state), a preview, and Download n files and Copy to clipboard. Credit is kept ("From <build> by @<builder>").

## Part 2: per harness

The table in the reference README decides the files. Native formats are kept; nothing is converted between harnesses. A chat harness's loop or schedule copies as text with "Readable, not runnable as is".

## Part 3: a turn on its own

Copy on a single turn or delegated task copies that piece, as today; the window offers "Copy the loop instead".

## Part 4: tests

Copy the fixture's loop: two files and a README, no transcript text, credit present; a secret in a definition file is removed before it reaches the clipboard.
