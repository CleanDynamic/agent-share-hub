# CM-05 before: Answered says what helped

Written against `claude/inspiring-newton-hgwa76` after CM-04 (same session; CM-04 is not merged yet).

## Assumptions

### `set_post_answered` and `answered_at`

- `supabase/migrations/20261205120000_cs10_post_pieces.sql` (applied as `drizzle/migrations/0068_cs10_post_pieces.sql`): `openbuild_posts.answered_at timestamptz`, and `set_post_answered(_post_id uuid, _answered boolean) RETURNS timestamptz`, SECURITY DEFINER: refuses a signed-out caller and anyone but the author (42501), refuses a reply (check_violation), sets `answered_at` (keeping the first time) or clears it. Granted to `authenticated` only. Nothing in a later migration redefines it.
- `src/integrations/supabase/types.ts` has the two-argument signature.
- The app: `setPostAnswered(postId, answered)` in `src/lib/openbuilds/pieceState.ts` resolves `false` while the function is missing, throws on a refusal. `readPieceState` reads `answered_at` for the post page.

### Where the post page offers Answered today, and who sees it

- `PostPage.tsx`: `answered={pieces.ready && shown.parentId === null && shown.authorId === viewerId ? { on, onToggle } : undefined}`; `toggleAnswered` writes optimistically into the piece-state cache and calls `setPostAnswered`.
- `PostView.tsx` draws it as a `PostControl` in the row with the Show chips: "Mark as answered" / "Mark as not answered" (`ANSWERED_COPY`).
- It does not check the kind: a Discuss post's starter is offered it today. CM-03's `offersAnswered` exists and is unused there.
- The card says "Answered · <name> marked it" (CM-04). Nothing on the page says what helped.

### What notifications it sends

- None. `set_post_answered` writes no notification and no trigger fires on `answered_at`.
- CS-11 (`0069_cs11_notifications.sql`, applied) gives `rc_notify(recipient, actor, kind, build, target_type, target, message, meta)`, which already skips the actor themselves, blocked pairs and turned-off kinds, and dedupes for ten minutes.
- "The people already following the post" (CM-09) has no table yet: there is nothing to read followers from.

### The window recipe

- WD windows: `ModalShell`, `WindowHeader` (eyebrow, title, place), `ModalForm`, `WindowFooter`, as `NewPostWindow.tsx` (CM-03) uses them.

## Plan

- Part 1: `supabase/migrations/20261216120000_cm05_answer_note.sql` (written, never applied): `answer_note text` and `answer_reply_ids uuid[]` on `openbuild_posts`; `post_answer_history` (each mark and undo, its note and ids, RLS: the starter reads their own; no direct writes); `set_post_answered(_post_id, _answered, _note, _reply_ids)` that refuses anyone but the starter, a reply, a Discuss post, and any id that is not a reply in the same post, writes history, and tells each newly chosen reply's author once ("said your reply helped"); the two-argument function stays and calls it. Code: `readAnswerNote`, `setPostAnswered(postId, answered, { note, replyIds })` falling back to the two-argument call while the new function is missing -> verified by: `cm05Migration.test.ts`, `answerNote.test.ts`.
- Part 2: `MarkAnsweredWindow.tsx` in the WD recipe: eyebrow "<kind> · <space>", title "Mark answered", place the post's title; "What helped?" with the hint, each reply as a checkbox row (author, age, first line or attachment name), Note (Optional, growing); "Shown above the replies" preview; footer "Only you can mark or undo this" and Mark answered. Only the starter, never on Discuss -> verified by: `MarkAnsweredWindow.test.tsx`, `PostView` test.
- Part 3: `AnswerNote.tsx` above the replies: control fill, radius 8, padding 12 16; "<Name> marked this answered" 15/22 500; the note in quotes 15/22 `--text2`; "These replies helped:" 13 `--label` with links that jump to each reply; Undo answered for the starter. Replies keep their order -> verified by: `AnswerNote.test.tsx`, a PostPage test that the order is unchanged.
- Part 4: the chosen-reply notification in the migration (`reply_helped`, once per reply); its words in `POST_NOTIFICATION_MESSAGES`, its switch with post replies. Marking and undoing notify followers once CM-09 adds following -> verified by: `cm05Migration.test.ts`, `resolveTarget` test.
- Checks: unit tests, lint, typecheck; Playwright `e2e/community/mark-answered.spec.ts` beside `06-proposed-mark-answered.jpg`.
