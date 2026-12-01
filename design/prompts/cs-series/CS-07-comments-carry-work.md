# CS-07 · Comments carry work

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** After CS-06 has merged. Read the README (house rule "Migrations are written, never applied"), `CONNECTIVITY.md` sections 4 ("Origin and credit"), 4b and 5. Look at `04-comments.png`. Pull main. Branch `cs-07-comments-carry-work`. Open one pull request titled `CS-07 comments carry work`. **This prompt writes a migration and does not apply it.**

A comment can carry a quote of a piece, a suggested edit of a piece, or an output. Each piece shows its own conversation count. Deleting a comment never deletes other people's work.

## Part 0: plan

The README's audit file and plan. Read `src/components/social/Comments.tsx`, `src/hooks/useBuildComments.ts` (`usePartCommentCounts`), `build_comments` and `validate_build_comment` in `supabase/migrations/20261001180000_rc_build_social.sql` and every later migration that changes them, and `post_attachments` in `20261107130000_ux04_posts.sql`, whose shape this prompt reuses.

## Part 1: the migration (written, not applied)

`supabase/migrations/<timestamp>_cs07_comment_work.sql`, timestamp after the newest file:

1. `build_comments` gains: `work_kind text NULL` (`'quote' | 'suggestion' | 'output'`), `session_key text NULL`, `part_key text NULL`, `snapshot jsonb NULL` (size-checked as `post_attachments_snapshot_size` is), `media_path text NULL`, `media_kind text NULL` (`'image' | 'video' | 'file'`), `used_at timestamptz NULL`, `used_by uuid NULL REFERENCES profiles(id) ON DELETE SET NULL`, `deleted_at timestamptz NULL`. One CHECK per kind on which columns it needs, written like `post_attachments`' checks. `node_id` stays the step reference.
2. Deleting keeps replies. `parent_id` keeps `ON DELETE CASCADE` (for admin removal), and a new `delete_build_comment(id)` function, `SECURITY DEFINER` with the same author and admin checks the current delete policy uses, does the author's delete: a comment with replies gets `deleted_at` set and its `body` and work columns cleared; a comment with no replies is deleted as today. The client calls the function instead of deleting the row.
3. `validate_build_comment` accepts the new columns: a suggestion needs a snapshot and one of `node_id`, `session_key`, `part_key`; an output needs `media_path`; a quote needs a piece; `used_at` and `used_by` can only be set by the build's builder (CS-08 sets them).
4. RLS: unchanged for reading; inserting work columns follows the existing insert policy.

The pull request starts with "Migration to apply" and its file. Until it is applied, the code reads the new columns only when they are there and falls back to text-only comments, and the work controls in the comment box are hidden.

## Part 2: the comment box

In `Comments.tsx`, the box gets the piece it was opened for (from the piece menu, CS-05, or Comment on Step 4 in a window, CS-04):

- **Quote:** the piece shown above the box as the composer's tile (CS-01, notepad layer), with × to take it off.
- **Suggest an edit:** the piece shown editable: its key text in the notepad layer as an input, and its model or tool as the composer's controls. Changes are marked against the original (struck words out in `t.lit`, added words highlighted in `t.evidence`), with a note in the box. A suggestion covers one piece; if the edit spans more than one part, the box offers Rebuild from here instead.
- **Output:** Attach an image, file or text; pick the step it came from (optional). Files show name, size and kind before upload, and are scanned for keys and tokens (CS-12 shares the scanner).

## Part 3: how comments show

- The label on a comment about a piece reads "on Step 4", "on Session 2" or "on Part 1 · Design". Replace `partText` and `numberParts`' old meaning ("on part 7") everywhere in comments.
- A quote or suggestion shows the piece as the tile with its piece menu. If the live piece differs from the snapshot, the tile shows the snapshot with "Changed since this comment · See Step 4 now" (link to its address).
- A suggestion shows "Suggestion" on the tile; the builder sees Use this (CS-08). After use it reads "Used".
- An output shows under the words, with "from Step 6 · Deploy" when a step was picked.
- A deleted comment with replies shows "Comment deleted" and keeps its replies. Comments stay in time order. No likes, pins or sort.

## Part 4: counts on tiles

`usePartCommentCounts` is fetched and drawn nowhere. Draw each step's counts in its tile footer ("3 comments · 1 suggestion", nothing at zero) on the build page List and map, and in each window's conversation head (CS-04). Sessions and parts show theirs in their heads.

## Part 5: check

Dev page `?shot=comments` with each kind. Tests: the validation rules (in a SQL test file if the repo has one, otherwise as TypeScript tests of the client checks), Changed since, delete keeps replies. `npm test`, `npm run lint`, `npx tsc --noEmit`.
