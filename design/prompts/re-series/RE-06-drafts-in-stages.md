# RE-06: drafts written in stages

Branch `re-06-drafts-in-stages`. Pull request title: **RE-06 a draft written part by part, and big enough for a whole project**.

A whole project doesn't fit in one send, and an AI writes better one part at a time.

## Part 0: plan

Read `update_composed_draft` in its latest version, `patchesOf` and `openbuilds_update_draft`. List every field that adding a step has to keep right: positions, `session_order`, `sessions_meta`, `rebuilt`, `ai_written`, `gaps`, `counts`, `"values"`, `source_ref.composed`. Measure the example from RE-01, and that example three and ten times over: size, steps, files, and how long the composer and the build page take to open each.

## Part 1: new changes

`openbuilds_update_draft` takes, beside today's: `add_part`, `add_session`, `add_step` (with its pieces, and `after`), `add_piece`, `add_link`, `set_result`, `move_step`, `set_gaps`, `set_classification`.

The same rules hold: all or none, a stale revision changes nothing, what the builder changed is theirs, never a posted build. The server checks the draft as it would be after the changes, by the rules for its `approach`. `details` and `worked_from` join the draft's `"values"`, and the prompt counts are worked out again.

A draft being written says so to the builder, and can't be posted until the AI says it is done or the builder takes over. Taking over is one press.

## Part 2: room for a whole project

From Part 0's measures, propose new limits and hold them in the database, not only in the function: characters in a draft (one send stays at 400,000), steps and pieces, and files, where 20 is too few for a project with many screens. If a page is slow at the new size, say so and propose the lower number. Don't rewrite a page here.

## Part 3: reading a draft back

`openbuilds_get_draft`: one of the builder's own drafts as a document, by page, with its revision and gaps. Read your Sources, logged. Marks what the builder has changed. Lists what the format can't say. Wrapped as data. `improve_draft` uses it, so one tool can improve what another composed. A draft made by hand can be read, not changed.

## Part 4: the migration

One file for Miles, additive, same signature for `update_composed_draft`, same grants and codes. Until it is applied, the function says that adding isn't available yet and nothing changes; the AI then sends one document up to today's limits, and what doesn't fit is said, never dropped.

## Part 5: tests

Each change alone and together; one bad change in a batch changes nothing; order after adding first, middle and last; the builder's edit untouched; created in five stages equals created in one; create, get, check gives no errors. Another builder, a posted build and a revoked tool are refused.
