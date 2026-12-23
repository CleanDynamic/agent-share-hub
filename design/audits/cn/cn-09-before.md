# CN-09: before, and the plan

Boards: `activity-*`, `library-*`, `profile-*`, `comments-*` in `design/reference/connectivity/page/`. CN-08 is merged. Work is on the session's branch, `claude/wonderful-fermi-6kkiw0`.

## What is there

**Activity.** `ActivityPage` reads `getNotifications` (50 a page) and `ActivityView` draws each as one link with a `···` menu beside it that holds "Mute this build" (CS-11). Why the row is there is a third line on the row. A post's row has no menu.

**Levels.** `watches` and `post_follows` hold them; `shouldNotify` (`lib/watch/watches.ts`) is the rule, and nothing calls it. The database tells a comment to the builder and the person answered only, whatever they watch.

**Read points.** `thread_reads` for a build's threads, `post_follows.last_read_at` for a post's. Home's Your threads and a step's count row read them. A step's thread moves its point when an address names a comment in it; `#comments`, a session's and a part's do not. Activity and the bell count `notifications.is_read` alone.

**New builds.** `rc_notify_build_visible` tells every follower. There is no choice per person.

**Library changes.** `libraryChanges` lists edits, rebuilds and comments of saved pieces over 14 days. The two versions are compared under it.

**Changed since.** `ChangedSince` (`pieceParts.tsx`) is a comment's line. A post's attachment is drawn from the live step with nothing said; a step copied into a draft names its source in `source_ref` and says nothing when that changes.

**Comments.** Read once, 50 at a time. A posted one is put in the cache. One by someone else shows on the next visit.

## F0

| Item | Choice | Host |
|---|---|---|
| H12 Library changes | 2, the list there is | Library's changes |
| H13 the bell | 4, More's round button | `ProfileHead`'s actions, before Follow |
| H14 reason and Mute | 3, menu item | the row's `···` menu |
| H15 one read point | 1, nothing drawn | every "new" there is |
| H23 changed since | 4, `ChangedSince` | under a post's attachment; Details' head line |
| H29 levels | 1, nothing drawn | the database's triggers |
| H30 a comment arrives | 4, the comment and Home's pill | the comments section |

## Assumptions

- **The bell is its own private table**, `follow_notices`. `follows` can be read by anyone, so a column there would show who asked to hear about whom.
- **Pressing the bell on someone not followed follows them too**, because a new build is told to followers. Unfollowing takes the bell with it.
- **A post's attachment has no copy of what it was**, so it is compared by time: the step's version (`updated_at`, SV-19) against when it was posted.
- **A copied step is compared by time as well**: its words are the builder's to change, so the words differ from the source from the first edit. A rebuild's own source is CN-02's to tell, and is left out.
- **A muted post thread that is unmuted** goes back to the level its reason starts at.
- **A comment that arrives with older pages still to read** is left for Show more comments: it belongs after comments the page does not have yet.
- **Opening** means an address that names the thread, or a step's count row. Scrolling to the comments moves nothing (Decision 8).

## Plan

- Part 0: this file, the "before" pictures.
- Part 1 (H12): edits, removals and lost access only -> verified by: `libraryChanges.test.ts`, `LibraryView.test.tsx`.
- Part 2 (H23): the line on a post's attachment and on a copied step -> verified by: `postCardModel.codeStep.test.ts`, `copyChanges.test.ts`.
- Part 3 (H29, and the SQL for H13, H15, H30): the migration -> verified by: `cn09Migration.test.ts`, and a run on a scratch PostgreSQL 16.
- Part 4 (H14): the menu's reason and Mute this thread -> verified by: `ActivityMute.test.tsx`, `threads.test.ts`.
- Part 5 (H13): the bell -> verified by: `ux10.p11.test.tsx`, `newBuildNotices.test.ts`.
- Part 6 (H15, H30): one read point, a comment in place -> verified by: `Comments.test.tsx`, `threads.test.ts`.
- Part 7: dev page states, films, the F table.

## Fit

Pictures and measures: `cn-09/`. Sample data, at 1440, 1180, 900 and 390 in both themes. `post` and `copied` are the post page and the composer's Details; `activity-menu` is a row's menu open.

| Addition | F0 | Host | Spacing token | Type step | Host height before / after (1440) | F0 to F8 |
|---|---|---|---|---|---|---|
| H12 Library changes | 2, the list | Library's changes | none added | none added | 1656 / 1656 (390: 2452 / 2396, one row fewer) | holds |
| H13 the bell | 4, More's round button | `ProfileHead`'s actions | gap 8 (the row's) | the icon, 18 | 44 / 44 | holds; the row is one button wider |
| H14 the reason | 3, the menu's label | the row's menu | the label's | 13/500 (the menu's label) | 900 / 900; the row loses its reason line | holds |
| H14 Mute this thread | 3, menu item | the row's menu | the item's | the item's | menu only | holds |
| H23 on a post | 4, `ChangedSince` | under the attachment | the card's 8 | 13/400, text-2 | 1018 / 1043 | holds |
| H23 on a copied step | 4, `ChangedSince` | Details' head, under its line | none added | 13/400, text-2 | 1482 / 1482 | holds; two lines in the 300 px column |
| H30 a comment arrives | 4, the comment | the comments section | the list's | the comment's | 2897 / 3002, the comment | holds |
| H30 waiting | 4, Home's pill | between the box and the list | the pill's | 13/500 | only while comments wait | holds |
| H15, H29 | 1, nothing drawn | | | | | holds |

What `fit.cjs` flags, and why it stands: `moved` on the profile is the actions row, which begins one button (40 px, 52 on a phone) further left. Nothing else moves.

The words of an Activity row now stop short of its `···` menu. At 390 a long title ran under it before.
