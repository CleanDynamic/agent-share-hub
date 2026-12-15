# FX-03: one list of secret kinds for both scanners

Branch `fx-03-one-secret-list`. Pull request title: **FX-03 one secret list**. No migration.

The site scans for keys in two places, and they disagree.

**The server redactor** (`supabase/functions/_shared/redact/index.ts`, `redactSecrets`):

- **Where it runs:** on every import, in `openbuilds_finish_import`, and in `describe-step`, before anything else reads the text.
- **What it does:** replaces each match with `[REDACTED:<kind>]` and stores findings as `{ kind, count }` on `import_sessions.secret_findings`.
- **What it knows:**
  - `private_key_block`;
  - the prefixed keys: `anthropic_key`, `openai_key` (including `svcacct-` and `admin-`), `github_token`, `aws_access_key`, `google_api_key`, `stripe_key`, `slack_token`, `supabase_secret_key`;
  - `service_role_jwt` (only a JWT whose payload has `"role":"service_role"`, because the anon key is public);
  - `database_url` (postgres, mysql, mongodb, redis, amqp and mssql URLs with a password);
  - `bearer_token`;
  - `generic_assignment`.

  It also joins a key that a terminal wrapped onto the next line.
- **How it is tested:** Deno tests (`deno test supabase/functions/_shared/redact/`).

**The browser scanner** (`src/lib/secrets/scan.ts`, `locateSecrets` and `scanForSecrets`):

- **Where it runs:** on comments with work (`CommentWork.tsx`), new posts (`NewPostWindow.tsx`), and every string of a build at posting (`src/lib/build/secretScan.ts`), which blocks Post.
- **What it reports:** a label and a masked preview, never the value.
- **What it knows:** a private key; "an Anthropic or OpenAI key"; a GitHub token; an AWS access key; a Google API key; a Stripe key; a Slack token; a Netlify token (`nfp_`); any JWT; any web address with a password in it; a secret set in a line.

**What goes wrong:**

- A Supabase secret key or a bearer token passes the posting check.
- A Netlify token, or an `https://user:pass@` address, passes an import.
- The browser blocks posting on the public anon key, because it flags every JWT.
- A user's session JWT passes an import, because the server flags only service-role ones.
- A wrapped key is caught on import but not at posting.

README Decision 3: one list, in `supabase/functions/_shared/`, read by both.

## Part 0: plan

Write `design/audits/fx/fx-03-before.md`.

- **Every pattern in both files:** its regex, minimum length, word-boundary rule and negative tests. Put them in one table with columns: kind, server id, browser label, server pattern, browser pattern, differences.
- **Every reader of the findings:** `WaitingImports.tsx`, `imports.ts`, the MCP status tool's answer, and any place that shows a kind's id or label.
- **Whether `src` can import a pure module from `supabase/functions/_shared/`** in all three places:
  - the Vite build;
  - vitest (`src/test/sitemap.test.ts` already imports `_shared/sitemap.js`);
  - `npx tsc -p tsconfig.app.json --noEmit`.

  Also check `src/test/edgeBundles.test.ts`'s rule: `_shared` may not import from a function's folder, and the new module imports nothing at all. Record the import path that works, with and without the `.ts` extension, given Deno needs the extension.
- **The fallback.** If `src` cannot import it cleanly, keep the list in `_shared` and keep an exact copy at `src/lib/secrets/kinds.ts`, with a test that fails when the two differ. Say which route you took.

## Part 1: the shared list and finder

Create `supabase/functions/_shared/secrets/kinds.ts`. It is pure, imports nothing, and uses no Deno or DOM API.

- **The list.** `SECRET_KINDS` has one entry per kind: `id`, `label` (the browser's plain words, such as "a Stripe key"), and the pattern pieces. Ids are the server's existing ones, so stored findings keep their meaning.
- **New kinds from the browser** get new ids:
  - `netlify_token`, "a Netlify token";
  - `url_with_password`, "a web address with a password in it", for schemes other than `database_url`'s;
  - `jwt`, "a login token (JWT)".
- **Separate labels.** `anthropic_key` and `openai_key` get separate labels: "an Anthropic key" and "an OpenAI key".
- **The finder.** `findSecretSpans(text): { kind, start, end }[]` is the one finder, built from the redactor's current engine: its priority order, its overlap rule (the longer span wins), and its wrapped-key joining.
- **JWT rule.** A JWT whose payload decodes to `"role":"anon"` is not a secret. One with `"role":"service_role"` is `service_role_jwt`. Any other JWT is `jwt`. This is stricter on the server and looser in the browser than today; both changes are deliberate (README Decision 3), and the report says so.
- **The line rule.** `generic_assignment` takes the union of both line rules. Every negative test either side has today must still pass.

## Part 2: the server reads it

`redactSecrets` keeps its signature, its `[REDACTED:<kind>]` output and its `{ kind, count }` findings. It now calls `findSecretSpans`. Its Deno tests keep passing. Add one Deno test per new kind and the anon-key test, with keys built from pieces at run time (README House rules).

## Part 3: the browser reads it

`locateSecrets` and `scanForSecrets` keep their signatures and their masked previews:

- `kind` in their output becomes the shared label, so every message reads as today;
- a private key's whole block stays the span.

`secretScan.ts`'s posting message ("Step n contains something that looks like a key: <preview>") is unchanged.

## Part 4: one set of cases for both

Create `supabase/functions/_shared/secrets/cases.ts`. It holds every positive and negative case from both test files, built at run time, each with the kind it must find, or none. It covers:

- commit hashes, UUIDs and URLs without credentials;
- base64 images and long import paths;
- the anon key;
- ordinary code;
- a wrapped key.

Run the cases from:

- a vitest file in `src/test/` (the browser's path);
- a Deno test beside the redactor.

Both must agree on every case.

## Part 5: where findings are shown

`WaitingImports.tsx` and any other reader of `secret_findings` show the shared label for a kind id, falling back to the id for an unknown one. Old findings, stored before this prompt, read as before.

## Report

- **The table from Part 0,** with a final column: what the shared list does now.
- **`Differences from the prompt`:** the route taken (shared import or checked copy).
- **`Questions`:** which kinds to add next. Point to `perplexity-5-secrets-and-safety` rather than guessing formats.

## Checks

- `npm test`, `npm run lint` and `npx tsc -p tsconfig.app.json --noEmit`.
- `deno test supabase/functions/_shared/` if Deno is installed. If it is not, say so.
- A grep showing that no file in the repo holds a literal that the new finder flags. Any fixture that does is rebuilt from pieces.
