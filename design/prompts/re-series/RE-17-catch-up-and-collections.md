# RE-17: catching up, and collections an AI can use

Branch `re-17-catch-up-and-collections`. Pull request title: **RE-17 what's new from people you follow, and your collections, in your AI**.

The targets are `13-catch-up.jpg` and `14-collection.jpg` for what is said.

## Part 0: plan

Read `following_posts`, `following_reposts` and `get_build_feed`; `list_notifications`; `collections`, `collection_items` and `saved_items`; and `openbuilds_list_my_work`.

## Part 1: what's new

**`get_feed`**: what people they follow posted, newest first, by page, since a time or since they last caught up. Builds, versions, posts and reposts, each with who, what, when, the address, its note or first line, and whether it is about a build they are making. Reads only. It never marks anything seen.

- Under **Read your Sources**, and logged: who someone follows is theirs.
- The person's own AI decides what helps with what they're making. The description says not to send the project, or a summary of it, to find out.
- Every item said back keeps its builder's name and address. A guess says it is one: "Maybe useful: hers is for trusts".
- **Mark as caught up** is on the site, in Activity: one press, one time kept.

Replies and mentions stay in `list_notifications`. A ready-made prompt, `catch_up`, **"What's new for me"**, uses both, and keeps them apart.

## Part 2: collections

No new tool.

- `list_my_work` lists their collections: title, count, public or not.
- `search` takes a collection, and looks only inside it. With no words it lists what is there.
- `get_piece` and `export_reuse` read an item. A piece saved as a copy comes back as saved, and says "Changed since you saved it" when it has. Removed ones say so.
- Two with one name are told apart by build and builder, everywhere.

`make-a-build.md` gains: look at the titles, read only what the job needs, and never put a whole collection into standing instructions. Turning one into an installed skill is something a person asks for, one piece at a time, seeing it first.

Public collections of other people can be used by address. Saving to one stays on the site.

## Part 3: tests

A new person following nobody. A page boundary with two posts in one second. Someone blocked, hidden or unfollowed. A private collection by address, refused. A saved step edited, then removed. Nothing is marked seen by reading.
