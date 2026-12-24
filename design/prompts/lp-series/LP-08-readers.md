# LP-08: readers

Branch `lp-08-readers`. Pull request title: **LP-08 parentage first, repeated history removed, worktrees read**.

Reference README import rules. Follows MC-11's reader rules.

## Part 1: parentage

The Claude Code and Codex readers place subagent and teammate work by explicit parent links (hook fields, child transcript references, thread ids) before timestamps. A teammate stays its own session linked from the step (AG Decision 2).

Both readers record `order` on a step's subagents as well as on its outputs, from the one sequence the log gives, so they are numbered together (`src/lib/build/insideOrder.ts`). Where the log gives no order for one of them, leave its `order` out: the step then keeps subagents before outputs, and nothing is guessed.

## Part 2: repeated parent history

A Codex child log that starts with its parent's history keeps only the child's own turns; the removed span is noted in the reader's report as counts, never text.

## Part 3: worktrees and loops

`git worktree list --porcelain` output, when included, fills `ownCopy`. Hook configuration and `/loop` or scheduled-task records, when included, become a `repeats` proposal (LP-07) and a definition piece with `defines`. Transcript writes that lag a hook are never treated as the final transcript.

## Part 4: tests

Fixtures: a Claude Code session with two subagents and a Stop hook loop; a Codex parent with a child whose log repeats the parent; a worktree list. Assert placement, a plan written before the subagents numbered before them, no duplicated turns, and that nothing is run.
