# MC-11: bundles and the first two session readers

Branch `mc-11-session-readers`. Pull request title: **MC-11 source bundles, Claude Code and Codex readers**.

Research 02, sections 1, 7 and 9.1 to 9.2, are the specification.

## Part 1: bundles

- `_shared/intake` gains `SourceBundle`: entries (name, bytes, media type, hash), selected entries, acquisition (method, exported at, producer version). Readers stay pure: no I/O, only what the bundle holds.
- Today's readers keep their string interface through a one-entry bundle, so nothing changes for them.
- Unpacking is bounded before any reader runs: entry count, total size, nesting, no path traversal, no following paths named inside records.
- Readers return the three outcomes as today, plus `known_losses` codes and separate lines for recognition, missing references and grouping doubts. The 0 to 1 confidence stays for routing only.
- Redaction runs on decoded string values, keeping structure and ids intact.

## Part 2: Claude Code reader

As research 02 section 9.1: pair tool calls and results by id; a tool result is never a person's prompt; use origin and trigger fields; subagent logs become children of the step that started them, only if supplied; spilled outputs resolve only inside the bundle; model, cwd and config changes become session events with their turn; saved transcripts and `stream-json` are separate profiles; partial and complete messages are never counted twice; subagent token fields are never summed.

## Part 3: Codex reader

As section 9.2: the tagged rollout union, not five record types; `turn_context` records model, effort, approval and sandbox per turn and never makes a step on its own; calls and outputs joined by id; compaction kept; incomplete content kept as missing.

## Part 4: where each record lands

Both readers place what they read by the tile rule (`design/reference/tile-rule/README.md`), never as extra steps:
- a message the person sent is a step's prompt; a tool result is never a prompt;
- a shell command the harness ran (Claude Code `Bash`, Codex `exec_command` and its shell calls) is a `command` inside the step whose prompt led to it, with `order` from the log, its output, exit code or interrupted, and duration when recorded; secrets are removed from command and output before storing and counted in `completeness`;
- a file the harness wrote or edited is code or a file inside that step; a later edit of the same path is a new version linked to the earlier one, never a copy;
- a plan (Claude Code plan mode and its plan file, `TodoWrite` lists; Codex `update_plan`) is a `text` with `variant: "plan"`, the items, and states in the log's own words with where and when they were recorded; a later plan in the same session links as `revision_of`;
- an output the log cuts short records `cut_by_source` with the count it gives;
- anything that cannot be tied to a step goes on the session with Producing step not recorded;
- subagent and teammate work is placed by explicit parent links before timestamps; a Codex child log that repeats its parent's history keeps only its own turns (LP-08);
- a hook configuration, `/loop` or scheduled task found in the bundle becomes a definition piece, and its turns a `repeats` proposal (LP-07).

## Part 5: fixtures and tests

Synthetic fixtures per producer version, including a resumed session, a compaction, two subagents, a split secret, a prompt that runs three commands and edits two files, a plan revised later, and an output the log truncated. Assert no command, plan or edited file becomes a step. Each fixture records producer version and expected losses. Unknown record types are kept and counted, never dropped silently.
