# FX-03 before: one list of secret kinds for both scanners

Checked against main at `a49ea6a` (18 December 2026), after FX-01 and FX-02 had merged.

## Assumptions

- **The server redactor** is `supabase/functions/_shared/redact/index.ts`, one export `redactSecrets(text): { text, findings: { kind, count }[] }`. Confirmed. Its engine: collect every match with a priority (the order of the patterns), sort by start, then priority, then the longer span, and drop anything that overlaps a span already kept. The prompt calls this "the longer span wins"; on disk the earlier start wins first, and the longer span only breaks a tie on the same start and priority. FX-03 keeps the code's rule.
- **Where the redactor runs:** `openbuilds_finish_import` (`supabase/functions/mcp/index.ts:2007`) and `describe-step` (`core.ts:184`), as the prompt says, and also `check-post` (`core.ts:94`, `files.ts:55`, CM-02), which turns each kind id into words through its own `KIND_WORDS` table (`core.ts:45`).
- **The browser scanner** is `src/lib/secrets/scan.ts`: `locateSecrets` (label, masked preview, start, end) and `scanForSecrets` (each label once, every pattern tested on its own, no overlap rule). Confirmed. Callers: `CommentWork.tsx` (`locateSecrets`, previews only), `NewPostWindow.tsx` (`locateSecrets` on a chosen file), `src/lib/build/secretScan.ts` (`locateSecrets`, the posting check), and two the prompt doesn't name: `AddCodeDialog.tsx:176` and `CodeInsideDialog.tsx:169` (`scanForSecrets`, labels). No caller reads `start` or `end`.
- **A third scanner** exists: `scanForSecrets` in `src/lib/build/buildfile.ts:1375` (NS-P34), with its own kinds (`openai_key`, `env_line`, `high_entropy_token` and others) on a parsed transcript proposal. The prompt doesn't name it and its findings are never stored. Left alone and listed in the report.
- **Wrapped keys:** the server joins a key wrapped onto one more line (`WRAP`); the browser doesn't. Confirmed.
- **JWTs:** the server flags only a JWT whose payload has `"role":"service_role"`; the browser flags every JWT of three parts of 10 or more characters with a payload starting `eyJ`, the anon key included. Confirmed.

### Every pattern

`T` is `[A-Za-z0-9_-]`. "Not mid-word" is the lookbehind `(?<![A-Za-z0-9_-])`. Server minimums count across a wrap.

| Kind | Server id | Browser label | Server pattern | Browser pattern | Differences |
| --- | --- | --- | --- | --- | --- |
| Private key | `private_key_block` | a private key | `-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----` lazily to the matching `END` line; nothing without an END | `-----BEGIN (RSA \|EC \|OPENSSH \|DSA \|PGP )?PRIVATE KEY( BLOCK)?-----`; span extended to the next `-----END…-----` when there is one | Browser catches `PGP PRIVATE KEY BLOCK` and a header with no END; server catches any word before PRIVATE |
| Anthropic | `anthropic_key` | an Anthropic or OpenAI key | `sk-ant-` + `T` ×20+, not mid-word, wrap | `sk-(ant-\|proj-)?` + `T` ×20+, not mid-word | One label for two kinds in the browser |
| OpenAI | `openai_key` | an Anthropic or OpenAI key | `sk-(proj-\|svcacct-\|admin-)?` + `T` ×20+, wrap | as above | Browser has no `svcacct-`/`admin-` (caught anyway by `sk-` + body) |
| GitHub | `github_token` | a GitHub token | `gh[pousr]_` + `[A-Za-z0-9]` ×20+; `github_pat_` + `[A-Za-z0-9_]` ×22+; wrap | `gh[pousr]_` ×30+; `github_pat_` ×40+ | Browser's minimums are higher |
| AWS | `aws_access_key` | an AWS access key | `(AKIA\|ASIA)` + `[0-9A-Z]` ×16+, wrap | `(AKIA\|ASIA)` + `[A-Z0-9]` ×16 exactly, then `\b` | Browser wants exactly 16 |
| Google | `google_api_key` | a Google API key | `AIza` + `[0-9A-Za-z_-]` ×35+, wrap | `AIza` + ×35 | Same in effect |
| Stripe | `stripe_key` | a Stripe key | `(sk\|rk)_(live\|test)_` + `[A-Za-z0-9]` ×16+, wrap | same prefix, ×20+ | Browser's minimum is higher |
| Slack | `slack_token` | a Slack token | `xox[abposre]-` + `[A-Za-z0-9-]` ×10+, wrap | same, ×20+ | Browser's minimum is higher |
| Supabase secret key | `supabase_secret_key` | (none) | `sb_secret_` + `T` ×20+, wrap | (none) | Passes the posting check |
| Netlify | (none) | a Netlify token | (none) | `nfp_` + `[A-Za-z0-9]` ×20+, not mid-word | Passes an import |
| Service-role JWT | `service_role_jwt` | a login token (JWT) | `eyJ` + `T`+ `.` payload (may wrap) `.` `T`+, wrap; payload decodes to `"role":"service_role"` | `eyJ` + ×10+ `.eyJ` + ×10+ `.` ×10+, any role | Browser flags the anon key; server passes every other JWT (a user's session) |
| Database URL | `database_url` | a web address with a password in it | `(postgres(ql)?\|mysql\|mongodb(+srv)?\|rediss?\|amqps?\|mssql)://user:pass@…`, the whole URL | `\b<any scheme>://user:pass@host`, password 3+, case-insensitive, to the host | Browser stops at the host; server takes the path |
| Other URL with a password | (none) | a web address with a password in it | (none) | as above | An `https` address with a user and password passes an import |
| Bearer token | `bearer_token` | (none) | `authorization["']?\s*[:=]\s*["']?bearer\s+` + `[A-Za-z0-9._~+/=-]` ×20+, the token only | (none) | Passes the posting check |
| A secret set in a line | `generic_assignment` | a secret set in a line | case-insensitive `<name ending api_key\|apikey\|secret\|token\|password\|passwd\|pwd>` `=`/`:` value ×16+, not a placeholder (`<`, `$`, `{`, `[`) or an identifier; the value only | case-sensitive `<UPPER_NAME containing SECRET\|TOKEN\|PASSWORD\|API_?KEY\|PRIVATE_?KEY>` `=`/`:` `[A-Za-z0-9_\-+/=.]` ×8+; the whole line | Server: lower-case names, 16+; browser: upper-case names that hold the word anywhere, 8+ (a 14-character password on a `PASSWORD` line) |

**Negative tests today.** Server (`redact/index.test.ts`): a commit hash, a UUID, URLs without credentials, a base64 image, a long import path, ordinary code (including `task-…` and identifiers after a secret name), the anon JWT and a publishable key, placeholders and template references, a wrap not taken when the next line is code. Browser (`secretScan.test.ts`, `scan.test.ts`): `export NETLIFY_AUTH_TOKEN=$NETLIFY_AUTH_TOKEN`, `PASSWORD=<your password>`, `Set GITHUB_TOKEN in your settings`, `the task-force skipped nfp`, `sk-short`, `npm run build`, `Deployed to https://crumb.netlify.app in 40s`.

### Every reader of the findings

- `src/lib/build/imports.ts`: `asFindings` reads `secret_findings` into `{ kind, count }` for `listWaitingImports` and `readRemovedKeys`. Only counts leave it.
- `src/components/compose/WaitingImports.tsx:129` `secretsLine`: the total only, "3 keys removed on import" (`keysRemovedLine`). No kind is shown on screen today.
- `src/pages/site/compose/removedKeys.tsx`: the Sessions row, the total only.
- The MCP answers (`supabase/functions/mcp/index.ts`): `openbuilds_finish_import` and `openbuilds_get_import_status` return `secret_findings` as ids in the structured answer (its schema documents `{kind: "openai_key", count: 1}`), and the text block writes `openai_key ×1`.
- `check-post` shows a kind's words from its own `KIND_WORDS` table, by id, with "A key or token" for one it doesn't know. Not a reader of `secret_findings`, but it shows a kind.
- The browser's labels are shown by `CommentWork.tsx` (preview only), `secretScan.ts`'s posting message (preview only), `AddCodeDialog.tsx` and `CodeInsideDialog.tsx` (the labels).

### Can `src` import a pure module from `supabase/functions/_shared/`?

- **vitest:** yes. `src/test/sitemap.test.ts` imports `_shared/sitemap.js`, `src/test/security/cors.test.ts` imports `_shared/cors.ts` with the extension, and `src/test/checkPost.test.ts` imports `_shared/rateLimit` without it.
- **`npx tsc -p tsconfig.app.json --noEmit`:** yes. `allowImportingTsExtensions` is on and `moduleResolution` is `bundler`, so a relative import of a `.ts` file outside `src` type-checks; the file is pulled in as a dependency of `src`.
- **The Vite build:** yes. Vite resolves a relative import outside `src` like any other, and the dev server's file access allows the whole project root.
- **Deno** needs the extension. So every import of the new module spells it `.ts`: `../secrets/kinds.ts` in the redactor, `../../../supabase/functions/_shared/secrets/kinds.ts` in `scan.ts`. Without the extension, Vite, vitest and tsc would also resolve it, but Deno would not.
- **`src/test/edgeBundles.test.ts`:** `_shared/` may import only inside `_shared/`, and never a bare name. The redactor imports `../secrets/kinds.ts`, inside `_shared/`; the new module imports nothing.
- **Route taken: the shared import.** The fallback (a copy at `src/lib/secrets/kinds.ts` and a test that compares them) is not needed.
- **Lookbehinds in the browser.** Both lists already compile lookbehinds (`scan.ts` builds `NOT_MID_WORD` patterns when it loads). The shared module compiles its patterns on first use instead, so a browser without lookbehinds fails a scan rather than every page that imports the module.

## Plan

- Part 0: this file -> verified by: review.
- Part 1: `_shared/secrets/kinds.ts`: `SECRET_KINDS` (id, label, rules), `secretKindLabel`, `findSecretSpans` built from the redactor's engine; three new kinds; the JWT rule; the union of the line rules -> verified by: Part 4's cases from vitest and Deno.
- Part 2: `redactSecrets` calls `findSecretSpans`, same signature and output -> verified by: `deno test --allow-read supabase/functions/_shared/` (the 64 existing tests, then one per new kind and the anon key).
- Part 3: `locateSecrets` and `scanForSecrets` read the shared finder and label; previews as today -> verified by: `src/lib/build/secretScan.test.ts`, `src/lib/secrets/scan.test.ts`.
- Part 4: `_shared/secrets/cases.ts`, every case from both test files built at run time, run from `src/test/secretCases.test.ts` and `_shared/secrets/cases.test.ts` -> verified by: both runs agreeing.
- Part 5: the waiting list names each kind by its shared label, the id for an unknown one; `check-post`'s words come from the list -> verified by: `src/pages/site/compose/removedKeys.test.tsx`, `src/test/checkPost.test.ts`.
