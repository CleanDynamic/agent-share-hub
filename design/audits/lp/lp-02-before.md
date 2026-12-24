# LP-02 plan

Reads and draws only: nothing here writes a link or a `defines`. Checked on `claude/nice-planck-6x4xwz` after LP-01.

## Assumptions

- `payload.defines` is a list of link ids, and the links are in `builds.making.links` (reference README, "The stored shape"). `asMaking` keeps only the keys it knows, so the links are read from the stored `making`, not from its result.
- Until LP-05 gives a group a place of its own, "its group" is the first step the link names, or its first session.
- "Its variables to replace, what it needs to run" are what the piece already holds: `payload.variables` and the `{name}`s in a prompt's words, code's `needs`, a workflow's "To use it". Nothing is guessed from a file's text.

## Plan

- Part 1: `src/lib/build/buildLinks.ts` reads the links and `defines` (`definesOfPayload`), and `Step.defines` carries it on a File, Code, Workflow and Prompt -> verified by: `buildLinks.test.ts`.
- Part 2: `useDefined` in `src/components/build/DefinedLinks.tsx`, drawn straight after the definition in `CodeReader`, `WorkflowReader`, the file and text windows, the prompt window and the step viewer -> verified by: `lp02.test.tsx` (order of the sections, for code, a file and a prompt).
- Part 3: `useDefinesMark`, first on a piece's foot in the List and on the build page -> verified by: `lp02.test.tsx` (both files, one version in a turn, a press goes to Turn 1).
- Part 4: the tests above, the walk's LP-02 step, pictures at 1440, 1180, 900 and 390 in both themes in `design/audits/lp/lp-02/`.

## Differences from the prompt

| Difference | What was done |
| --- | --- |
| A group has no window or address yet (LP-05). | The mark and "Used by" go to the group's first step: Step 15 for "Reviews repeat". One function, `linkPlace`, says where, so LP-05 changes it once. |
| `definesOf` is already the name of "Defines agent 'review'" (AG-04), a sentence of its own. | The new reader is `definesOfPayload`. The two lines stay apart: one is worked out from code, the other is stored. |
| The reference stores no name for a link; the sample data has `what: "reviews"`. | "Reviews repeat" from `what`. A loop without it is "These steps repeat". |
| "What it needs to run" is empty for both sample files. | The other files that define the same link are listed there: `settings.json` needs `review.md`, and `review.md` needs `settings.json` in the version the loop used. |
| `review.md` is stored as code with no language, so its window says "Code". | Left as stored. |
| Code that changed opens on "Changes". | A definition opens on the whole file; "Changes" is the other tab. |
| A press on a phone's tile opens its sheet, and a phone has no "Open code". | The mark on a phone is a 44 px target of its own. |
| The map's tiles. | No mark there. LP-11 draws the loop as lines. |

## Done

- **Part 1:** `buildLinks.ts` reads the build's links and a piece's `defines`, skips what it does not know, and puts a link into words. Nothing writes either.
- **Part 2:** for a piece that defines something, the window goes: the file or text, its variables, what it needs, "Used by" with the sentence and its source ("Set up · From the file"), then what was recorded. The same order in the prompt window, the step viewer and a workflow's. A piece with no `defines` is as it was.
- **Part 3:** "Defines Reviews repeat" on 7.1, 7.2 and 17.3 (the version made in Turn 3). The turns do not repeat it.
- **Part 4:** `buildLinks.test.ts` (7), `lp02.test.tsx` (8), the walk's LP-02 step at 1440 and 390. Pictures: `design/audits/lp/lp-02/`, 24, both themes, four widths.
- `shots.cjs` keeps one browser context a worker, so the 24 pictures take under a minute.

## For Miles

- **Answered and done.** `what` is in the reference's stored shape, for `repeats` only. The heading is worked out from it and never stored; with no `what` it is "These steps repeat", and no name is taken from a file. LP-04's and LP-06's prompts say so, and the reader ignores `what` on any other kind of link.
