# BP-03 before

Checked against `main` at `c2bc822`, after BP-02.

## Assumptions

| Premise | Found |
| --- | --- |
| The reader's fold is `foldedKeys` in `StepsList`, starting from what the builder left folded | True (`BuildSteps.tsx:597`, `session.collapsed`). |
| An address opens the session it names, and the session of a step it names | True. `#session-` clears the key in the `headKey` effect; `#node-` of a step (and any window's open step, a post link, Back and Next) sets `open` or `ringed`, and the `targetId` effect opens the session holding it. |
| The session jump opens a folded session | **False.** `SessionJump`'s `onJump` only scrolls to the head (`jumpTo(headOf(key))`). Part 1 makes it open the session first. |
| BP-06's picking | Not merged yet. Its landing on a step will go through `open`/`ringed` or must clear the fold itself; noted for BP-06. |
| The reader form of `SessionHead` is the branch with `onOpenWindow` | True: `BuildList` passes `onOpenWindow` only when `props.reader && props.onOpenSession`. The composer and `arrival.tsx` never pass it. |
| `ModelMark` sizes are a fixed list | True (`ModelMarkSize = 14 \| 16 \| 18 \| 20 \| 24 \| 28`). Decision 3: add 40 and 44. |
| `SourceSession.detail` is "model · date" | True (`sourcesModel.ts:292`, `:323`), with `date` the date alone. The third line draws the model and the date apart so `session-date` stays. |
| The head draws, besides name, title, count and date: the conversation, keys removed, Still open, imported, Retry, Setup n (only without `setupEntries`), `MemberLabel`, colour, `readerExtra` | True. In the reader row: the conversation, keys removed, Still open and imported go on the third line; Setup n (when drawn), `readerExtra` and `MemberLabel` stand after the lines; Retry and colour are maker-only. |
| A part head on a phone is a `t.surface` row inside the part's frame | True (`WorkstreamHead.tsx`, Prompt 23), the label in mono. The reader has `readerMenu`, the composer `ops`. |
| Expand all needs BP-04's step in full | BP-04 has not merged: Expand all opens every part and session only. |

## Plan

- Part 1: every session starts folded on the build page; the session jump opens the session it jumps to -> verified by: `readerSessions.test.tsx` (folded on load, one session too; `#node-` and `#session-` open it; the jump opens it).
- Part 2: the reader row in `SessionHead`: module ground, radius 12, 80/76 tall, the harness mark at 44/40, three lines, Setup, builder, piece menu (not on a folded phone row), chevron; a click on the row's space toggles -> verified by: `readerSessions.test.tsx`, the composer's `SessionHead` tests untouched.
- Part 3: a part head on a phone in the reader is a plain label; the part's body padded 8 -> verified by: `readerParts.test.tsx`.
- Part 4: Expand all / Collapse all beside List and Map, `aria-pressed`, gone on the Map -> verified by: `readerSessions.test.tsx`.
- Part 5: `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`; `e2e/build-page/bp-03.spec.ts` films states 1, 2 and 4 at 1440, 1180, 900, 390 in both themes into `design/audits/bp/bp-03/`.
