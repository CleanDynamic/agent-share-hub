# LP-04 plan

Checked on `claude/beautiful-cray-5cjm5x` after LP-03. The build's links are stored in `builds.making.links`, as LP-00 item 7 decided. No table, no migration.

## Assumptions

- "Text" in a link is every typed word: what repeats, until when, the four lines, a task, a sentence of the builder's own. It is stored as text with keys taken out, and is never run or followed.
- A link that says what was *set up* is a design. It changes no session's facts. Only a recorded one writes `parallelWith`.
- `parallelWith` holds pairs. Sessions read as one group only when every one of them ran beside every other; a chain of pairs reads as two groups that share a session.
- A rebuild copies the builder's links with the build. The sessions' own facts stay with the original, as before, so a group read from facts is written on the copy as a link.
- "Add to a draft" copies a step alone, or a session's prompts. A link comes along when every part of it is among what was copied.

## Plan

- Part 1: `buildLinks.ts` reads the whole stored shape and the groups the sessions' facts say; `buildLinkWrites.ts` is the one writer, through the build's write queue; Undo keeps `links`, and two tabs' links merge by id -> verified by: `buildLinks.test.ts`, `buildLinkWrites.test.ts`.
- Part 2: `linkSentences.ts` puts a link into AG-08's words and chips; `BuildSentences.tsx` edits them with AG-08's own editor -> verified by: `linkSentences.test.ts`, `BuildSentences.test.tsx`, the walk.
- Part 3: `forkBuild` writes the links with new ids; Add to a draft copies the ones whose parts all came -> verified by: `fork.test.ts`, `addPieceToDraft.test.ts`.
- Part 4: the tests above. Pictures of the editor are in LP-05's group window: `design/audits/lp/lp-05/`.
