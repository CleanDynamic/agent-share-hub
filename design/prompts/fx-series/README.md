# Series FX-01 to FX-03: three loose ends

Three things in the repo contradict what the site now is. Each prompt fixes one, and they can run in any order on separate branches.

| Prompt | What it fixes | Migration |
| --- | --- | --- |
| FX-01 | Two edge functions from the earlier content design, `check-compatibility-status` and `notify-version-update`, still read `content_items`, and `ContentEdit.tsx` still calls one of them | none |
| FX-02 | The report reason "Doesn't work" asks readers to judge whether a build works, which the site does not do | written, not applied |
| FX-03 | The browser's secret scanner (`src/lib/secrets/scan.ts`) and the server's redactor (`supabase/functions/_shared/redact/index.ts`) know different kinds of secret | none |

This file is `design/prompts/fx-series/README.md`. To run a prompt, tell a session its file, for example "Run `design/prompts/fx-series/FX-01-legacy-jobs.md`". Every prompt reads this file and `design/prompts/cs-series/CONNECTIVITY.md` first.

## How every prompt works

- **One Claude Code session** on `CleanDynamic/agent-share-hub`, default branch. Pull main first, because Lovable commits straight to main. Use the branch the prompt names, and commit at the end of every part with the prompt and part number in the message. Open one pull request at the end, titled as the prompt says.
- **Plan first.** Part 0 of every prompt writes `design/audits/fx/fx-nn-before.md` with two lists:
  - `Assumptions`: each fact the prompt states about the code, checked, and what you found.
  - `Plan`: one line per part, `Part n: what changes -> verified by: which test`.
- **The file on disk wins.** These prompts were written against main at `a4b435f` (15 December 2026). If a name, file or behaviour differs, follow the code, do the nearest correct thing, and list the difference in the report. Never invent a table, a column, a function or a kind.
- **Reproduce first.** For a behaviour that is wrong, write the failing test, watch it fail, then fix it.
- **Surgical.** Every changed line traces to the prompt. Match the style around it, and remove what your own change leaves unused. Dead code you did not create goes under `Dead code seen` in the report. Do not delete it.
- **Questions.** Miles is not watching the session. Where you would ask, take the safer reading, carry on, and put the question in the report.
- **The report** goes at the end of the pull request description, under these headings: `Done`, `Differences from the prompt`, `Questions`, `Dead code seen`, `Checks run` (each command and its result). If the pull request needs Miles to do something outside the repo (apply a migration, delete a deployed function, remove a secret), the description opens with a `For Miles` list, one line each.

## House rules

- **Migrations are written, never applied.** Never run one against the live database, never call `supabase db push`, and never apply one through an MCP tool. The code must work before and after the migration is applied.
- **Deployed functions are not touched.** Deleting a function's folder does not remove it from Supabase. Never run `supabase functions delete` or `deploy`. Put the command in `For Miles`.
- **Secrets never go in the repo, a test fixture or the bundle.** A test key is built from pieces at run time (`"sk-" + "ant-" + "x".repeat(40)`), so no file holds a string a scanner would flag. Follow the pattern the existing tests already use.
- **No new dependencies.**
- **Copy.** Sentence case, no em dashes, plain words. Every user-facing string lives in a `*_COPY` object or the existing label list it belongs to.
- **Words.** CONNECTIVITY.md section 3. "Doesn't work", proof, verified and the other words in its "Words that are out" list never appear on screen.
- **Tests.** Run `npm test` after every part. Run `npm run lint` and `npx tsc -p tsconfig.app.json --noEmit` before the pull request. Where a prompt touches `supabase/functions/`, also run `deno test` on the folders it names, if Deno is installed. If it is not, say so under `Checks run`.

## Decisions

1. **FX-01 removes the two functions; it does not retire the whole earlier content design.**
   - What goes: both function folders, their `supabase/config.toml` entries, their tests, and the one call that remains (`ContentEdit.tsx`).
   - What stays: `content_items`, `content_changelogs`, `tool_compatibility`, `/content/:id/edit` and the other readers of the earlier tables. Each is listed under `Dead code seen`, with what reads it, so a later series can decide.
   - Columns: no columns are dropped.
2. **"Doesn't work" is replaced by "Shows a key or personal details".**
   - Why this reason: a reader who sees a leaked key or someone's private details has no reason to pick today. The site's safety rules (secrets scanned before posting, nothing published that exposes a person) need one.
   - The five reasons keep the dialog within its budget.
   - Old reports keep their stored reason, `broken`, and the admin queue still names them.
   - The new stored value, `private`, needs the reports check constraint widened. That migration is written, not applied. Until it is, the dialog offers four reasons.
3. **FX-03 makes one list of secret kinds, in `supabase/functions/_shared/`, which both scanners read.**
   - The list is the union of what the two know today. Each kind keeps the server's existing id, because `import_sessions.secret_findings` stores ids, and gets one plain label, because the browser shows labels.
   - The two keep their different jobs: the server replaces with `[REDACTED:<kind>]`; the browser reports a kind and a masked preview.
   - Kinds beyond the union (Hugging Face, OpenRouter, Groq, Replicate and the rest) wait for the research in `perplexity-5-secrets-and-safety`. Adding one later is one entry in the list and its tests.
4. **Ids never change.** A stored value (a report reason, a secret kind) keeps its id; only labels change.

## Files

- README.md
- FX-01-legacy-jobs.md
- FX-02-report-reasons.md
- FX-03-one-secret-list.md
