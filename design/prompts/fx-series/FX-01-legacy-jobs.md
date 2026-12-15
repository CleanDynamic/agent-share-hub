# FX-01: remove the two leftover content jobs

Branch `fx-01-legacy-jobs`. Pull request title: **FX-01 remove the compatibility and version-update functions**. No migration.

Two edge functions belong to the earlier content design and contradict the site's rules:

- **`check-compatibility-status`** gives every approved `content_items` row a `compatibility_status` (verified, ageing or outdated, by `last_verified_at` against 90 days), and inserts `compatibility_warning` notifications. It is a status about whether work still works, which the site does not claim. Nothing schedules it: SV-01 found no cron for it. Since SV-01 it refuses any call without `CRON_SECRET`.
- **`notify-version-update`** sends `version_update` notifications to everyone who saved or downloaded a `content_items` row. Its one caller is `src/pages/ContentEdit.tsx`, the `/content/:id/edit` page from the earlier design. Nothing in Activity reads `version_update` or `compatibility_warning`.

## Part 0: plan

Write `design/audits/fx/fx-01-before.md`. Check and record, each with its path and line:

- every reference to both function names, across `src`, `supabase` and `docs`;
- `supabase/config.toml`'s two entries;
- `src/test/security/openFunctions.test.ts`, and which of its `describe` blocks and list entries name the two functions;
- the call in `ContentEdit.tsx`, and what else that save does: the changelog insert, `user_library.has_update`;
- whether anything links to `/content/:id/edit` (a `Link`, a `navigate`, an `href`), and whether `PublishUpdateModal.tsx`, which SV-01 named, still exists;
- whether any notification reader, edge function or SQL function reads `version_update` or `compatibility_warning`;
- whether any cron migration or workflow file names either function;
- every other reader of `content_items`, `content_changelogs` and `tool_compatibility`. This is a count and a list of files only; you do not change them.

## Part 1: remove the functions

- Delete `supabase/functions/check-compatibility-status/` and `supabase/functions/notify-version-update/`.
- Remove their two entries in `supabase/config.toml`, with their comments.
- In `openFunctions.test.ts`, remove the two `describe` blocks and the two names from any list of functions. Keep every other test in the file as it is.
- In `ContentEdit.tsx`, remove the `supabase.functions.invoke("notify-version-update", …)` call and its error report. The rest of the save stays exactly as it is. Remove only the imports this leaves unused.

## Part 2: nothing left pointing at them

- Add a test (in `src/test/`, beside `edgeBundles.test.ts`) that fails if any file under `src/` or `supabase/` names either function, outside `design/` and old migrations. Design audits and old prompts are history and stay as they are.
- `docs/connector/RECON.md` lists both functions in a table of `verify_jwt` settings. Leave a dated note under the table saying FX-01 removed them, rather than rewriting the table.

## Part 3: report

- **`For Miles`:**
  - `supabase functions delete check-compatibility-status`;
  - `supabase functions delete notify-version-update`;
  - `CRON_SECRET` can be removed from the function secrets, if nothing else reads it (say what Part 0 found).
- **`Dead code seen`:**
  - `/content/:id/edit` and `ContentEdit.tsx`, with whether anything links to them;
  - the columns `content_items.compatibility_status` and `last_verified_at`;
  - the `tool_compatibility` table, whose status is works, partial or broken;
  - the count and list of `content_items` readers from Part 0.
- **`Questions`:** whether a later series should retire the earlier content design as a whole.

## Checks

- **Tests:** `npm test`, `npm run lint` and `npx tsc -p tsconfig.app.json --noEmit`.
- **What they must show:**
  - the new reference test passes, and would fail if a name came back (show it failing once by restoring one line, then put it back);
  - `ContentEdit`'s save still writes the changelog and the library flag (an existing or new unit test).
