# LP-06: making them by hand

Branch `lp-06-making`. Pull request title: **LP-06 Ran beside, Repeats and Agents this step started in the composer**.

Reference README Decision 10. Pictures `11` to `21`.

## Part 1: entry points

- Session options menu (`Session n options`), first row: "Ran beside other sessions…".
- Step options menu, with steps selected: "Repeats… · n selected". With one step: "Agents this step started…".
- Add step: the Inside Step group already has Text (TR-10); the join is Manual step with inputs (LP-03).
None of these are in the reader's seven-item menu.

## Part 2: Ran beside other sessions (2 questions)

1. Which sessions ran at the same time as this one? (checklist of the build's sessions, branch and date under each)
2. Where did their work come together? (a step; Add a step for it, which makes a Manual step with the sessions' branches as inputs; It didn't; Not recorded)
Writes a `parallel` link with `intent: "recorded"`, source "You said", and `parallelWith` on each member.

## Part 3: Repeats (3 questions)

1. What made it repeat? (A file in the project: pick or add it; The harness's own loop; I asked each time, which stops here and changes nothing; Describe it instead)
2. When did it go round again, and when did it stop? (When, Then, Continue, Stop, filled from a picked file where it can be read, as text, never run). With them, an optional "What repeats?" field ("reviews") sets `what`. It is never asked on its own, never needed to go on and never filled from a file, so the flow stays at three questions
3. Which files define it? (pieces in the build, ticked; sets `defines`)
Writes a `repeats` link with the selected steps as turns.

## Part 4: Agents this step started (3 questions)

1. How many agents did it start? (a number, or Not recorded, or Chosen during the work; How many ran at once, the same)
2. What setups did they start from? (AG-01 setups in the build, or + Add a setup; their tasks: Chosen during the work, or paste the list)
3. Where were their replies combined? (a piece or step; Not recorded)
Writes an `each` link on the step.

## Part 5: editing and removing

Each group's window has Edit (back into its questions) and Remove group (the link only; no piece is touched).

## Part 6: tests

Make each group by hand on `cli-plain` and match the fixture's drawing; "I asked each time" makes nothing; removing a group leaves every piece as it was.
