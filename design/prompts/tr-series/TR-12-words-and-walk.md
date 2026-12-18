# TR-12: words, cleanup and the full walk

Branch `tr-12-words-and-walk`. Pull request title: **TR-12 tile rule words, cleanup and the walk**.

## Part 1: words

Add the reference README's words to `design/prompts/cs-series/CONNECTIVITY.md` (the Step row says what a step is under the rule; new rows for Command, Text, Plan, Workflow, piece number and the rest). Search `src/` for "Made by Step" inside a step, "Paste what step", "Output" as an eyebrow on its own, and any "passed", "verified" or "completed" total near the new kinds; replace with the reference words.

## Part 2: cleanup

Remove code the series made dead (the second card for a made file, numbering made code as a step), listed per prompt. Old builds still read.

## Part 3: the walk

`e2e/tile-rule/walk.spec.ts` walks both fixtures: Session 3 with its plan, code and commands; the Check's How it was tried; each window; the newsletter workflow and its panel row; adding a step in the composer and following a comment; the phone. Frames beside every picture as contact sheets.

## Part 4: the contract

Re-read the reference README against the code and correct anything that drifted, in the same pull request.
