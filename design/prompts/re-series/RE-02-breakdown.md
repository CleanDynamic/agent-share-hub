# RE-02: the breakdown

Branch `re-02-breakdown`. Pull request title: **RE-02 the breakdown: what a project holds and where each detail went**.

## Part 0: plan

Read how MC-05 and MC-08 store a private thing a connected tool writes: constrained functions, `connector_blocked()`, limits in the database, the read log, retention. Follow it. Write out the states below as a table of what moves each to the next.

## Part 1: the rules, as pure code

`supabase/functions/_shared/breakdown/`: no I/O, importable by the edge function and by `src/`.

**Unit:** `key`, `area`, `kind` (file, screen, node, agent, section, session, commit, other), `name`, `sha256` when there is one, and `state`: `unread`, `read`, or `set_aside` with a reason (dependency, generated, binary, duplicate, unused, not the builder's).

**Detail:**

| Field | Is |
| --- | --- |
| `key` | Stable, chosen by the AI |
| `subject` | One of nine: `does`, `looks`, `data`, `rules`, `ai`, `connects`, `runs`, `content`, `went_wrong` |
| `text` | One thing, in a sentence, at most 600 characters |
| `exact` | Optional: up to 10 values that have to be the same in a copy (`#1F2A44`, `0.2`, `DD/MM/YYYY`), at most 500 characters each. Anything longer belongs in a tile |
| `known` | `seen`, `seen_running`, `told`, `worked_out` |
| `from` | The units it was found in |
| `against` | Units that say otherwise |
| `home` | How (`said`, `carried`, `checked`, `set_up`, `variable`, `kept_back`, `not_needed`), the step or piece, and a reason for the last two |

**Question:** `key`, `text`, the AI's `guess`, the details that wait on it, and the `answer`, with who gave it.

**What is open,** worked out and never stored as a claim:

- a unit neither read nor set aside, or whose `sha256` has changed since it was read;
- a unit read that led to no detail, unless `nothing_here` was said of it;
- a detail with no home; `worked_out` alone and never asked about; or with something in `against` and no decision;
- a detail whose home names a step or piece the build doesn't hold;
- **a detail whose exact value isn't in its home.** Look for it in the step's text and its pieces' values, after normalising spaces, letter case for hex colours, and quotes. This is the check an AI can't talk its way past;
- a question with no answer;
- a subject with no detail in an area where it was expected, unless said to have none.

`openItems(breakdown, document)` returns them by kind, with keys, in the order they would be worked on.

## Part 2: the migration

Written for Miles. `breakdowns` (owner, the client that started it, title, kind of output, state, its draft, when last worked on), `breakdown_units`, `breakdown_details`, `breakdown_questions`, `breakdown_passes` (subject, area, who has it and until when, done). Additive.

- Row level security: the builder reads their own. Nothing is readable by anyone else, by any function. Policies use `(select auth.uid())`.
- Writes only through functions that check the owner, the switch and `connector_blocked()`, and refuse a posted build.
- Limits held in the database, chosen for a large real project and written in the README's constants table: about 5,000 units, 5,000 details, 200 questions, 5 breakdowns in progress.
- Deleted by the builder at any time, with their account, and 90 days after it was last worked on. Say the date on the page. Include it in `export-my-data` and in account deletion: check how each lists its tables.
- Every text is redacted by the server before it is stored, names included.

## Part 3: before it is applied

`breakdownLive()`, the way `src/lib/classify/storage.ts` checks for a missing column. Until then every later prompt works without a saved breakdown: the AI keeps the same record in its own conversation or folder, and the tools say so once.

## Part 4: tests

Each way of being open, alone. The exact check: found, missing, in the wrong step, a hex colour in the other case, a value inside a longer number (`0.2` is not in `0.25`). Another person, a revoked tool, a turned-off switch. Two writers recording at once. A secret in a unit's name and in a detail.
