# CM-02: checked before anyone sees it

Branch `cm-02-checked`. Pull request title: **CM-02 posts and replies checked for keys before they are public**.

House rule "Checked before anyone sees it". CONNECTIVITY.md section 10.

## Part 0

Plan file. Record:
- what `supabase/functions/_shared/redact/` finds and returns;
- whether a client twin exists;
- how `create_post` writes a post and its attachments;
- where snapshots of draft pieces are made (`attach.ts`, `addPieceToDraft.ts`);
- how media and files are uploaded for posts.

## Part 1: the check

All of these pass the redaction before a post or reply is public:
- the text;
- every attached snapshot (a draft piece, a step written in a reply);
- every file's name;
- the text of files it can read (text, JSON, CSV, markdown, workflow exports);
- metadata the redaction reads in images, such as a ComfyUI workflow embedded in a PNG.

Keep the check where the code already does such work. If there is no server path, a check in an edge function called by `create_post`'s caller is acceptable. Say which in the report.

- **Found:** the post is not written. The window returns with every word and attachment kept, and says what was found by name only ("An API key in the attached step"). Nothing found is ever echoed back in full.
- **Can't check:** an encrypted file, or one too large, isn't shared. The window says "We couldn't finish checking this file. It hasn't been shared."
- **Never** call a provider to test whether a key works.
- **Never** write a found value to logs, notifications, previews or analytics.

## Part 2: what the author sees

While the check runs, the author's own post shows at once with "Checking" in `--label`, and is not in anyone else's feed. When it passes, it appears for others with its real time.

## Part 3: the reminder

Under the post and reply boxes, one line at 13 `--label`: "Check for private data and material you don't have permission to share. Scanning can't find everything."

## Checks

- **Unit tests:**
  - a key in text blocks the post and names the kind of key only;
  - a key in an attached snapshot blocks it;
  - an unreadable file is refused with the words above;
  - nothing found reaches a log call.
- **Playwright:**
  - a post with a fake key returns to the window with its text kept;
  - a clean post appears for a second, signed-out context only after the check passes.
