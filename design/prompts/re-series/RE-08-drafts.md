# RE-08: start it, follow it and answer it on Drafts

Branch `re-08-drafts`. Pull request title: **RE-08 a breakdown on Drafts**.

## Part 0: plan

Read `DraftsView.tsx`, `HubSections.tsx`, `HubPanels.tsx`, `hubModel.ts` (`askRequest`, `askLinks`) and Manage. Picture Drafts today with the sample hub at 1440, 1180, 900 and 390, in both themes. Everything here is drawn on that real page with the parts it already has. The targets are `01-start-on-drafts.jpg` and `03-breakdown-on-drafts.jpg`.

## Part 1: starting

On Drafts, a button: **Make a build from something finished**. It opens the panel the hub already uses:

- **What did you make?** One line.
- **Where is it?** On this computer, In a repository, In a chat, Somewhere else.

Then what to do, for that answer:

- on a computer: the coding tools that are connected, and `/openbuilds make …` to copy. With none connected, a link to Connect;
- otherwise: Open in Claude, Open in ChatGPT and Copy, from `askLinks`. Both addresses fill the box without being documented by their makers, so Copy is always there. Test ChatGPT's before using it: `?q=` was reported in November 2026 to send at once for someone signed out, and `?prompt=` to only fill the box. The person should always be the one who sends.

The request names the project and asks the AI to start a breakdown. It holds nothing private, and goes in a link only because the builder pressed it.

## Part 2: following

While one is in progress, it is a row among the drafts: its title, the tool, "214 details · 6 questions", when it was last worked on. Opened, the panel shows:

- **6 questions**, first. Each with the AI's guess, and Yes, or a box for another answer. The AI finds the answers at its next pass, so a builder can do this from their phone while it reads;
- **214 details**, by subject, each with the step that holds it. Its words only. "Read from 2 files" opens the names;
- **9 open**, with why, in plain words;
- **What readers will see of yours:** agents, instructions, code, data and pictures, each with Keep back;
- Carry on in another tool, and Delete, with the date it goes by itself.

Counts are facts. No bar, percentage, score or tick. Updates arrive when the page is looked at, the way the hub's do; say in the plan which that is.

When the build is written, the row becomes the draft. The panel stays reachable from the composer until the build is posted.

## Part 3: before the migration

No button and no row until `breakdownLive()`. The request on Connect (RE-10) still works.

## Part 4: tests

Each answer to "Where is it?"; a question answered by Yes and by words, and read back by the tool; Keep back changes what is stored; another person sees none of it; an imported detail full of HTML shows as text; every width and both themes beside Part 0's pictures; the whole panel by keyboard and at 390.
