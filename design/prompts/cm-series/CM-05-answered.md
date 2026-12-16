# CM-05: Answered says what helped

Branch `cm-05-answered`. Pull request title: **CM-05 What helped? The starter's answer note**.

Decision 3. Match `06-proposed-mark-answered.jpg` and the note in `03-proposed-post.jpg`.

## Part 0

Plan file. Record:
- `set_post_answered` and `answered_at`;
- where the post page offers Answered today, and who sees it;
- what notifications it sends.

## Part 1: the columns

Write `supabase/migrations/<timestamp>_cm05_answer_note.sql`. It:
- adds `answer_note` (text) and `answer_reply_ids` (uuid[]) to `openbuild_posts`;
- adds `post_answer_history`, keeping each mark and undo with its note and reply ids, readable by the starter only;
- extends `set_post_answered` to take the note and the ids;
- checks that every id is a reply in the same post;
- allows only the starter to call it.

Never apply it. Until it is applied, Answered works as today, with no note.

## Part 2: What helped?

"Mark answered" opens a window in the WD recipe:
- **Header:**
  - the eyebrow "<kind> · <space>";
  - the title "Mark answered";
  - the place line: the post's title.
- **"What helped?" section:**
  - the hint "Choose replies, add a note, or mark answered without choosing.";
  - each reply as a checkbox row: the author and age, then its first line or its attachment's name;
  - "Note", Optional, a growing box.
- **"Shown above the replies":** a preview of what readers will see.
- **Footer:** "Only you can mark or undo this", and Mark answered.

Only the starter sees Mark answered. It's never offered on Discuss.

## Part 3: what readers see

Above the replies:
- a box in the control fill;
- "<Name> marked this answered" at 15/500;
- the note in quotes at 15 `--text2`;
- "These replies helped:" with a link to each chosen reply, jumping to it.

Replies stay in time order. No reply moves, and none is labelled best, accepted or correct.

The starter sees "Undo answered" beside it. Undoing removes the box and the state. The history stays for the starter.

## Part 4: notifications

Marking and undoing notify the people already following the post (CM-09), not every space member. A reply chosen as helpful notifies its author once: "<Name> said your reply helped".

## Checks

- **Unit tests:**
  - only the starter can mark;
  - a reply from another post is refused;
  - Discuss never offers it;
  - undo keeps history;
  - replies keep their order.
- **Playwright:** the window and the note, beside the reference.
