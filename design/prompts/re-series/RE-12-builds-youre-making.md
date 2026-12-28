# RE-12: builds you're making

Branch `re-12-builds-youre-making`. Pull request title: **RE-12 builds you're making: a private list of its own**.

The target is `09-builds-youre-making.jpg`.

## Part 0: plan

Read `LibraryPage.tsx`, `LibraryView.tsx`, `libraryModel.ts`, `saved_items` (its snapshots and its owner-only policies), and `fork.ts`. Note what a step's snapshot keeps and what it costs in bytes. Picture Library at 1440, 1180, 900 and 390, in both themes, full and empty.

## Part 1: what is kept

Two private tables, for Miles:

- `makings`: whose, which build (kept as null if the build goes), its title and builder's handle as they were, what they are making (whole build, part or session), where (harness, chat or this page), what they want changed, the step they are on, `making`, `finished` or `put_away`, and when last worked on;
- `making_steps`: for each step reached, a **copy of the step as it was when they started**, what was changed in it, whether it is done, and for a Check what they saw and who says so (`you`, `your_ai`).

The copy is taken once, at the start, by the database and never by the browser. It is what someone made their thing from, so it stays when the builder edits. If the builder deletes the build, or it is hidden, the steps already reached stay for this person and the rest can't be fetched: say so plainly.

- Owner-only for every command. No count, name or trace of it reaches the builder or anyone else, by any function. Test it signed in as the builder.
- A connected tool writes through functions that check the owner, the switch and `connector_blocked()`. Making a build is under **Compose drafts** for the tool that started it; another tool needs **Read your Sources**, and is logged.
- Included in `export-my-data` and account deletion. At most 50 being made at once.
- Values are redacted before they are kept. A key is only ever "set up on your computer".

`makingLive()` until it is applied: no list, no button.

## Part 2: the list

In Library, above what is saved, or as its first kind: whichever Library's own layout does better. Say which and why.

- Heading: **3 builds you're making**. Under it, "Only you can see these."
- A row: the build, "by @amara · Claude Code · Today 11:42", "Step 8 of 15", and **Carry on**. Finished ones say Finished, and offer **Post your version** (RE-15).
- The selected one's side panel: what is next, **3 things you changed**, **7 steps done** with each Check's outcome in words, and Put away.
- Carry on opens the menu from RE-13, at the step they are on.
- "Amara changed this build since you started", when its time of last edit says so. A link to look, and nothing changes by itself.

Nobody making anything: the section isn't there. No empty state, no invitation.

At 390 it is a list, and a row opens its panel as a page.

## Part 3: tests

Start, carry on, finish and put away. The builder edits step 4 after the start: the copy doesn't change. The builder deletes the build. The builder, a stranger and a revoked tool see nothing. Two tools write one step. Every width and theme, beside Part 0.
