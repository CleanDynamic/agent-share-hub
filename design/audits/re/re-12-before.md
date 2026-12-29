# RE-12 Part 0: before builds you're making

29 December 2026. One migration, `20270120120000_re12_makings.sql`, for Miles to apply. Everything below works before it is.

Library was pictured full and empty at 1440, 1180, 900 and 390 in both themes. Full, it opens on the kinds, then the changes, then the list, with collections and the selected item beside them. Empty, it is one line and Browse builds. Nothing on it says what someone is part way through.

## Assumptions

| Question | Taken |
| --- | --- |
| Above what's saved, or the first kind | Above, on the page as it opens. The pills count what is saved, and none of this is. A kind would also hide it from someone who came back to carry on |
| What is copied, and when | Every step, at the start. A step they haven't been given is never shown once the build can't be opened, and is deleted when the build is. So a builder's edit half way changes nothing, and a deleted build leaves only the steps reached |
| Part, session, or something smaller | Whole build, part, session or one step. RE-13's piece menu needs a step and an agent, so `step` was added. A piece inside a step is made with its step |
| Step numbers | The page's own. The rule is written in SQL too, because the database takes the copy: both are held to `supabase/tests/re12-steps.json` |
| Finished | When no step is left. Making the build again after that starts another; before that it carries on the first |
| A Check's outcome from their AI and from them | Theirs stands, and an AI can't write over it |
| Post your version, before RE-15 | Opens the rebuild page, as Rebuild does |
| Deleting one | Put away only. It goes with the account |
| Counting Checks | "7 steps done" lists each in words. No count of how many were as expected: on this page that would read as a mark |

## What a copy keeps and costs

A step keeps its words, its note, its payload, what is inside it, what it uses and what came back from it. A piece an earlier step holds is only named. A dataset whose rows weren't posted has none. No picture or file is copied: they stay at the build's address.

Measured on a local PostgreSQL 16 with a build of 100 steps and 400 pieces: 531 KB for the hundred, about 5.3 KB a step. Starting takes 1.1 seconds, the list 7 ms.

## Plan

- Part 1: `makings`, `making_steps` and six functions; `src/lib/making/`; export; the read log -> verified by: `supabase/tests/re12-makings.sql`, `supabase/tests/local/re12-races.sh`, `stepRule.test.ts`, `text.test.ts`, `ux15Export.test.ts`
- Part 2: `MakingList.tsx`, `makingModel.ts`, `LibraryPage` -> verified by: `making.test.tsx`, and pictures at the same widths beside Part 0's
- Before the migration: `list_makings` isn't there, so no list is drawn -> verified by: `making.test.tsx`
