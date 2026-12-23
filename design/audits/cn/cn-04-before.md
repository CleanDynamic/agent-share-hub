# CN-04 before: references link both ways

The session's branch is `claude/hopeful-heisenberg-povf4z` (the prompt's name would be `cn-04-references`), from `main` at `4296597`. CN-00 to CN-02 are on it. CN-03 was not when this was written; it was merged in before the PR. Its count row counts `discussed_in` and `answers` only, so nothing yet shows a `mentioned_in` row.

## What is there today

### How people are completed

- **`MentionInput.tsx`** (`src/components/`): a textarea and a list under it. `@` and two letters before the cursor ask `profiles` for five people (from the component itself); a click puts `@handle ` in the text. The list is as wide as the field, 4 under it, at most 192 high; a row is a 24 avatar, the name (14 on 20) and a second line (10 on 15), 8 above and below, 51 high. It has no keyboard. It is used only by the legacy `CommentsSection.tsx`. No comment, post or reply of the current site completes anything.
- **`mentions.ts`** (`src/lib/`): `extractMentions` and `sendMentionNotifications`, for the same legacy comments. Posts and replies resolve their `@handle` words with `resolveMentionIds` (`src/lib/openbuilds/spacesFeed.ts`) when they are sent, and `create_post` notifies them. Build comments notify nobody by handle.

### Where the words are written and drawn

| Text | Written in | Drawn in |
| --- | --- | --- |
| A comment on a build | `TextBox` (`commentControls.tsx`), from `Comments.tsx`' `Composer` and `InlineBox` | `comment-body` in `Comments.tsx`, plain text |
| A post | `FieldArea` in `NewPostWindow.tsx`, one for each question; `bodyOf` joins them | `PostCard`'s text, from `toCardData` |
| A reply | the textarea in `ReplyBox.tsx`; on a phone `PhoneReplyBar.tsx`, pinned to the bottom | `ReplyAnatomy` in `PostReplies.tsx` |
| A rebuild's note (the composer's note) | `RebuildSection.tsx` in Publish | `RebuildNote.tsx`, everywhere a rebuild is listed |
| Prompt text | the notepad | `prompt/` reading views; it has its own references (`{{}}` and agent mentions) and is not in H19's list |

All four are plain text. Many places also read them as one line: search, reports, the Library, notifications, space moves, SEO.

### What `SeoHead.tsx` sets

Title (with ` · OpenBuilds.ai`), description, canonical, robots, `og:*`, `twitter:*`, the picture when given, JSON-LD. `BuildPage` gives it the build's title, outcome and cover whatever the hash says. No route serves a card to frame; `netlify.toml` refuses framing everywhere.

### `mentioned_in`

CN-00's view (`20270102120000_cn00_relations_reads_watches.sql`, not applied) **derives** it: any `/b2/<slug>` address in a post's or a comment's text is a row. So writing an address into the text is the write. No table and no migration is needed.

## F0 for each addition

| Addition | F0 choice | Host |
| --- | --- | --- |
| H19 the list | 2, `MentionInput`'s list, taken out so every box uses the one | under each field, same width, same row |
| H19 the reference | 2, the sentence it is in | a link in the text's own style |
| H20 the unfolded card | 4, where `PostCard` and a reply draw attachments | `AttachedStep`, itself |
| H21 share title, description, picture | 1, nothing drawn | `SeoHead` |
| H21 the embed | its own page | `PieceView` and one meta line |

## Assumptions

- **What is stored**: `[Step 4 · Build the homepage](/b2/bakery#node-a)`. The box shows only the words; editing the words turns them back into plain words. The stored text is always the value the box's owner holds, so drafts, failed sends and edits need nothing new. A person is `[@maya](/profile/maya)`, which `resolveMentionIds` still finds, so nobody is told twice.
- **What opens the list**: `@` and two letters (as today); `Step` with or without a number; the last words typed when they start a build's or a step's title, four letters at least. No row is chosen until an arrow key is used, so Enter and Tab keep their meaning while writing.
- **"Composer notes"** is the rebuild note. The composer's other notes (a map box's, a file's) are one-line inputs with short limits that an address would not fit.
- **Only an output gets the chip**: the list offers steps, builds and people, never an output, so no chip is drawn.
- **An unfolded link leaves the sentence** when it ends its line; in the middle of a sentence it stays as a link too, or the sentence would not read. A link whose piece cannot be read stays a text link.
- **A link to a whole build** unfolds as the build's card (`BuildAttachment`): `PieceView` has no build size.
- **Share previews**: the hash never reaches a server and nothing is rendered on one, so a crawler that runs no scripts still sees the site's defaults. Reported, not built.
- **The embed is read-only**: its menu holds Copy and Copy link, its links open a new tab, and no sign-in or terms dialog is drawn in it, because it can be framed by anyone.

## Plan

- Part 0: this file -> verified by: reading it against the code named above.
- Part 1 (H19): `lib/references` (parse, edit, plain words, search), the shared list and field hook, the five boxes, the drawing, the one-line readers -> verified by: `references.test.ts`, `ReferenceField.test.tsx`.
- Part 2 (H20): pasted links to cards in posts, replies and comments -> verified by: `references.test.ts`, `UnfoldedPiece.test.tsx`.
- Part 3 (H21): `pieceShare` for the build page; `/embed/b2/:slug`; its framing headers -> verified by: `pieceShare.test.ts`, `EmbedPiece.test.tsx`, `headers.test.ts`.
- Part 4: the dev page states, the fit filming, the F table -> verified by: `fit.cjs --after`.
