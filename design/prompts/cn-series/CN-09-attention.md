# CN-09: Activity, Library, read points, live comments

Look at `page/activity-*`, `page/library-*`, `page/comments-*` and `page/profile-*`. Pull request title: **CN-09 each page tells its own news**. Branch `cn-09-attention`.

## Part 0

Plan file `design/audits/cn/cn-09-before.md`. Record:

- `ActivityView` rows and kinds;
- `LibraryPage`'s changes read and the dev page's compare;
- the profile actions;
- `Comments.tsx`;
- realtime in `useDocumentComments.ts`.

## Additions

**H14. Why a row came (F0 choice 3).**
- What it shows: each Activity row's menu names its reason ("You commented here", "You watch this build", "You were mentioned") and offers Mute this thread.
- Nothing is added to the row itself.

**H13. Opt-in new-build notices (F0 choice 4).**
- What it adds: a bell icon button before Follow, cloned from the "More" icon button. Its accessible name is "Notify me of new builds".
- What it does: `published` notices go only to followers who switched it on.

**H12. Library changes.**
- What it shows: changes come only from edits, removals and lost access to saved pieces, and the dev page's saved and current compare goes live.
- What leaves: rebuilt and commented rows.
- Host: the existing section; its count and its line update. At zero, it is left out.

**H23.** Extend "Changed since this comment" to post attachments and draft copies.

**H15.** Every "new" (Home's threads, the step's count row, OpenBuilds, Activity) reads `thread_reads`. Opening a thread anywhere clears it everywhere.

**H30. Live comments.**
- What it does: a new comment appears in its place with its time reading "just now". If you are typing, it waits and is announced by the list's existing "new since you looked" pill.
- No new motion.

**H29.** Watch levels from CN-03's menu apply to comments, suggestions and mentions through `shouldNotify`.

## Fit

Film:

- Activity;
- Library with edits;
- a profile with the bell;
- comments receiving one.

Report the F table.
