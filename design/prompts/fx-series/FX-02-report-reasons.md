# FX-02: replace "Doesn't work" in the report dialog

Branch `fx-02-report-reasons`. Pull request title: **FX-02 report reasons without proof**. Migration: written, not applied.

The report dialog offers five reasons: Spam, Doesn't work, Harmful, Not theirs and Something else (`REPORT_REASONS` in `src/lib/moderation/reports.ts`, stored values `spam`, `broken`, `harmful`, `stolen`, `other`). "Doesn't work" asks a reader to judge whether a build works and sends that judgement to an admin as grounds for hiding it. The site makes no claim that a build works, and a build that did not work for one reader is a comment, not a report. Meanwhile a reader who sees a leaked key or someone's private details has no reason to pick. README Decision 2 replaces it with "Shows a key or personal details", stored as `private`.

## Part 0: plan

Write `design/audits/fx/fx-02-before.md`. Check and record:

- `ReportReason`, `REPORT_REASONS` and every reader of them: `ReportDialog.tsx`, `ReportsQueue.tsx` and its `reasonLabel`, the admin detail line "reported as …", and the tests that list the five;
- the check constraint on `content_reports.reason` (created in `20261001190000_rc_reports.sql`), and any later migration or SQL function (such as a `file_report` or `resolve_report`) that names the reasons;
- how many places show a reason's label in lower case ("reported as doesn't work");
- the newest migration timestamp;
- how an earlier series let code work before and after a migration (`src/lib/openbuilds/pieceState.ts`, `ready`), and whether that fits here.

## Part 1: the migration

Write `supabase/migrations/<timestamp>_fx02_report_reason_private.sql`, with a timestamp after the newest one. It drops `content_reports`' reason check constraint and adds it again allowing `spam`, `broken`, `harmful`, `stolen`, `private` and `other`. `broken` stays allowed, so old reports remain valid. Use the constraint's real name from Part 0, and write it so it can run twice without error. Any SQL function that checks the reasons gets the same list, in the same migration.

## Part 2: the reasons

In `reports.ts`:

- `ReportReason` gains `private`, and keeps `broken` as a stored value that is read but never offered.
- `REPORT_REASONS`, the list offered, becomes Spam; Shows a key or personal details; Harmful; Not theirs; Something else.
- A separate label list covers every stored value, so the queue can name all of them. `broken` reads "Doesn't work (no longer offered)" in the admin queue only; readers never see it.
- **Before and after the migration.** Until it is applied, inserting `private` fails the check. Make the dialog offer `private` only when it is known to be accepted:
  - **Preferred:** a constant `REPORT_PRIVATE_READY` set to `false`, next to `REPORT_REASONS`, with a one-line comment saying "set to true once `<migration file>` is applied". While false, the dialog offers the four other reasons.
  - **Only if it is simple and safe:** detect readiness the way `pieceState.ts` does. If it is not, use the constant and say why in the report.
- **A refused `private` insert.** If an insert with `private` is ever refused by the check (code 23514), show the dialog's existing refusal sentence. Never fall back to another reason silently.

## Part 3: the dialog and the queue

- **`ReportDialog`:** draws `REPORT_REASONS` in order, as radios, as today. No other change to its look.
- **`ReportsQueue`:** reads labels from the full label list, so old `broken` reports show "Doesn't work (no longer offered)". The admin detail line keeps its sentence ("reported as shows a key or personal details") with the label's case handled so it reads correctly.
- **The note box:** for `private`, its placeholder says not to paste the key or the details themselves, for example "Say where it is. Don't paste the key or the details." It goes in the dialog's copy object.

## Part 4: the words everywhere

Search `src` for "Doesn't work", "doesn't work" and "broken" used as a report or judgement word on screen. Change only report-related ones, and list what you found. "Broken" in code comments, CSS or unrelated features (a broken image) stays.

## Report

- **`For Miles`:** "Migration to apply: `<file>`", what it changes, and that `REPORT_PRIVATE_READY` (or the readiness check) turns the new reason on afterwards.
- **`Dead code seen`:** nothing is expected. List anything Part 0 found that offers a judgement of whether work works, such as `tool_compatibility`.

## Checks

Unit tests:

- the offered list, in order, with the constant false and with it true;
- the full label list names all six stored values;
- the queue names an old `broken` report;
- the dialog never offers `broken`;
- `private` shows its placeholder;
- a refused insert shows the refusal sentence and keeps the note;
- update the existing tests that list the five reasons.

Then `npm test`, `npm run lint` and `npx tsc -p tsconfig.app.json --noEmit`.
