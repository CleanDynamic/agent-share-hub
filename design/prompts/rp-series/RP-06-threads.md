# RP-06: threads

Branch `rp-06-threads`. Pull request title: **RP-06 a repost can be a thread: written, unfolded, added to, passed on and deleted**.

Pictures `11`, `13` to `16`, `19`. Reference README, Decision 14. Code to start from: `source/rp/window.tsx`, `cards.tsx`, `post.tsx`.

## Part 1: writing one

"Add another post" sits under the last post once it holds words or work. It adds a post with its own avatar, joined by the line, and moves focus to it. Ten posts at most; at ten the button goes.

- The original stays with the first post.
- Attach work puts the piece in the post being written.
- Each later post has a remove button, "Remove post 2". An empty one is left out when posting.
- What and who apply to the thread as a whole.

The whole thread is checked and posted at once, or not at all.

## Part 2: in the feed

One card. Closed: the first post, "Show more · 2 more posts", one action row. Open: the later posts under it, 24 apart, joined by the line and squares, "Show less", and the same one row at the foot. Use `PostThread`'s measures, unfold and focus; its posts are TipTap documents, so give it what it needs or share the parts, and don't draw a second connector.

The row acts on the thread, by its first post. Its reply count is every reply in the thread.

## Part 3: its page

Headed "Ana's thread", or "Post" when there is one. Every post open, each with its own Reply, Repost, Like and Save, then the replies.

- A reply can be to any post of the thread. Under a later post's reply, say which: "Replying to post 2". `getPost` reads two levels under a root; replies to a later post are one deeper, so read a repost's replies by `root_id`.
- Your own thread has "Add to the thread". The box becomes the next post's, and can hold work. It is added at once, and the thread's place in any feed doesn't change.
- The first post's place is kept when the page opens on a later one.

## Part 4: passing on one post

Repost on a later post passes on that post alone. It shows with "Post 3 of 3", which opens the thread at it. Reposting the first passes on the thread.

## Part 5: deleting

In the `...` menu of your own posts: Delete post on a later one, Delete thread on the first, which asks once and says other people's replies stay. The numbers close up: "Post 2 of 2". A deleted post with replies reads "Post removed", with its replies under it. Undo after posting uses the same function.

## Checks

- Unit: the count of replies, with and without later posts; no notification to anyone for your own later posts; a thread is one item in every feed and one row on a profile.
- A dropped connection part way through posting, tried again: one thread.
- Playwright: write three posts with a draft step in the second, unfold, add a fourth later, repost the third, delete it.
- Every post reached by keyboard, with the thread's order read aloud in order.
