# TR-09 plan

Follows TR-08 on the same branch.

## Assumptions

- `payload.completeness` is already stored and read by one function (TR-05, `src/lib/build/completeness.ts`). It is not changed.
- `source_ref` says where a piece came from and is what a rebuild matches it by, so an edit never touches it. What an imported value said is kept beside it, in `payload.as_imported`, under the value's own key.
- `payload.unplaced: true` marks code or a file an import could not place inside a step. A command or a text needs no mark: it is only ever something a step brought back. A File tile with `step: true` is the older "Not sent with a step" (SW-04a) and stays as it is.

## What it was

| Place | What it did |
| --- | --- |
| The command and text windows | Folded, cut and secrets in three rows; "Imported" said by two kinds, each in its own way |
| Code and file windows | Nothing about what is missing, nothing about where it came from |
| An edit to an imported piece | Replaced the words; nothing said it had been changed |
| Code with no `made_by` | Read as a step of its own, a "Code prompt" nobody sent |
| Command or text with no `made_by` | Drawn nowhere |
| "I pasted only part of it" | On Text only |

## Plan

1. `valueSource.ts`: where a piece came from, and what it said before the builder changed it. One source row and one record for every window.
2. `isMakerUnknown` and `placeInStep` in `graph.ts`; the List's heading at the end of a session; a list in the review panel; sessions removed or merged take these pieces with them.
3. The two ticks in the code, text and file windows.
4. Tests, the walk's step, pictures.

## Report

### Done

- Part 1: the three rows show on a command that printed something, and on a text or code when its record says something is missing. A workflow file shows them when it was cut; its removed secrets stay in Credentials, with the node each came from. Secrets are counted ("Secrets removed · 2") and named by kind, never shown. Show all opens what was kept, and Cut by the source still says what was not.
- Part 2: every imported piece ends with its source ("From the session log, 4 Nov"). The first change a builder makes keeps what it said, less any secret, in More details, and the source row adds "Edited by the builder". Putting the words back takes the line off.
- Part 3: a piece with no recorded step stands at the end of its session under "Producing step not recorded", with no number. The builder moves it into a step: its id and source stay, it goes last, and Undo puts it back. The review panel lists them. Nothing is invented for it.
- Part 4: "I pasted only part of it", with an optional count, on code as on Text.
- Part 5: `valueSource.test.ts`, `tr09.test.tsx`, `tr09.unplaced.test.tsx`, `tr09.dialogs.test.tsx`, one in `draft.test.ts`, and the walk's TR-09 step. Pictures in `tr-09/` at 1440, 1180, 900 and 390 in both themes.

### Differences

- Text, code and files show the three rows only when the record says something is missing. With no record, the page does not claim the piece is whole.
- The builder can choose not to keep the imported words ("Keep the imported words in More details", on by default). The page then says it was edited and not what it said: an edit may be there to take something private out.
- A command's output cannot be typed or pasted anywhere yet, so its tick comes with TR-10, which adds that.
- These pieces are not counted in a session's outputs, which count what its steps brought back.
- The dev page has `&build=missing`, the CLI build as an import can leave it. The CLI fixture itself is unchanged.

### For Miles

- Migration: `20270114120000_tr09_keep_unplaced.sql`. Everything works without it but one case: a tool that replaces one of these pieces in a draft it composed takes the mark off, and code then reads as a step. Tried on a throwaway local Postgres only.
- The mark is written by the edge functions (`_shared/format/draft.ts`), so it needs them deployed.
- Code imported before this has no mark and still reads as a Code prompt; there is no record to tell the two apart.
- `draft.test.ts` has one failing test, which was failing before this: `supabase/tests/mc06-iht-rows.json` is out of date with CN-07 (`file` where it is now `output`).
