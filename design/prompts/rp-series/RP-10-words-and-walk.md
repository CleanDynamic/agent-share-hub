# RP-10: words, cleanup and the walk

Branch `rp-10-words-and-walk`. Pull request title: **RP-10 reposts words, cleanup and walk**.

## Part 1: words

Search `src/` near everything this series added for the reference README's Out list, and for "retweet", "reblog" and "quote post". Replace with its words. Every string is in a `*_COPY` object. The old reblog files are left alone.

## Part 2: cleanup

- Remove what the series left dead: Rebuild's old place in the row, old props, dev states without a picture.
- One step tile, one attach menu, one thread connector, one session reader. Prove it: name the file each is drawn from, and the places that use it.
- `repostsLive()` stays until Miles has applied RP-02. Say in the report how to take it out.

## Part 3: the account

The export holds a person's reposts, threads and pieces in comments. Deleting an account removes their plain reposts, treats their posts as posts are treated today, and leaves other people's words standing, over "Build removed" where the build went.

## Part 4: the walk

`e2e/reposts/walk.spec.ts`, filled: every picture in `design/reference/reposts/pictures/`, at 390 and 1440, with the live page beside it on a contact sheet. Then as journeys, on the fixture:

1. See a reposted step, open it, open its session, repost the session with words.
2. Repost Ana's words about Priya's words about Amara's step. Open Amara's step from it in one press.
3. Write a thread of three with a session from a draft in the second. Sign out and read it.
4. Reply to a thread with a step from a draft.
5. Undo a repost, repost it, and find the feed unchanged.

## Part 5: speed

The Home feed with 20 reposts makes no more requests than with 20 builds plus two. The session reader's code is its own chunk, loaded on first press. Report both numbers, before and after.

## Part 6: the contract

Read the reference README against the code. Correct what drifted, there and in CONNECTIVITY.md.

## For Miles

The migrations still to apply, in order; what to look at first on the live site; and anything in "Not in this series" that turned out to be missed.
