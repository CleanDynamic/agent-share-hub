# RP-00 plan

Written against main at `f18f32f1`. RP-00, RP-01 and RP-02 run one after another in one session, on that session's branch, `claude/brave-tesla-7a3klz`, in place of a branch each, with one pull request at the end (as AG-00 to AG-02 were).

RP-00 changes nothing a reader sees.

## The audit

### 1. Rebuild's icon and button

**Drawn from**

| Where | Today |
|---|---|
| `src/components/brand/glyphs.ts:41` | `rebuild`: two arrows chasing round a circle. Used from 768 |
| `src/components/brand/mobileIcons.ts:31` | `rebuild`: two arrows going round two bars. Used below 768 and in both viewers |

**An action**

| Where | Today |
|---|---|
| `EngagementRow.tsx:174` | The second of four when `withRebuild`: a link to `/rebuild/<slug>` with the build's count |
| `FeedPost.tsx:361` | Passes `withRebuild`: Home, a profile, the composer's preview |
| `RebuildPost.tsx:138` | The same, on a rebuild in Home |
| `GalleryCard.tsx:235` | Its row has Like, Comment and Save, and no Rebuild. "3 REBUILDS" is on the plaque (`:474`), and isn't pressed |
| `pieceMenuModel.ts:15`, `PieceMenu.tsx:151` | "Rebuild from here", last in the menu, with "Copies the whole build" |
| `StepReach.tsx:143` | A rebuild's column has a piece menu of only Add to a draft and Rebuild from here |
| `ForkControl.tsx:78` | "Rebuild this", the older page's one primary. No icon |
| Step viewer, both sizes: `stepItems.ts:33` | Rebuild is the second of the panel's four and the third of the phone's |
| Picture viewer, both sizes: `useViewerActions.ts:71` | Rebuild with its count, first of the panel's four and second of the phone's |

Since VW-01 the two viewers' panels and phone blocks are one component each, so an icon changed in the table changes in all of them.

### 2. Posts

| What | Newest text | Today |
|---|---|---|
| `create_post` | `20261210120000_cm03_kind_title.sql:114` | Runs as the caller. One post, then its spaces, attachments and mentions, in one transaction |
| `check_post_attachment` | `20261217120000_cm06_reply_steps.sql:33` | Before insert **and update**. Holds media to its writer's folder, a reply to its writer's own work, a root to work that is posted and allowed (`allow_as_post_source`), and a draft's work to a copy. Drops any copy sent with posted work |
| `posts_set_root` | `20261107130000_ux04_posts.sql:219` | Fills `root_id` |
| `posts_guard_update` | `20261108160000_ux09_site_hide_topics.sql:98` | The author and place never change; only the author edits; who may pin and hide |
| `sync_reply_count` | `20261108160000_ux09_site_hide_topics.sql:169` | The root's `reply_count`: every child at any depth that isn't hidden |
| Reply notifications | `20261218120000_cm09_follow.sql:181, 226` | The person answered, the starter, everyone on All replies, and people mentioned |
| `post_follow_on_post` | `20261218120000_cm09_follow.sql:99` | Starting a post follows it, and replying follows it |
| Words or an attachment | `20261210120000_cm03_kind_title.sql:50` | Checked at the end of the transaction. A title counts too |

### 3. Everything that means "a reply"

In `rp-00-parent-id.md`: every hit in `supabase/migrations/`, `src/` and `supabase/functions/`, and who changes it.

### 4. The feed

| What | Where | Today |
|---|---|---|
| `get_build_feed` | live text | One page by time, at most 50, from builds, rebuilds, reproduction notes, bounties, posts and reply groups |
| `getBuildFeed.ts` | `:213`, `:265`, `:439` | One request. A kind it doesn't know is dropped, so a `repost` row is harmless to today's code |
| `followingFeed.ts` | `mergeFollowing` | Adds followed subjects' builds to a page of Following |
| `cardReasons.ts:39` | `cardReason` | One reason a card, or none |
| `HomeView.tsx:590`, `PhoneHome.tsx:326` | | Build, rebuild, post and reply group, one component each. Below 768 a build's card has a `...` that opens a sheet; from 768 it has none |
| `get_profile_feed` | `20261109120000_ux10_profile_feed.sql:303` | All, builds, topics, replies, notes. Pins first |
| `ProfileFeed.tsx`, `ProfilePhone.tsx` | | A filter, then each thing's own card. The `...` is on your own profile only |

### 5. Attach work

- `AttachWorkMenu.tsx:180` is the menu's content, which the RP series is to use wherever it says Attach work. `:300` is the popover or sheet round it.
- `attachable.ts:74` lists the reader's own work, from drafts and posted builds.
- `attach.ts:61` (`attachmentPayload`) makes what is sent: posted work as ids, a draft's work as ids and a copy.
- `sendReply.ts` is at `src/pages/site/openbuilds/sendReply.ts`, not in `src/lib/`. It draws the reply at once and asks after.
- `postCheck.ts:55` (`checkBeforeSending`) sends the words, the copies and file names to the `check-post` function before anything is written, and refuses if it can't get an answer. The function takes at most 20 attachments, 512 KB of copy and 1,000,000 characters.

### 6. Build comments' work

`20261203120000_cs07_comment_work.sql`: one piece on a comment, a quote, a suggestion or an output, from that build only (`validate_build_comment`). CS-09b added the reply a rebuild makes. A comment needs words unless it carries one of those or has been deleted (`build_comments_body_rule`).

### 7. Deleting

Confirmed: nobody signed in can delete a post. `openbuild_posts` has no policy for it apart from the connector's, which only refuse, and UX-04 grants select, insert and update. A post goes when its author's account is deleted, or when an admin does it.

### 8. The step viewer

- **Its items:** `stepViewerItems` in `src/lib/build/stepViewer.ts`: one for each numbered step in the page's order, then the Result.
- **Its frame:** `StepViewer.tsx` draws one dialog; `DesktopStepViewer` puts a step beside a 400 panel, `PhoneStepViewer` swipes between steps. The bar, panel and phone block are the ones the picture viewer uses.
- **Its layer:** 60, written at `StepViewer.tsx:288` and in the picture viewer. `LAYER` (`src/pages/site/compose/layers.ts`) has `window` at 51 under it and `promptWindow` at 61 over it, so a window that opens over the viewer uses `promptWindow` and its scrim lands on 60.
- **The feed's place:** nothing moves. The viewer is a portal over the page, the page isn't unmounted, and closing puts focus back with `preventScroll`.

### 9. The old reblog code

Still reachable from `App.tsx`, all through the retired `content_items` pages:

- `/b/:id` and `/b/:id/thread` (`ContentOrReblogRoute`) load `ReblogDetail`, or `ContentDetail` with its `ReblogsListModal`.
- `ReblogComposeProvider` wraps the whole app and loads `ReblogComposeHost` when something asks. The asking is in `QuotableSelectionProvider`, behind `REBLOG_COMPOSE_ENABLED`.
- `ThreadView` and `ShareToDMModal` can show one in a message.
- `src/lib/reblog/`, `src/components/reblog/`, the tables `reblogs` and `reblog_likes`, and their triggers.

It is left alone. Nothing the RP series adds is called reblog, or imports from it.

## Differences from the reference

| What the prompts say | What is there | Handled in |
|---|---|---|
| `get_build_feed`'s newest text is `20261208120000_cs14b_readers.sql` | That file is in `SKIPPED.md`: it was never applied, and applying it would undo CM-03 and CM-11. The live function has a title, the Answered state and the two older kinds | RP-02 starts from the live text |
| `check_post_attachment`'s newest version is CS-10's | CM-06 replaced it, and added a step written in a reply | RP-02 starts from CM-06's |
| Feed cards have a `...` menu for Rebuild to be first in | Only below 768, in Home. No build card from 768 has one, and the prototype's picture of a build has none either | RP-01 adds it to Home's build and rebuild cards from 768, when reposts are live |
| "Builds cards" | The Builds page has a table, maps and a classification view. None has an action row or a menu. `GalleryCard` is drawn on a build page's rebuilds and in Preview, with no Rebuild in its row | RP-01: Home's and a profile's cards |
| A page of five reposters, or a blocked writer's earlier words, read in the browser | Row security on posts knows about hiding and not about blocking, so a blocked person's words would arrive and then be left out | RP-02: one database function reads the earlier words and the original, and leaves out what this reader may not see |
| `LAYER` holds the viewer's layer | The viewers use 60, written in the component | RP-03 uses `LAYER.promptWindow` |
| `sendReply.ts` in `src/lib/openbuilds/` | It is in `src/pages/site/openbuilds/` | RP-05 |
| `getPost` reads a thread | Two levels under the post, by parent. A reply to a later post is a level deeper | RP-06 reads by root |
| The prototype's build says "a private banker at a bank in London" | `e2e/build-page/build.ts` names a real bank | RP-00's fixture uses the prototype's words. The build page's own fixture is left as it is |
| Written before VW-01 | VW-01 has merged: one panel, one phone block, and a comment box that grows | RP-03 onward use them |

## Decisions the README leaves open

- **What is the original when a post is reposted with words?** The original that post carries, if it carries one that still stands. If not, the post itself. So words about a request for help have the request as their original, and words about "post 3 of 3" have that post. This is what the prototype does, and the original stays one read away.
- **Can an ordinary post be a thread?** No. RP-06 is "a repost can be a thread", so only a repost's first post takes later posts.

## Assumptions

- The pictures are drawn by later prompts. RP-00 gives each a dev state with the sample community in it that says which prompt draws it, and the walk skips a state until then.
- The fixture is written as the rows RP-02's readers return, so a later prompt gives it to the same components the site uses.
- The clock in the sample is 24 December 2026, 14:30, as the prototype's is.

## Plan

- Part 1: the words, in `CONNECTIVITY.md` -> verified by: reading it against the README's Words, and `fixtures/reposts.test.ts`, which looks for the Out list in the sample's own words.
- Part 2: `src/dev/fixtures/reposts/` -> verified by: `reposts.test.ts`: every row's ids point at something in the sample, the feed's rules 1 to 7 hold on it, and no draft is reachable except through a copy.
- Part 3: `/dev/kit/pages/reposts?shot=<picture>` and `e2e/reposts/walk.spec.ts` -> verified by: the walk opens all 25 at 390 and 1440 in both themes with no page error, and writes the contact sheets.
