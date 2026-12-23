# TR-06 plan

Checked on main at `a5c1ff46`, with TR-05 merged and its migration applied.

## Assumptions

- TR-06 to TR-09 are made in one go on the environment's branch `claude/magical-mccarthy-a869ar`, with one report each, not on `tr-06-text-and-plan`.
- A text's stored keys stay as the readers write them: `variant`, `heading`, `text`, `plan.kind`, `plan.items[].text`, `plan.items[].recorded_state`, `plan.states_from`, `plan.states_at`, `plan.revision_of`, `completeness`. One key is added, `plan.states_by: "builder"`, for states the builder typed.
- An imported plan's `text` can hold its list as well as its approach. The list is drawn once, from `items`; the lines of the text that are the items are left out of the approach.
- The Add menu's entry for Text is TR-10's. The screen it opens is built here, and is reached from Edit on a text that is there.

## What a text was

| Place | What it did |
| --- | --- |
| `node_types` | No `text` row, so a build with one cannot be stored |
| `format/draft.ts`, `nodes.ts` | Stored a text as it was given: a key pasted in it went in |
| `BuildList.tsx` | A tile with two lines of its text; a plan's items and its revision were not shown |
| `PartWindow.tsx` | One box of text; no items, states, revisions or facts |
| The composer | Opened a text read only |

## Plan

- Part 1: `20270113120000_tr06_text_type.sql`, `_shared/format/text.ts` (`textForStorage`) for the draft writer and every row the app writes, `textFacts.ts` -> `textFacts.test.ts`.
- Part 2: the tile's line, sample and footer (`outputKind.ts`, `stepGroups.ts`, `tileLines.ts`, `BuildList.tsx`) -> `tr06.test.tsx`.
- Part 3: `TextWindow.tsx`, with the parts it shares with the command's window in `windowParts.tsx` -> `tr06.test.tsx`, the walk.
- Part 4: Edit on a text in the composer -> `AddTextDialog.test.tsx`.
- Part 5: `AddTextDialog.tsx`, `addText` and `setText` in `graph.ts` -> `AddTextDialog.test.tsx`.
- Part 6: the tests above, the walk's TR-06 step, pictures in `tr-06/`.

## Report

### Done

- Part 1: the `text` type is a migration, written and not applied. Before a text is stored, keys found in its heading, its words and its items are taken out and counted, in the draft writer and wherever the app writes a row.
- Part 2: a plan's tile says "Plan · Proposed approach", the first two lines of the approach, three numbered items and "5 more items", and "8 items · 1 state recorded". A revision says "Plan · Revision of 5.1" and what changed. A plain text says its first two lines.
- Part 3: the window has Inputs, Plan (the approach, then the items in order), States recorded in the source with where they came from, Revisions, Facts and More details. Copy as recorded keeps each state as words; Copy as a fresh checklist gives the items with nothing filled in.
- Part 4: Edit in the composer opens the text or plan. States an import recorded are read only there; states the builder types say "You said" to them and "The builder said" to a reader.
- Part 5: a text can be added inside a step by hand: words only, or a plan whose list is split out of the paste. "I pasted only part of it" is on this screen.
- Part 6: `textFacts.test.ts`, `AddTextDialog.test.tsx`, `tr06.test.tsx`, the walk's TR-06 step, and pictures in `tr-06/` at 1440, 1180, 900 and 390 in both themes.

### Differences

- Built on `claude/magical-mccarthy-a869ar` with TR-07 to TR-09, one pull request for the four.
- The picture's "Came back from Step 4 · plan mode" is "Step 4" here: no record holds the mode.
- One stored key is added, `plan.states_by: "builder"`, so typed states are never said to be the source's.
- A tile keeps its one Open link, as in TR-03.

### For Miles

- Apply `20270113120000_tr06_text_type.sql` before a build with a text can be saved.
- Nothing opens the Add screen yet. TR-10 adds it to the menus; until then it is reached through Edit on a text that is there.
- An imported revision may not show its link. `20261227120000_mc06_composed_drafts.sql` turns a draft's keys into ids for the fields it knows, and `plan.revision_of` is not one of them.
- Four tests in `src/lib/build` already failed on main before this work: `customEntry.test.ts`, `graph.ca15.test.ts`, `graph.test.ts` (CA-12 P7) and `tileSections.test.ts` (agent rows).
