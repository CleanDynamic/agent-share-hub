# CN-06 before: OpenBuilds finds conversations

Read on `main` after CN-05. Fixture pages: `vision-openbuilds`, `vision-openbuilds?view=space`, `connected?shot=post&view=openbuilds`.

## What is there

- **`OpenBuildsFeedView`'s panels.** `HomeColumns` 300 / flexible / 340 from 1101. Left: `YourSpaces` ("My spaces", Find spaces). Centre: the one line and Start a post, the My spaces / All posts tabs, the chips, "Newest first, by when posted", the cards. Right: `YourThreads` (Your threads, Waiting for a first reply), drawn once following is live.
- **`BusyThisWeek`** is gone: CM-01 took it and its weekly ranking read out. `spacesFeed.ts` keeps `listRecentPostTimes` only for "3 new" in My spaces; it orders nothing.
- **The pills.** `ShowChips` (`FilterChip`) and, on a phone, `PhonePills`: All posts, Requests for help, Not answered. CM-04 renamed Still open to Not answered, so H7 is that chip.
- **`SpaceView`'s tabs.** Posts, Shared work, About (and Settings for those who run it). Shared work covers the loaded posts' own attachments only, not their replies'.
- **`PostView`'s links.** "Open in the build" is the foot of `PieceView`, drawn through `PostCard` and `AttachedStep`. The reply box at the foot has "Build a reply" (CM-06), which opens `/compose/new?reply=<post>`. CN-04's links already unfold (H20).

## What the additions extend (F0)

| Addition | Choice | Host |
| --- | --- | --- |
| H5 Spaces | 4 | the right panel: `SectionHead`, `YourThreads`' rows, `PostControl` for Join |
| H7 Not answered, defined | 1 | the chip's own title |
| H9 Work | 4 | the tab that says Shared work today, and `PostCard` |
| H10 Answer with a build | 2 | the attached piece's "Open in the build" line |

## Plan

1. `listOpenSpaces` (newest first, purpose, post count) and a "Spaces" section last in the right panel: spaces the reader is not in, never an invite-only one. No spaces to join, no section.
2. The chip's `title` "Not marked answered", which is also its accessible description, at the chip and the phone's pill.
3. `listSpaceWork`: the topics of the space, then their posts and replies that attach something. Work draws them as `PostCard`s, newest first. Shared work's address (`?tab=shared`) stays; About and Settings stay.
4. `PostView` takes `answerTo`; the link follows "Open in the build", or stands where that line would when nothing is attached.

## Assumptions

- Work reads attachments by space, not `useRelations`: `piece_relations` is read by build and holds no space. The rows are the same ones the view reads.
- `Answers` is a build attached to a reply, as the view's `answers`; `Quoted in` is a step, session or part; `Shared in` is a build on the topic itself.

## Fit (after)

Films in `design/audits/cn/cn-06/`: My spaces (`openbuilds-*`), `everyone/`, `not-answered/`, Posts (`space-*`), `work/`, and the topic.

| Addition | F0 | Host component | Spacing token | Type step | Host height before, after | F0 to F8 |
| --- | --- | --- | --- | --- | --- | --- |
| H5 Spaces | 4 | `SectionHead` and Your threads' rows | rows 12 16, sections 24 apart (`space[3]`, `space[4]`, `space[6]`) | 15/500 over 13 `--label` | the rows are 67 beside a two-line thread row's 66; page 900, 900 at 1440 | holds |
| H7 Not marked answered | 1 | `FilterChip`, `PhonePills` | none | none | 32, 32 | holds |
| H9 Work | 4 | the tab, and `PostCard` | the list's own 8 (24 on a phone) | the card's | tab row unchanged | holds |
| H10 Answer with a build | 2 | "Open in the build" | 16 between the two links | 13 `--text2` | 20, 20; page 1018, 1018 | holds |

What the script flags and why it stands: `gap` measures a list's or a flex row's padding where the neighbour is a head or a button; `moved` compares Work's cards with Posts' (other headings, the mark under another tab).
