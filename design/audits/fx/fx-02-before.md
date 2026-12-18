# FX-02 before: replace "Doesn't work" in the report dialog

Checked against main at `62c0edf` (18 December 2026), after FX-01's commits on the same branch.

## Assumptions

- **`ReportReason` and `REPORT_REASONS`** (`src/lib/moderation/reports.ts:30-39`): `"spam" | "broken" | "harmful" | "stolen" | "other"`, labels Spam, Doesn't work, Harmful, Not theirs, Something else. Confirmed. `reportTarget` (`:59`) refuses any reason not in `REPORT_REASONS` before inserting, so it follows the offered list. Re-exported from `src/lib/moderation/index.ts`.
- **Readers:**
  - `src/components/moderation/ReportDialog.tsx:105` draws `REPORT_REASONS` as radios. It has no `*_COPY` object; its strings are inline. A refusal is one of two sentences (`:72`): "You don't have access to this." or "Something went wrong.", and the note stays in the box.
  - `src/components/moderation/ReportsQueue.tsx:50` `reasonLabel` reads `REPORT_REASONS`, used in the table's Reason cell and row label (`:161`) and in the detail line (`:204`) `` `${kind} reported as ${reasonLabel(...).toLowerCase()}` ``.
  - `src/content/legal/report.ts:29` draws one table row per offered reason on the terms page (rendered through `FooterPageView`).
  - Tests that list the five: `src/lib/moderation/reports.test.ts:88-99`, `src/components/moderation/ReportDialog.test.tsx:52-69` (and its header), `src/components/moderation/ReportsQueue.test.tsx:114-125` (names a `broken` report "Doesn't work"). `src/pages/site/legal/FooterPageView.test.tsx:99-115` follows `REPORT_REASONS` and needs no change.
- **Lower-case label:** one place, the queue's detail line (`ReportsQueue.tsx:204`). `.toLowerCase()` on "Shows a key or personal details" reads correctly; on "Doesn't work (no longer offered)" too. Kept.
- **Check constraint:** `content_reports.reason` is an inline, unnamed `CHECK (reason IN ('spam','broken','harmful','stolen','other'))` in `20261001190000_rc_reports.sql:76`. Postgres names it `content_reports_reason_check`, but the name is not written anywhere. `20261108140000_ux09_report_topics.sql` replaced the `target_type` check by finding it in `pg_constraint` by its definition; the new migration does the same for `reason`, so it works whatever the name is and can run twice.
- **SQL functions that name the reasons:** none. `resolve_report` (rc_reports, rewritten in ux09_report_topics and ux09_site_hide_topics) checks the action, not the reason. There is no `file_report` function; reports are inserted directly under RLS.
- **Newest migration:** `20261222120000_cm11_drop_retired.sql`. The new one is `20261223120000_fx02_report_reason_private.sql`.
- **Before and after (`pieceState.ts`):** CS-10 detects readiness by reading a new column; a missing column fails the read. A check constraint has no read that answers "would `private` be accepted" without inserting a row, so that pattern does not fit. The constant `REPORT_PRIVATE_READY = false` is used.
- **"Doesn't work" / "broken" on screen:** report-related only in `reports.ts:35`. Other hits are unrelated: "This link doesn't work" and "This reset link doesn't work" (sign-in), `rules.ts` "If a rule is broken", the `isBroken` reference chips in blog and messages, `CoverFallback` comments. Left as they are.
- **Other judgements of whether work works:** `tool_compatibility.status` (`works`, `partial`, `broken`; `20260324142709_…sql:11`), read by no code. `content_items.compatibility_status` (FX-01's dead code). The OpenBuilds work report (`WORK_REPORT_REASONS`, `spaceRoles.ts:404`) already has no such reason.

## Plan

- Part 0: this file -> verified by: review.
- Part 1: the migration, widening the reason check to add `private`, found by definition, run-twice safe -> verified by: reading it against ux09's pattern (no database here).
- Part 2: `ReportReason` gains `private`; `REPORT_REASONS` offered by `REPORT_PRIVATE_READY`; `REPORT_REASON_LABELS` names all six -> verified by: `reports.test.ts` (offered list with the constant false and true, six labels).
- Part 3: dialog placeholder for `private` in `REPORT_DIALOG_COPY`; a refused insert keeps the note and shows the refusal sentence; queue reads the full label list -> verified by: `ReportDialog.test.tsx`, `ReportsQueue.test.tsx`.
- Part 4: words everywhere, listed above -> verified by: `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`.
