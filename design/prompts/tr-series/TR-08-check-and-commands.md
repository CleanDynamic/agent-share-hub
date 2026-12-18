# TR-08: a Check and its commands

Branch `tr-08-check-and-commands`. Pull request title: **TR-08 Tried with and Listed in**.

Reference README Decision 9. Pictures `03-commands-in-a-step.jpg`, `04-window-check.jpg`.

## Part 1: the link

`payload.tried_with: [node id]` on a Check, read by one function. A command's "Listed in" is worked out from every Check that lists it.

## Part 2: drawing it

- The Check's footer: "Tried with 5.4 and 5.5".
- The Check window gains How it was tried: each command with its number, the command, its end and the builder's note, and "Add a command" for the builder. One line: "Linked by the builder."
- The command window's Facts: "Listed in Step 6 · Check".

## Part 3: making the link

The builder links from either window (a picker of the commands in the build, newest first). Imports may propose a link when the source names it; the builder confirms it in review.

## Part 4: tests

Two Checks list one command; deleting a command removes it from `tried_with` and the Check says so in its window; no word "passed" or "proves" anywhere.
