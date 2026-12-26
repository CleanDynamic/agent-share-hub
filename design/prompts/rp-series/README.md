# Series RP-00 to RP-10: reposts, threads and whole sessions

When this series is done, anyone can pass on a build, a session, a step or a post, with or without words, from the feed or from inside the viewer:

- **Repost** takes Rebuild's place in the action row. One window opens, with the exact thing under your words.
- **Reposts of reposts** keep one original, however many people pass it on.
- **Threads:** a repost can run to several posts, and can be added to later.
- **Your own work** goes with your words, from drafts too, in reposts, replies and comments.
- **Whole sessions** open in the viewer, every step open in one scroll.

It covers what the prototype shows and nothing more. The reference is `design/reference/reposts/`: its README holds the decisions, the stored shapes, the feed's rules, the words and the states; `pictures/` is the target; `source/` is the prototype's code.

This file is `design/prompts/rp-series/README.md`. Every prompt sits beside it as `RP-nn-<name>.md`. Every prompt reads first: this file, `design/reference/reposts/README.md`, `design/prompts/cs-series/CONNECTIVITY.md`, and `design/prompts/st-series/README.md` where it touches the viewer.

## When it runs

- **It can start now.** It builds on what is on main: the step viewer (ST), posts and replies (UX-04, CM), Attach work (CM-06), the feed (CS-14b).
- **With VW.** If VW-01's panel or comment box has merged, use it wherever these prompts say panel or comment box. If not, use what the step viewer has today. Don't build either here.
- **Migrations.** RP-02 writes them all, so Miles applies them once. Every later prompt works, tested, with them absent.

## How every prompt works

As the SW README says ("How every prompt works"): branch `rp-nn-<name>`, plan file `design/audits/rp/rp-nn-before.md`, pictures in `design/audits/rp/rp-nn/`, walks under `e2e/reposts/`, one pull request titled as the prompt says, the report at the end of its description under `Done`, `Differences` and `For Miles`.

These prompts were written against main at `15271d414` (24 December 2026). Where the code differs, follow the code and list the difference.

## House rules

The CS and SW house rules hold. Plus:

- **Never apply a migration.** Write it for Miles. Never use the service role key.
- **`repostsLive()` decides.** Until the tables answer, there is no Repost button and no new row anywhere. The old row stays, with Rebuild in it. The change from one to the other is a single check, not a flag per component.
- **Use the site's parts.** `EngagementRow` and `TopicEngagementRow`, `FeedPost`, `PostCard`, `PieceView`, `X_FEED`, `PostThread`'s measures, `AttachWorkContent`, `StepsFullContext`, the step viewer's frame. No second step tile, no second attach menu, no second comment box.
- **Nobody's work is copied from the browser.** A copy of someone else's step is made by the database (RP-02). A copy of your own draft is made as replies make it today (`attachmentPayload`).
- **A draft is never readable through a repost.** Every prompt that shows a draft's copy tests it as another person and signed out.
- **No numbers at nought, nothing sorted by reposts, no ranking.**
- **Every width and both themes,** against the pictures, at 1440, 1180, 900 and 390.
- **Copy:** sentence case, no em dashes, every string in a `*_COPY` object, the reference README's words.

## Order

| Prompt | What it does | Migration |
| --- | --- | --- |
| RP-00 | Foundation: audit, words, the sample community, dev states, the walk | no |
| RP-01 | Two icons, the new action rows, Rebuild in the menu with its count on the build line | no |
| RP-02 | Storage: every table, column and function, and the code that reads them | written; applied by Miles on 25 December 2026 |
| RP-03 | The repost window and plain reposts, in Following and on profiles | no |
| RP-04 | Reposts with words, stacked, and switching what you repost | no |
| RP-05 | Your own work in reposts and replies, from drafts too, and opening a copy | no |
| RP-06 | Threads: writing, the feed, the page, adding later, reposting one post, deleting | no |
| RP-07 | A whole session in the viewer | no |
| RP-08 | Repost in the step viewer, steps and sessions linked, your own work in build comments | no |
| RP-09 | Every state: changed, removed, deleted, blocked, hidden | no |
| RP-10 | Words, cleanup, the account's data and the walk | no |

Run RP-00 to RP-06 in order. RP-07 needs only RP-00 and can run beside them. RP-08 needs RP-03, RP-05 and RP-07.

## Out of scope

The reference README's "Not in this series" list. If one of those is needed to finish a prompt, say so in the report and leave it.
