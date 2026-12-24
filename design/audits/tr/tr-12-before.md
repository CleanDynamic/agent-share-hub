# TR-12 plan

Follows TR-11 on the same branch, and closes the series.

## Assumptions

- The words are those of `design/reference/tile-rule/README.md`. "Came back from" is not in its table but is what a text's and a workflow's window already say (TR-06, TR-07), so code says it too, and the table gains it.
- A Result and a piece a session built are not inside a step, so "Made by Step 2" stays on them.
- Words a person or a tool wrote (a command's output, a file's summary) are never changed.

## What it was

| Place | What it said |
| --- | --- |
| Code inside a step: its window, Details, the step viewer, the add screen | "Made by", "Made by Step 4" |
| The choice of where code or a file goes | "Made by Step 5" |
| The heading over one output | "Output" |
| A piece with no known kind | "Output" as the line over it |
| "Paste what step n gave you" | Already gone (LC-08, TR-04) |
| "passed", "verified", "completed" totals | Already gone (TR-08); the walk now looks for them |

## Plan

1. CONNECTIVITY.md, then the words in `src/`.
2. What the series left unused.
3. The walk's TR-12 steps; the contact sheets.
4. The reference README against the code.

## Report

### Done

- Part 1: CONNECTIVITY.md says what a step is under the rule and has a table for the pieces inside one. Code inside a step says "Came back from Step 4". One output is headed "1 output", as two are headed "2 outputs", and only where something sent with the step stands above it. A piece whose kind is not known says "File".
- Part 2, removed:

| Prompt that left it unused | What went |
| --- | --- |
| TR-02 | The "Output" line on a piece, its rule in `saidAbove.ts` (`outputItem`) and the word in `STEP_GROUP_COPY` |
| TR-04 | `topTabsOf` and `bottomTabsOf` in `stepEdges.ts`: the inputs row replaced the tabs on the List |

  The second card for a made file and the numbering of made code as a step went in TR-02 and TR-03. Code saved before the series still reads as it did.
- Part 3: the walk has no empty step left. It reads both builds in full for the words above and for a piece drawn twice, and follows a comment on 5.4 to 6.4 in the composer. That step found a fault in TR-10: Details never showed a piece's comments. It is fixed. Contact sheets of all 14 pictures are in `tr-12/`.
- Part 4: the reference README now has the keys TR-06 to TR-10 added (`states_by`, `by`, `as_imported`, `unplaced`, `order_by`), which node types are live, the phone's missing link, and the newsletter's real step count.

### After #726

#726 was merged while the full suite was still running. What the suite then found is in the follow-up:

- A prompt sent inside a step had a menu button named "2.1 options"; it now says its kind and step.
- The numbers a build had when it was opened were copied into state by an effect, which `sessionNumbers.test.ts` forbids. They are held in a ref.
- Tests and browser specs that looked for Agent, Tool, File, Code, Dataset or Repository on the first screen of Add now open More types.

Left failing, the same way on main before TR-10: the unit tests in `gallery`, `sitemap`, `storageList`, `ux10Migration`, `openbuilds.budget`, `readRpcs`, `typeSize`, `copyRules`, `windowShell`, `TileOptions`, `buildFormat`, `wordsOut`, `customEntry`, `compositor`, `listMotion`, `wholeTile`, `SandboxPage.sessions` (one that also passes when run alone), `graph`, `graph.ca15`, `notificationPrefs`, `tileSections`, `tileSections.match` and `ca20.p5`, two in `lookRules` that pass but take longer than the 5 second limit; and the browser specs `agents/paths`, `agents/walk` ("four agents") and `routes/real-cases`.

### Differences

- The newsletter build reads 9 steps, not the reference's 7: its RSS feed Tool and House style System prompt are stored as steps (TR-00 found this). Left as it is.

### For Miles

- Still to apply: `20270113120000_tr06_text_type.sql` and `20270114120000_tr09_keep_unplaced.sql`. TR-02's and TR-05's were applied on 23 December.
- Unused code this series did not cause, and did not touch: `placementOf`, `setupRowWords`, `testsLabelIn` (`placement.ts`) and `FOUND_LINE` (`tileRecipes.tsx`).
