# CB-03: comments, replies, posts and messages

Branch `cb-03-comments-and-posts`. Pull request title: **CB-03 Comments, replies, posts and messages show their code as code**.

The targets are `comments-*` and `reply-*`.

## Part 0: plan

Write the audit. `ReferenceText` makes a reference or a pasted address a link: inside code it is only text.

## Part 1: the words

`WordsWithCode` over each place's own drawing:

- `Comments.tsx`: a comment and its replies, on the page, in the step viewer's panel and in the phone's sheet.
- `PostReplies.tsx`: a reply.
- `PostCard.tsx`: a post, whole on its own page, folded in a list.
- `reposts/WordsText.tsx`, where the words themselves can be pressed to open the post. A block inside them keeps its own Copy and scroll. It is never inside a link.
- `RebuildNote.tsx`, and a suggestion's note in `describeSuggestion.tsx`.
- `dm/ThreadView.tsx`: a message's words. Links stay links in the words, not in code.
- `DetailsPanel.tsx`'s comments, and any other place CB-00 listed.

`unfold` takes a pasted link off the end of a line and draws it as a card. It must leave a link inside a fence alone: test it.

## Part 2: previews

A post that starts with a block would be headed "```ts". These take a first line or a short piece of someone's words, and must never show a fence or a code mark:

- `splitBody` in `postCardModel.ts`: when the first line opens a block, the heading is the words after it, else the code's first line. The block itself stays in the text, whole.
- `buildReply.ts`, `answerModel.ts`, `sharedWork.ts`, `spaceRoles.ts`, `savedItems.ts`, `resolveTarget.ts`, `phoneSearch.ts`, `openBuildsSeo.ts`, and `reports.ts` and `siteHidden.ts` in moderation.

Give them one shared function built on `wordsOnly`, and look for others. A preview of words without code is the same, letter for letter, as today.

A row that notifies someone, written by the database, is out: note any that shows a mark.

## Done when

- The pictures match on desktop and phone, in both themes.
- Report, Edit and Reply still have the comment's stored text.
- Tests cover each place in Part 1, and each function in Part 2 with words that start with a block, end with one, and are only one.
