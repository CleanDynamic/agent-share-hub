# AG-09: behind a link, limits, cleanup and the walk

Branch `ag-09-cleanup`. Pull request title: **AG-09 conditional questions, typed limits and cleanup**.

## Part 0

Plan file. For every field the Agent and Team progressions can store, list:
- which path asks it;
- which answer brings it up;
- where it shows in the panel.

## Part 1: asked only when needed

- **Memory:** asked only when the agent starts on its own or the file names memory.
- **Schedules:** asked only for a run that started on its own.
- **Limits:** asked only after "What ends each run?" names a limit.
- **Supporting model calls:** asked only when the file names one or the builder adds one from More detail.
- **Sample transcript and trace link:** under More detail, never a question.

## Part 2: typed limits and stopping

- A limit stores its kind and number: times, review cycles, model turns, tool calls, minutes, spend, retries, nesting depth, agents at once. It reads "At most 3 times". "Review cycles" is offered only where a reviewer sends work back (AG-08's Review and improve).
- An old `at_most`, which read "at most 3 rounds", is kind "times".
- "When does it finish?" becomes two questions, each asked only when it applies:
  - "What ends each run?":
    - it returns its output;
    - a condition is met;
    - a person or caller stops it;
    - a limit is reached;
    - it pauses for input;
    - it keeps running;
  - "When does the schedule end?", for scheduled and background agents.
- Old `finishes` values read into these, as AG-00's plan file maps them.

## Part 3: copying

Copy splits into these, each shown only when the agent has it:
- Copy instructions;
- Copy setup (the source file, when there is one);
- Copy task input;
- Copy setup checklist (tools, accounts and keys by name only).

Anything generated from the recorded details says "Made from the recorded details. Not the builder's original."

## Part 4: cleanup

Remove:
- the Single agent / Multi-agent team choice;
- "The first is the lead.";
- the interpreted approval labels as choices (they stay as labels for old payloads);
- the 2 to 20 range;
- "Helpers" as a word on screen.

List anything that still reads the old fields.

## Part 5: the walk

- `e2e/agents/walk.spec.ts` records four things by clicking:
  1. an agent from a pasted Claude Code file;
  2. a scheduled agent;
  3. a subagent inside a step;
  4. a review-and-improve team.
- It posts the build and checks the build page.
- It takes the reference pictures again as a contact sheet under `design/audits/ag/`.

## Checks

`npm test`, lint, typecheck, and every walk under `e2e/agents/`. The report lists every question each path asks, with the count shown on the first screen.
