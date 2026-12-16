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

## After (report)

### Done

- `supabase/functions/check-post/`: `core.ts` (the order of things, pure), `files.ts` (reading a file: text, JSON strings, PNG text chunks including compressed ones, readable runs in other files), `index.ts` (token, rate limit, bucket read). It uses `redactSecrets` for every match and nothing else. `config.toml` has `verify_jwt = true`; `RATE_RULES["check-post"]` is 120 an hour per person.
- `src/lib/openbuilds/postCheck.ts`, called from `write()` in `posts.ts`, so every post and reply goes through it on exactly what `create_post` is given (a draft piece's copy, a step written in a reply, a suggested edit, the tags). A key found, a file that can't be read to the end, or a check that can't be reached each stop the write; nothing is created.
- The author sees the post at once marked "Checking" (`--label`, 13) on the card and on a reply; it is in no one else's list because it is not written yet.
- A refused post returns to the window with its text, attachments and spaces and the kinds found ("An Anthropic API key in your post."); a refused reply keeps its box and says the same under it.
- One reminder line at 13 `--label` under the post box, the reply box and the phone reply bar.
- A text file with a key is refused before it is uploaded, by kind only (no masked preview). The post window's old browser check of the words, which echoed a preview, is gone; the server's check replaces it.

### Differences from the prompt

- Branch is `claude/awesome-newton-w2v2bp`, the one this session was told to use, not `cm-02-checked`.
- "Checking" is the author's own pending row. It is not a database state: a held state would be a migration and the prompt's table says none. The consequence is in Questions.
- Archives (zip, 7z, rar, tar, gz and so on) are "can't check": the function cannot open them, and a zip of a project is the likeliest place for a `.env`. The prompt names encrypted and too large; this is the safer reading.
- Non-PNG pictures, video and other binary files get a readable-text pass over their bytes (plain-text metadata such as XMP and EXIF comments). A PDF's compressed text is not read. The reminder line says scanning can't find everything.
- No Playwright pictures: the prompt asks for none; CM-03 takes them.

### Questions

- The check is not enforced inside the database: a person who calls `create_post` by hand skips the edge function. Closing that needs a held state (a column such as `checked_at`, with the select policies reading it) or a trigger that calls the scanner. That is a migration for Miles to decide; none is written here.
- Should comments on builds (`CommentWork.tsx`) go through the same check? The prompt says posts and replies, so they are untouched.

### Dead code seen

- `POSTING_COPY.postHasSecret` is no longer used by the post window (the publish checklist still uses `secretFound`).

### Migrations written

None.

### Checks run

- `npx tsc -p tsconfig.app.json --noEmit`: clean.
- `npx eslint` on every changed folder: no errors (six warnings that were there already).
- `npx vitest run`: 14,327 pass, 23 fail. The same 22 fail on `5d6cad3` with this change removed (gallery, sitemap, wordsOut, CompletenessPanel, Inspector, RebuildSection, sessionNumbers, readRpcs, typeSize, windowShell, ux10Migration, ux15Export, readerSessions, TileOptions, wholeTile); the 23rd (`report.test.tsx`) passes alone, so it was load.
- `e2e/community/checked.spec.ts` at 1440 and 390: 4 pass. `nothing-ranks.spec.ts`, `openbuilds-pieces.spec.ts` pass. `openbuilds-spaces.spec.ts` and `openbuilds-post.spec.ts` have the same 4 failures with and without this change.

### Pictures

None.
