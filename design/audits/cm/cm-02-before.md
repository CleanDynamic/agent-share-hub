# CM-02 before: checked before anyone sees it

Written against `5d6cad3` (after CM-01).

## Assumptions

### What `supabase/functions/_shared/redact/` finds and returns

- One export: `redactSecrets(text) -> { text, findings: [{ kind, count }] }`. No I/O, no imports, no Deno API. A finding is a kind and a count; the replacement text is `[REDACTED:<kind>]`, and no part of a value survives.
- Kinds: `private_key_block`, `anthropic_key`, `openai_key`, `github_token`, `aws_access_key`, `google_api_key`, `stripe_key`, `slack_token`, `supabase_secret_key`, `service_role_jwt` (a JWT carrying `"role":"service_role"` only), `database_url`, `bearer_token`, `generic_assignment`.
- It is called today by the `mcp` function (imports) and `describe-step`. Nothing in posting calls it: `posts.ts` and `sendPost.ts` call no redaction.
- It reads text only. It does not read files, JSON or images.

### Whether a client twin exists

- Yes: `src/lib/secrets/scan.ts` (`locateSecrets`, `scanForSecrets`, `isReadableAsText`). Its header calls the server's copy "the stricter, redacting copy for imports". It reports a kind and a masked preview (`nfp_…4f2a`), not the whole value.
- Used by `NewPostWindow.tsx` (text, and a text file before upload), `CommentWork.tsx`, the publish checklist and `secretScan.ts`. The reply box (`ReplyBox.tsx`, `sendReply.ts`) does not scan at all.
- The browser check is advisory. Anyone can call `create_post` directly, so it is not a check "before anyone sees it".

### How `create_post` writes a post and its attachments

- `createPost` and `createReply` (`posts.ts`) both go through one function, `write()`. It builds each attachment with `attachmentPayload` (`attach.ts`) and calls `db.rpc("create_post", { p })`.
- `create_post` (latest text: `20261209120000_cm01_drop_rewards.sql`) inserts one `openbuild_posts` row, its `post_spaces`, its `post_attachments` (`snapshot` is `jsonb`) and its `post_mentions` in one transaction. Nothing holds a row back: a written post is public at once (the select policies read `hidden_by`, nothing about a check).
- There is no column or state for "checking". Adding one is a migration, and CM-02's table says no migration. So the check runs before the write: the post is not in the database, and so in nobody's feed, until it has passed.

### Where snapshots of draft pieces are made

- `attachmentPayload` (`attach.ts`): a step, session, part or build of a **draft** is copied into `snapshot` at the moment of sending (`groupStepSnapshot`, `sessionSnapshot`, a part's sessions, `partSnapshot`). Published work goes as a reference with no copy. A suggested edit (`kind: "suggestion"`) carries its own `snapshot`.
- `addPieceToDraft.ts` copies the other way (published work into a draft, via `addSessionCopy`); it makes nothing public and needs no check.
- A step written in a reply is first saved to a draft (`makeReplyDraft`, `replyDraft.ts`), then attached, so it reaches `write()` as a draft step and is copied by `attachmentPayload`. Checking the payloads in `write()` therefore covers it.

### How media and files are uploaded for posts

- `uploadEntryMedia` (`media.ts`) uploads at attach time, before the post is sent, to `build-media` at `entries/<author id>/<uuid>.<ext>`. The attachment holds the path and `media_kind` (`image`, `video`, `file`). The original file name is only in the window's draft (`attachments[].name`); it is not stored.
- Today the window scans a readable text file before uploading it (`isReadableAsText`, up to 2 MiB) and refuses it with the masked preview.
- Nothing reads an image's metadata. ComfyUI writes its `prompt` and `workflow` JSON into PNG `tEXt` chunks.

### Where the words are drawn today

- `POSTING_COPY` (`src/lib/build/secretScan.ts`) has `postHasSecret(preview)` and `fileHasSecret(name, preview)`. Both echo a masked preview of the value, which this prompt forbids for posts. They stay for the publish checklist and comments (not posts or replies).
- `sendPost.ts` writes the post ahead of the server (`pendingPost`, id `pending-<time>`), and on a refusal puts the lists back, says `"Your post didn't send. Try again."` in a toast and calls `reopen(draft)`. `sendReply.ts` does the same and returns the words to show under the box.
- A pending post and a pending reply are the only things with an id that starts `pending-`.

## Decisions

- **Where the check lives:** a new edge function `check-post`, called from `write()` in `posts.ts` before `create_post`. The prompt allows this when no server path exists ("a check in an edge function called by `create_post`'s caller"). It uses `redactSecrets` and nothing else for matching.
- **Not enforced inside the database.** A person who calls the `create_post` function by hand skips the edge function. Closing that needs a held state or a trigger that can call the scanner, which is a migration. It is a question in the report, not something written here.
- **The function reads the files itself.** The browser sends the object paths; the function reads `entries/<caller's id>/…` from `build-media` with the service role (refusing any other prefix), so the browser can't send clean text for a dirty file. It reads text by type or name, and the metadata chunks of a PNG. An encrypted or oversized file is "can't check".
- **Fails closed.** If the function can't be reached or errors, nothing is written. The window returns with everything kept and says "We couldn't finish checking your post. It hasn't been shared."
- **Never** a provider call, and no found value in any log, notification, preview or analytics: the function logs a status and counts only.

## Plan

- Part 1: `check-post` (`core.ts` pure, `index.ts`, `files.ts` for the readers), `config.toml` entry, rate rule; `src/lib/openbuilds/postCheck.ts` calls it; `write()` calls `postCheck` before `create_post`; a failure throws `PostCheckError` with the words -> verified by: `checkPost.test.ts` (key in text, key in snapshot, key in a file name, unreadable file refused, no log call carries a value), `posts.test.ts` (a found key means no `create_post`).
- Part 2: `pendingPost` and `pendingReply` are marked and the card draws "Checking" in `--label`; a refused post returns to the window with its text, attachments and the findings by name -> verified by: `PostCard` test, `NewPostWindow.test.tsx`, `ReplyBox.test.tsx`.
- Part 3: the reminder line under the post and reply boxes at 13 `--label` -> verified by: both window tests.
- Playwright: `e2e/community/checked.spec.ts` (a fake key returns to the window with its text kept; a clean post appears for a second, signed-out context only after the check passes), if a browser and the world's stub can run here.
- Checks: unit tests, lint, typecheck.
