# LP-07: imports propose groups

Branch `lp-07-import-proposals`. Pull request title: **LP-07 groups proposed from imports, confirmed by the builder**.

Reference README import rules. Picture `10-comp-proposal.jpg`.

## Part 1: what is proposed

From an import or the connector (MC), propose:
- **ran beside:** sessions whose source records overlap, or whose worktrees are in one repository with explicit launch links; never from branch names alone;
- **repeats:** turns started by a recorded hook, `/loop`, scheduled task or a script the import includes;
- **each:** a step whose log shows agents started from one setup per item;
- **a planner:** a step with a plan and delegated subagents (RT-06 already nests them).

## Part 2: the proposal

In the composer's details column: what was found and why ("Each worked in its own worktree of typed-config", times when recorded), the members ticked, the join if one is found, the sentences, "Group them" and "Not now". Nothing is grouped silently. A dismissed proposal does not come back for the same members.

## Part 3: MC's format

The build format (MC-04) gains `links` in the reference README's shape, and the checker reports a link to a missing part as an error and a group with no join as a gap. A composed draft's links arrive as proposals too.

## Part 4: tests

A fixture import with three overlapping worktree sessions proposes one group; branch names alone propose nothing; "Not now" leaves the draft unchanged.
