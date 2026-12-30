# RE-06 before: a draft written part by part

Read on the session's branch after RE-05, 28 December 2026.

## Assumptions

| Assumed | Checked | Found |
| --- | --- | --- |
| `update_composed_draft`'s latest version is TR-09's | every migration that names it | Yes, `20270114120000_tr09_keep_unplaced.sql`. RE-02 is the last migration, `20270116120000` |
| A step can be named by the key it was composed with | `create_composed_draft` | Yes, `source_ref.composed.key`. **A session can't**: its key becomes `typed-<uuid>` and the document's is kept only when the build has a proposed link. `draftOf` has to keep it for every session |
| Every value in the document is stored | `draftOf` | No. A code prompt is stored as a prompt, `result.files` isn't stored, and neither is a setup item's state. Reading a draft back needs the first two, so all three go in the draft's private record |
| Where a value came from is stored for every value | `draftOf` | For titles, texts and fields. Not for a session's facts, a workflow's rows, a plan's items or an event |
| A position can be written over | `idx_build_nodes_placed_position` | No. One position, one node. Rows have to move out of the way first, in two steps. `build_sessions` is the same |
| "Changed by the builder" can be told outside the database | `sha` is `md5(payload::text)` | No. The database writes that text its own way, so the database has to answer it |
| The composer writes over what a tool adds while it is open | `patchMaking` | No. It reads `making` again before it writes |

## What adding a step has to keep right

- **Positions.** Setup, steps and what a step brought back share one count for the whole build. A step's own attachments have a count each. The Result is last.
- **`making.session_order`, `making.sessions_meta`, `making.workstreams`** and a `build_sessions` row, for a session.
- **On the step:** `session`, `made_by`, `uses`, `tried_with`, `order`, `step`, `unplaced`, `setup`, by the ids of this draft.
- **`source_ref.composed`:** its key, where each value came from, and `sha`, or the next change would think the builder had made it.
- **`build_events`**, in order, for what happened at a step.
- **On the record:** `counts` (prompts written and quoted included), `"values"` (`by_key`: `details`, `worked_from`, where values came from), `gaps` by step, `rebuilt`, `ai_written`, `skipped`, `classification`, `tools`, `secrets`, `revision`. On the build: `made_with`, `live_url`.

## Measured

The example `from-output.json`, repeated with new keys. Written by `create_composed_draft` on a local PostgreSQL 16, then opened in a production build of the site against the tests' stand-in backend, so no network time. Middle of three opens, in milliseconds. "Busy" is time the page can't answer a click.

| Times | Characters | Steps | Steps and pieces | Files | Its record | Composer: settled | Composer: busy | Build page: settled | Build page: busy |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 26,822 | 11 | 20 | 4 | 3,996 | 1,687 | 616 | 3,539 | 2,688 |
| 3 | 78,282 | 33 | 60 | 12 | 11,712 | 2,228 | 963 | 4,038 | 3,042 |
| 10 | 258,392 | 110 | 200 | 40 | 38,718 | 2,377 | 1,062 | 3,679 | 2,939 |
| 20 | 516,162 | 220 | 400 | 80 | 77,468 | 2,969 | 2,204 | 3,998 | 3,222 |
| 30 | 773,932 | 330 | 600 | 120 | 116,218 | 4,014 | 3,485 | 4,353 | 3,411 |

So ten times the example already fits one send, except its files. The build page hardly changes with size. The composer is slow at thirty times: it can't answer for about three and a half seconds. Fifty times (150 sessions) is refused by today's limit of 100 sessions.

Checking a draft of thirty times takes about 65 ms, and turning it into rows about 5, on this machine.

## Limits proposed

| | Today | Proposed | Why |
| --- | --- | --- | --- |
| Characters in one send | 400,000 | 400,000 | Asked for |
| Characters in a draft | 400,000 | 800,000 | The largest measured. Above it the composer is too slow |
| Steps and pieces a draft can grow to | 2,000, in one send | 600 | The largest measured. One send keeps its 2,000 |
| Sessions | 100 | 100 | |
| Files in a draft | 20 | 100 | Forty at ten times |
| Files in a draft, together | 400 MiB, by count | 400 MiB | What twenty of 20 MiB come to. Nothing grows but the count |

## Plan

- Part 1 and 4: one migration, `20270117120000_re06_drafts_in_stages.sql` -> verified by: `supabase/tests/re06-drafts-in-stages.sql` on a local replay; `mc06-composed-drafts.sql` still passes
  - `draft_limits()`; `composed_draft_state(_draft_id, _for)`; `set_draft_writing`; the same `update_composed_draft`, with the new changes; `declare_draft_file` reading the limits; a posted build can't come from a draft still being written
- Part 1: `_shared/format/document.ts` (a stored draft as a document) and `change.ts` (the changes, made to a document, then as rows) -> verified by: `document.test.ts`, `change.test.ts`
- Part 1: `openbuilds_create_draft` takes `writing`, `openbuilds_update_draft` the new changes and `writing: false` -> verified by: `stages.test.ts`
- Part 1: the composer says a draft is being written, with one press to take it over -> verified by: `ComposedPanel.test.tsx`, `composedDraft.test.ts`, a picture
- Part 2: with the migration
- Part 3: `openbuilds_get_draft` and `improve_draft` -> verified by: `stages.test.ts`
- Part 5: with each part. "Five stages equal one" is run through the real function and the real SQL
