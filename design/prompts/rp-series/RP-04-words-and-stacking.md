# RP-04: words and stacking

Branch `rp-04-words-and-stacking`. Pull request title: **RP-04 reposts with words, one original however many people pass it on, and switching what you repost**.

Pictures `03` to `10`. Reference README, Decisions 5 to 9 and the table under "The feed's rules".

## Part 1: words

The window's text box is on. With words, Repost makes a post (`createRepost`). "Posted" with Undo; Undo deletes it and opens the window with everything back in it. While the check runs, the card shows to its author only, with Checking, as posts do.

Leaving with words: "Keep these words?" with Keep draft, Discard and Continue writing. A kept draft is kept on the device, per thing, for the next time that Repost is pressed.

## Part 2: the card with words

From the top: your words (six lines, then cut), the earlier person's (three lines), "1 earlier post", then one original at full width.

- Each earlier person is a small avatar, name and handle above their words, all on one left edge. No box round them.
- "1 earlier post" and "2 earlier posts" open in place, between the two. "Hide earlier posts" closes them.
- One original, whatever is stacked above it.

**Presses:** a name opens the profile. Words open that person's post. The step's tile opens the step viewer over the feed. A session opens the session (the build page at that session until RP-07). The build's title opens the build. The row acts on the person whose card it is.

## Part 3: reposting a repost

Work out what to store from what was pressed, once, in `src/lib/reposts/chain.ts`:

- From a plain repost: the original. The person who passed it on is not stored.
- From a card with words: that post as the earlier one, and its original as the original.
- From a step: always that step, never its build.

Every row of the reference README's table is a test.

## Part 4: what, and who

- **What:** a control reading "This step". It lists only what applies: This step, This session, Whole build, and Their post when it came from someone's words. Each has one line saying which. Changing it changes the tile and keeps the words.
- **Who:** "Followers", or one of the reader's spaces. A space opens Start a post with the words and the piece in it, and nothing is posted until that window posts it. "Others can start posts from this build" applies there, as it does today.

## Part 5: where replies go

- Comment on a card with words opens that post at its reply box.
- Under words about a request for help, the box reads "Reply to Maya's question" and the reply goes to the request.
- "Discussions about this build" lists reposts with words with the other posts, by their first line.

## Part 6: reading them elsewhere

A repost's page is the post page, at its address, headed "Post". OpenBuilds' own lists (`listPosts` with no space) leave reposts out: they are not started in a space. Reports, hiding and mentions work as on any post.

## Checks

- Unit: `chain.ts` for every row of the table, for a step, a session and a build; five people deep.
- Playwright: the five cards of `03`, `04` and `05`; switching what is reposted with words written; leaving and coming back to a kept draft.
- A key in the words stops it, and the words stay in the window.
