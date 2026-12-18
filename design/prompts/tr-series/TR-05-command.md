# TR-05: Command

Branch `tr-05-command`. Pull request title: **TR-05 the Command tile, recorded order and folding**.

Reference README: Decisions 6, 10, 13, the stored shape, the card table. Research `01-command.md` for detail, `04-tile-structure.md` for placement (it replaces 01 on placement). Pictures `03-commands-in-a-step.jpg`, `05-window-command.jpg`.

## Part 1: the kind

- Migration, written not applied: a `command` row in the node type registry, with its label, category and schema, following `20261001300000_sandbox_node_types.sql`.
- The payload reader for the stored shape. `where` is a label ("project root"); an absolute path with a home folder is reduced to the folder name before storing.
- Secrets are scanned in `command` and `output.text` before storing; matches are removed and counted in `completeness.secrets_removed`.

## Part 2: the tile

Inside its step, in `order`. Eyebrow "Command · <harness>", the command in mono as the title, two output lines only when the output has something past the summary, footer "Exit code 1 · 1.8 s · 31 lines" or "Interrupted" or "End not recorded", and "Open command". No colour for exit codes.

Two or more commands next to each other fold under "3 commands", open by default when there are three or fewer and closed above that. The fold is view state.

## Part 3: the window

Inputs (the version of the code it ran against), Command (with "Run in the project root" and its place: "Second of 3 commands in Step 5, in the order the session recorded", or "Order not recorded"), Output (first 10 and last 6 lines, "16 lines folded here", Show all), the three completeness rows from TR-09, Facts (Requested by, Where, End, Duration, Listed in from TR-08, Source), More details. Footer: Copy output, Copy command.

## Part 4: a command run by hand

A Manual step with `payload.command` draws with the Command look and eyebrow "Command"; its step number is its own. The window adds "Ran by hand".

## Part 5: tests

The CLI fixture's three commands draw in order, fold and unfold; a long output folds with the exact count; a fake key in output is removed and counted; a command with no order says so. Until the registry row is applied, the page draws commands and the composer does not offer them.
