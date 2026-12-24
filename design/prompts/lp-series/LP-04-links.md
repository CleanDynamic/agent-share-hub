# LP-04: the five links across the build

Branch `lp-04-links`. Pull request title: **LP-04 repeats, ran beside, each, waits and combines across the build**.

Reference README Decisions 3 to 6 and the stored shape.

## Part 0: plan

From LP-00 item 7: store in `builds.making.links`, or write the table migration (not applied) and keep working with it absent, reading `making.links` until it is live.

## Part 1: the links

- One reader and one writer for `making.links`, using AG-08's link shape; parts may be steps (node id), sessions (key), agents (node id and version), a person, code or custom.
- New kind `each` ("starts one for each") with `tasks` and `counts`. `repeats` gains `rule` (when, then, continue, stop) and `definition`, and keeps AG-08's `what` ("reviews"), read and written as plain text. The heading ("Reviews repeat") is worked out from it and never stored; with no `what` it stays "These steps repeat", and a name is never guessed from a file. `combines` and `parallel` gain `joined_in`.
- Every link has `source`, `source_session` and `intent` (set up or recorded).
- Sessions that ran at the same time read from `parallelWith` as a `parallel` link with source "From the session facts"; writing one updates `parallelWith` on every member.
- A link to a removed step or session keeps the link and says "Step removed" in its window; nothing else breaks.

## Part 2: sentences

AG-08's sentence editor writes and reads build links too, with steps and sessions as chips. "+ Add a sentence" offers the new starts: "These steps repeat…", "These sessions ran beside each other…", "This step started one for each…".

## Part 3: rebuilds and copies

A rebuild copies links with ids remapped; Add to a draft copies only links whose parts all came along. Credit as CONNECTIVITY.md section 4.

## Part 4: tests

Round trip every kind, `repeats` with and without `what`; `parallelWith` and a `parallel` link stay in step; a rebuild keeps its links; text in a link is shown as text.
