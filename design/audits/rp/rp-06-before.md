# RP-06 plan

Written against `cea52645` (RP-03 to RP-05 and VW-02 merged). RP-02's migrations are applied; everything here still works without them: with no `thread_position` there are no threads, and every reply reads as it does today.

## What is there today

- **The database does threads already.** `create_repost` takes up to 10 posts in one transaction, `add_to_thread` puts one at the end, `delete_own_post` closes the numbers up or keeps a place. Counts, notifications, follows, feeds and profiles leave later posts out (`rp-00-parent-id.md`).
- **The site doesn't read them.** `postWords` sends one post. No read asks for `thread_position` or `deleted_at`, so a later post would be drawn as a reply by its own author, and counted as one in the four places that count on the client.
- **`PostThread` holds the line, the squares, the unfold, the focus and the toggle** in one component, with its posts as TipTap documents.
- **`getPost` reads two levels.** A reply to a later post is the second level and a reply to that one is the third, which isn't read.
- **A deleted post that has replies keeps its row**, with no words and `deleted_at`. It also keeps its `thread_position`, so the numbers in the database don't close up over it.
- **`#reply-<id>`** opens a post's page at a reply. A later post is under its first, so the same address opens the thread at it.

## Assumptions

1. **The number a reader sees is counted, not read**: the posts of the thread that still stand, in order. "Post 2 of 2" is right whether the post before it is gone or only emptied.
2. **`readPostsWith` asks for the thread's columns too**, and for one step less when a column is missing. That is the one place a post's columns are chosen, so every reader gets them.
3. **A feed reads the later posts of its threads with the rest of its cards**, in one request for the page, so pressing Show more waits for nothing. Their work is read after it, in one more, only when they have some.
4. **`PostThread`'s parts are shared, not copied**: the line, squares, unfold, toggle and focus move to a frame that takes any post as what it draws. `PostThread` fills it with documents and a repost's card with words. There is still one connector.
5. **In a feed a deleted post is left out.** On the page "Post removed" stands in its place only when someone's replies are under it, as the reference's States say.
6. **Replies to every post of a thread are in one list**, oldest first with pinned ones before, as today. One under a later post says "Replying to post 2". Under a removed one it says "Replying to a post that was removed".
7. **The first post's row counts the whole thread's replies**, on the page as in the feed (picture `15`). A later post's row counts its own.
8. **A later post has no menu for a reader**, as in the pictures. For its writer it has `...` with Delete post.
9. **"Add to the thread" is a button beside the replies' own order**, on your own thread. The box under it is the reply box with "Next post" on it; what goes in is words and Attach work, as in the window. With no replies yet it is headed as the pictures have it.
10. **Undo after adding deletes the added post** and puts its words back in the box, as Undo after posting does.
11. **A thread is checked whole, in one call**, so one post with a key in it stops all of them, and the window comes back with every post still in it.
12. **What's reported or hidden by its id is a post when it is a later post**, not a reply.

## Plan

| Part | What changes | Verified by |
|---|---|---|
| Reading | `postColumns.ts`, `types.ts` (the columns); `src/lib/reposts/threads.ts` (the later posts of a page of cards, a post's place); `cardWork.ts`; `leaveOut.ts` (a count of replies leaves later posts out), used by `posts.ts`, `cardWork.ts`, `follows.ts`, `getProfileFeed.ts`, `connections.ts`, `answers.ts`; `liveReplies.ts`, `reports.ts`, `siteHidden.ts`, `sharedWork.ts`, `yourThreads.ts` | `threads.test.ts`, `posts.test.ts`, `cardWork.test.ts` |
| 1 | `draft.ts` (later posts, 10 at most); `ThreadPosts.tsx` (the boxes); `RepostWindow`, `WordsBox`, `RepostProvider`, `repostWrites.ts`, `sending.ts` | `RepostWindow.test.tsx`, `draft.test.ts`, `sending.test.tsx` |
| 2 | `ThreadFrame.tsx` (from `PostThread`); `WordsCard` draws a thread in it; `postCardModel.ts` | `PostThread.test.tsx` unchanged, `WordsCard.test.tsx` |
| 3 | `getPost` by `root_id`; `postModel.ts`, `PostView`, `PostPage`, `PostReplies`, `ReplyBox` (Next post), `sendReply.ts`; `useHeldPlace.ts` keeps the place it opened at | `posts.test.ts`, `postModel.test.ts`, `PostView.test.tsx` |
| 4 | `WordsCard` draws "Post 3 of 3"; `Original` of a post says the same | `WordsCard.test.tsx` |
| 5 | Delete post, Delete thread and what they say (`DeletePost.tsx`); feeds and the page follow | `WordsCard.test.tsx`, `e2e/reposts/rp-06.spec.ts` |
| Checks | `e2e/reposts/rp-06.spec.ts`, scenes `11`, `13` to `16`, `19`, pictures at 1440, 1180, 900 and 390 in both themes | the walk |
