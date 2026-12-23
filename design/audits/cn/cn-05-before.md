# CN-05 before: Home brings you back

The session's branch is `claude/loving-darwin-ixr914` (the prompt's name would be `cn-05-home`), from `main` at `1e47aa1`. CN-00 to CN-04 are on it. CN-05, CN-06 and CN-07 share the branch and one pull request.

## What is there today

- **`HomeView.tsx`'s panels**: left (Your studio) rebuilds of your builds, builds with new comments (CS-13), drafts, sessions, posted builds; centre the feed; right (The room) one section. Every section is a `SectionHead` (20 on 24, 8 under it) and rows of `RowLink`: 56 high at least, 8 above and below, 16 at the sides, the name 15 on 22 at 600, the fact under it 13 on 18 in `--label`.
- **`RequestsSection`**: the right panel's section, three open requests from My spaces. Since CM-09, a reader whose follows are live gets OpenBuilds' `YourThreads` in its place: a different row (12 above and below, a dot, three lines, a rule between rows), every thread with or without news, and topics only.
- **The meta element**: `FeedPost` draws `@handle` and ` · 1h` as two spans in the author row; the handle gives way first. `RebuildPost` draws one line, `@handle · 3h`. `PostCard` draws `@handle · 5h · in <space>`, so a topic already says its space. `ReplyGroupItem` draws `@handle · 2d`.
- **"n new since you looked"**: `NewPill`, centred, 32 high, above the first item; items newer than the last visit wait behind it. A phone has no pill.
- **One act, two cards**: a build posted in answer to a topic is a build card, and the reply that carries it is a reply group card.

## F0 for each addition

| Addition | F0 choice | Host |
| --- | --- | --- |
| H4 Your threads | 4, in `RequestsSection`'s place | the right panel's `SectionHead` and `RowLink` |
| H6, H28 the reason | 2, the meta element | `FeedPost`, `RebuildPost`, `PostCard`, `ReplyGroupItem` |
| H3 one card | 2, the build's own card | the post's first heading, and the meta element |

## Assumptions

- **Which threads**: a topic you started or replied in (CM-09's follow rows, so muting still holds), and a step's thread you wrote in. A thread's new replies are those after its read point, never your own.
- **Before the migrations**: with neither `post_follows` nor `thread_reads` there is no read point, so nothing can be called unseen. Home then keeps Requests for help, as it does signed out. Once either is live, Your threads is drawn, or nothing.
- **A step's thread had no way to be read from a comment's address**, only from the step's count row. Landing on a comment now moves the read point too, or a row would never leave.
- **Said once**: a build whose step thread is in Your threads leaves the studio's "new comments" rows when the reader is only a commenter there.
- **One reason, in this order**: the space of the topic it answers; Following; Rebuild of a saved build. A topic in a space already says so, and gets nothing more.
- **Following says no reason**: a followed topic cannot bring a card until CN-08. The rule takes one, and nothing passes it yet.
- **Which reply is the same act**: the rule the CN-00 trigger writes `group_id` by: the build's own maker, within ten minutes after posting. Read from the rows, so it holds before the migration as well.
- **"Answers ‘…’"** takes the place of the heading when the heading is the build's name (the build line still says it); a post that opens with its own words keeps them, under it.
- **On a phone** there is no right panel; the one row inside the feed says Your threads when there are any.

## Plan

- Part 1 (H4): `stepThreads.ts`, `follows.ts` with the space, `homeThreads.ts`, the section -> verified by: `homeThreads.test.tsx`, `stepThreads.test.ts`.
- Part 2 (H6, H28, H3): `answers.ts`, `cardReasons.ts`, `groupEvents` in `HomePage` -> verified by: `cardReasons.test.ts`, `answers.test.ts`, `HomePage.test.tsx`.
- Part 3: dev states on `vision-home`, the filming, the F table -> verified by: `fit.cjs --after`.

## Fit (after)

Filmed on `vision-home` in `design/audits/cn/cn-05/`: `threads/` (threads, reasons and an answer on Everyone), `none/` (nothing new), `following/`; the before pictures sit beside them.

| Addition | F0 | Host component | Spacing token | Type step | Host height before, after | F0 to F8 |
| --- | --- | --- | --- | --- | --- | --- |
| H4 Your threads | 4 | `SectionHead` + `RowLink` in the right panel | rows 8 16 (`space[2]`, `space[4]`), as the host's | 15/600 over 13 `--label` | rows 56, 56; panel 256, 240 (the heading is one line now) | holds |
| H6, H28 the reason | 2 | `FeedPost`, `RebuildPost`, `PostCard`, `ReplyGroupItem` meta | the meta's own ` · ` | the meta's: 15 (17 on a phone), `--label` | card 539, 539; rebuild 254, 254 | holds |
| H3 one card | 2 | the post's heading, and the meta | none added | the heading's | card 490, 490 | holds |

What the script flags and why it stands: `primaries` is the "3 new" pill and the chosen kind chip, there before; `moved` is the heading link, wider because its words are; at 390 `gap` and `type` compare the meta with the avatar row's flex gap and with a card heading of the same 17; `overflow` at 390 is the reason's own ellipsis ("Rebuild of a save…"): the meta stays one line, the reason gives way before the handle and the name.
