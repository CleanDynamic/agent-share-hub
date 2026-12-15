# CN-09: Activity, Library, read points, live comments

Activity's job is events about you. Library's job is what you chose to keep. Look at `page/activity-proposed.jpg`, `page/library-proposed.jpg` and `page/comments-proposed.jpg`. Pull request title: **CN-09 each page tells you its own news**. Branch `cn-09-attention`.

## Part 0

Plan file `design/audits/cn/cn-09-before.md`. Record:

- `ActivityView.tsx` rows and `activityModel.ts` kinds;
- `LibraryPage.tsx`'s changes read (it reuses Home's events), and the dev page's saved/current compare;
- the profile's follow controls;
- `Comments.tsx`;
- realtime in `useDocumentComments.ts`.

## Additions

**H14. Why a row is there.**
- What it is: each Activity row gets one reason at meta size under its line: You built this, You commented on this thread, You watch this build, You were mentioned. From CN-00 `watches`.
- A row's menu holds "Mute this thread".
- Host: `RowFrame`, under `Line`.
- Sits: the row's own gap; the row grows by one meta line only.

**H13. New-build notices are opt-in.**
- What it is: `published` notices go only to followers who rang the bell on that person's profile (Decision 5). The bell is an icon button, accessible name "Notify me of new builds".
- Host: the profile's action row, before Follow.
- Size: control height, the same as Message.

**H12. Library changes.**
- What it is: Library's changes come from edits, removals and lost access to saved pieces only. Rebuilt or commented rows leave it.
- The dev page's "Your saved version | Current version" compare goes live.
- The header reads "<n> changes · Since your last visit · <n> edited · <n> removed".
- Host: the existing changes section.
- Sits: unchanged recipe.
- Zero changes: draw nothing (F5).

**H23. Quoted and saved pieces say they changed.**
- What it is: extend the comment quote's existing "Changed since this comment" to post attachments and draft copies. Library already has the compare.

**H15. Read points on every page.**
- What it is: Home's "Your threads", OpenBuilds' unseen replies, the step chip "2 new comments" and Activity's unread all read `thread_reads`. Opening the thread anywhere clears it everywhere.

**H30. Comments arrive while you read.**
- What it is: a new comment appears in place with "just now" in the accent colour for one minute. Nothing moves while you type. If you are mid-reply, it waits as "1 new comment", which shows it when chosen.
- Host: the comment list.
- Sits: in its normal place, with normal gaps.
- No new motion.

**H29 in comments.**
- What it is: "Watching this thread", a link at meta size next to the comment count, which opens the watch menu.

## Fit

Film, beside the reference pages:

- Activity with each reason;
- Library with edits only;
- a profile with the bell on and off;
- comments receiving a new comment.

Check:

- Activity rows grow by one line exactly;
- Library's section closes up when a row goes.

Report the F table.
