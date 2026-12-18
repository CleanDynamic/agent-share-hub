# FX-01 before: remove the two leftover content jobs

Checked against main at `62c0edf` (18 December 2026). The prompt was written against `a4b435f`.

## Assumptions

- **References to both names** (`src`, `supabase`, `docs`, migrations excluded):
  - `src/test/security/openFunctions.test.ts:6` imports `createCompatHandler`, `sameSecret`, `CompatDeps`, `Item` from `check-compatibility-status/handler.ts`.
  - `src/test/security/openFunctions.test.ts:8` imports `createNotifyHandler`, `NotifyDeps` from `notify-version-update/handler.ts`.
  - `src/test/security/openFunctions.test.ts:29` `describe("SV-01 P4: notify-version-update")`; `:64` `describe("SV-01 P4: check-compatibility-status")`; `:152` the list `["notify-version-update", "check-compatibility-status", "generate-ai-pdf"]` in "no module-level caller state". Confirmed.
  - `src/pages/ContentEdit.tsx:218` `supabase.functions.invoke("notify-version-update", …)`, `:226` its `reportError`. Confirmed.
  - `supabase/config.toml:3-6` `[functions.notify-version-update]` (verify_jwt = true, SV-01 comment) and `:8-12` `[functions.check-compatibility-status]` (verify_jwt = false, CRON_SECRET comment). Confirmed.
  - `supabase/functions/check-compatibility-status/{index,handler}.ts`, `supabase/functions/notify-version-update/{index,handler}.ts`.
  - `docs/connector/RECON.md:878` and `:888`, rows in the section 18 `verify_jwt` table. Confirmed.
- **ContentEdit's save** (`handlePostUpdate`, `src/pages/ContentEdit.tsx:177`): updates `content_items` when a section changed, inserts into `content_changelogs`, invokes the function (fire and forget), then sets `user_library.has_update = true` for the item, invalidates two queries, toasts and navigates. Confirmed. `reportError` is still used by the save's `catch`, so no import becomes unused.
- **Links to `/content/:id/edit`:** `src/components/ChangelogTab.tsx:69` navigates there ("Post Update →", creators only). `ChangelogTab` is imported by `src/pages/ProjectDetail.tsx:11`, routed at `/project/:id` (`src/App.tsx:335`). Route itself at `src/App.tsx:334`. So the page is still reachable from ProjectDetail.
- **`PublishUpdateModal.tsx`:** no longer exists anywhere in `src`.
- **Readers of `version_update` / `compatibility_warning`:** none in `src` (no notification type, resolver or reader), none in another edge function, none in any migration or SQL function. Only the two functions write them. Confirmed.
- **Schedules:** no migration and no `.github` workflow names either function. The cron migrations (`20260921120100_import_expiry_cron.sql` and others) schedule other jobs. Confirmed (as SV-01 found).
- **`CRON_SECRET`:** read only by `check-compatibility-status`; elsewhere only named in its `config.toml` comment. Nothing else reads it.
- **Other readers** (files, `src/integrations/supabase/types.ts` excluded):
  - `content_items`: 71 files across `src` and `supabase/functions`, of which 67 remain after this prompt (the four in the two function folders go). Listed in the report.
  - `content_changelogs`: 2 files, `src/components/ChangelogTab.tsx` and `src/pages/ContentEdit.tsx`.
  - `tool_compatibility`: 0 files in code; only migrations (`20260324142709_…sql`, `20261025130000_sv03_indexes_and_policies.sql`, `20261127120000_security_findings.sql`) and the generated types.
- **Tests of ContentEdit's save:** none exist. Part 1 adds one.

## Plan

- Part 0: this file -> verified by: review.
- Part 1: delete both function folders, their `config.toml` entries, their tests in `openFunctions.test.ts`, and the invoke in `ContentEdit.tsx` -> verified by: `npm test` (openFunctions still green) and a new `ContentEdit` save test that the changelog insert and `has_update` update still happen and no function is invoked.
- Part 2: a reference test beside `edgeBundles.test.ts` that fails if either name appears under `src/` or `supabase/` (migrations excluded); a dated note under the RECON table -> verified by: the test passing, and failing once with a name restored.
- Part 3: report in the pull request description -> verified by: `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`.
