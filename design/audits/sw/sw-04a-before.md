# SW-04a plan

## Stopped at Part 0

SW-04 has not merged. Its four commits and a fix (`36c3b84` to `e04a566`) are on `claude/stoic-thompson-1blxvx` and no pull request was opened for them, so main (`f0d928d`, 9 December 2026) has none of `importGroups.ts`, `importItems.ts` or `ProposedItem`. SW-04a runs only after SW-04 has merged, so Parts 1 to 4 wait.

## Every place an import can land

| Where | Code | Seen before it lands | How it lands |
| --- | --- | --- | --- |
| A pasted transcript, a dropped chat export or a repository, on `/compose/start` | `ComposeNew.tsx` (`takeTranscript`, `requestRepoProposal`) then `IntakeProposal.tsx` | **Yes**: the `review` stage | `materialiseProposal`: events, and proposed nodes in the tray (position null). No File node for a sent file |
| A waiting import (the connector, or one parked earlier), opened on `/compose/start` | `ComposeNew.tsx` stages `destination` then `review` (`IntakeProposal.tsx`) | **Yes**: the same review | `claimImport` (`imports.ts`) then `materialiseProposal`, into a new draft or a chosen one |
| A Build File dropped on `/compose/start` | `BuildFileIntake.tsx` (its own review frame, `testId="import-review"`, built on `IntakeProposal`) | **Yes** | The build file writer; a build file has no messages, so there is no group to place |
| A session added to a build in the composer | `SandboxPage.tsx` then `addSessionToBuild`; `arrival.tsx` with `ImportingPieces.tsx` while it lands | **No**: written at once, sockets and a count while the batches land | One prompt tile per prompt; SW-04 writes each with its group |
| One prompt picked from a session in the composer | `useComposePrompts.ts` `add` | **No** | The prompt, then its files one request each (SW-04) |
| An offered session accepted (SV-21) | `addOfferedSession` | **No** | As a session added |
| The connector itself | `supabase/functions/mcp/` `finish_import` | No build is written: it parks a proposal for one of the rows above | — |
| Legacy `/upload`, `/upload/blueprint`, `/upload/blog` | `LegacyUploadRoute` around the old forms | The old forms; no chat import | Unchanged by this series |

## Which is true

SW-04's report said the composer has no review. That holds for the composer (a session added to a build, a prompt picked). It is wrong as a statement about imports: `IntakeProposal.tsx` **is** a review, on `/compose/start`, and every waiting import, the connector's included, is reviewed there before `materialiseProposal` writes it. SW-04 did not change that path: a proposal reviewed and kept there lands its events and tray nodes, and writes no File node for a file a message sent, so SW-04's groups reach the composer's add but not `/compose/start`. Part 1 of SW-04a has to cover both.

## Plan, once SW-04 has merged

- Part 1: `IntakeProposal.tsx` draws the prompts as groups through the List's tile with SW-02's numbers, and a "Not sent with a step" section for loose items with "Send with Step n" and "Leave as its own step"; `materialiseProposal` writes the groups as `importGroups.ts` does. In the composer, a session's loose files sit at its end under "Not sent with a step", each action one edit with Undo through `nest`; `ImportingPieces.tsx` shows the groups as they land -> verified by: `IntakeProposal` and List tests, Undo test.
- Part 2: a SHA-256 of an item's text (or bytes) taken in the reader before the text is cut, carried on the item (not Claude's id; `claude.test.ts`'s "a file uuid leaked" stays); a second match in the same build writes a link use on the later prompt to the first File; links drawn as the file's tile with "From Step n"; counted once in the card, `runtimeNeeds.ts`, the export and Sources -> verified by: reader, `importGroups`, count and drawing tests; an old build's snapshot unchanged.
- Part 3: phone at 390 both themes; dev page `?build=grouped` before and after, one unplaced, one sent twice; pictures at 1440 and 390 -> verified by: the width check and the pictures.
- Part 4: `npm test`, `tsc`, lint on the changed files; failures on main listed as such.
