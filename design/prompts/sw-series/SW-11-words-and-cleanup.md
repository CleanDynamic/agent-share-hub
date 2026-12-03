# SW-11 · Words, cleanup, audits and end-to-end tests

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** Last. After SW-00 to SW-10 have merged. Pull main. Branch `sw-11-cleanup`. Open one pull request titled `SW-11 words and cleanup`.

## Part 0: plan

The README's audit file and plan, from each SW pull request's "Dead code seen" and "Questions".

## Part 1: words

- Check `design/prompts/cs-series/CONNECTIVITY.md` holds the README's vocabulary (SW-02 changed the Step row and added most words; SW-05 added Trigger). Add Describe it, and anything missing. "progression" stays a code word and never shows on screen.
- CS-15's copy test scans every `*_COPY` added by this series. Fix what it finds.
- Search the screen copy for words the series retired: "Send with the step above", "Make it its own step", "Step 3 of 7" in a progression, "What the app added" in maker mode, per-harness kind names outside `STEP_KIND_COPY`, "Attached to the step above" inside a group, "runs" in a check's tile line ("Passed 38 of 40 runs"). List each place changed.

## Part 2: dead code

Remove what the series left unused: the fields and their copy SW-01 moved to the session, the Optional toggle in the ten list windows, the old single-trigger controls in the agent window, any per-place step markup that SW-03 replaced. Keep every reader of a stored key: old builds must read exactly as before. List each removal with the test that shows nothing reads it.

## Part 3: audits

At 1440, 1180, 900 and 390 wide in dusk and exhibition, screenshots into `design/audits/sw/sw-11/` of: `?build=grouped` in the editor and on the build page; `?shot=everywhere`; each progression's first question and review; each list window. A table in `design/audits/sw/sw-11.md`: each picture, what to look at, and anything off. Check every window and tile the series touched for: one type scale, the control heights, spacing on the scale, no hex, no literal radius, the tone ladder in both themes.

## Part 4: end-to-end tests

Playwright, beside the existing suites:

1. Add a session from the grouped fixture export; Step 1 holds its four tiles; post the build; the build page shows the same groups.
2. Group three tiles with Sent together, undo, then Send separately.
3. Quote Step 2 in a comment; the quote shows the instruction and "3 sent with it"; its link opens Step 2.
4. Change the model on Step 2 of a session; Step 3 shows the change carried; Step 1 does not; the Builds model filter finds the build under the new model; Copy for AI names it on Step 2 and Step 3.
5. Complete the Session, Agent and Check progressions with the keyboard only; edit one answer from each review.
6. The map: group three tiles with Sent together; the map shows one tile with "2 sent with it"; tick Files and the tiles show inside it, numbered; Send separately and every tile is still on a reader's map; undo restores both.
7. The same flows at 390 wide.

## Part 5: check

`npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`, the end-to-end suite, `npm run audit:design` (report expected and unexpected failures separately). In the pull request description, list every migration the series wrote and whether Miles has applied it, and the state of the Describe it flag.
