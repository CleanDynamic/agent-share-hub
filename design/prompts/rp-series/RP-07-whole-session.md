# RP-07: a whole session in the viewer

Branch `rp-07-whole-session`. Pull request title: **RP-07 a whole session in the viewer, every step open in one scroll**.

Pictures `21` to `24`. Reference README, Decisions 15 and 16. Code to start from: `source/rp/session.tsx`.

## Part 1: the reader

A dialog in the step viewer's frame, given a build and a session's key.

- **The bar stays:** Close, "Session 3 of 8", under it "Step 4 · 1 of 3", then Previous session and Next session.
- **The column:** the session's mark and title and "Claude Code · Opus 5.5 · 3 steps", once, then the session's own step tiles (`PieceView`), all open (`StepsFullContext`), on a 760 measure.
- **The end:** "End of session", Previous session and Next session. After the last session, Result.
- **Phone:** scrolling only scrolls. No pull closes it or changes session, from the top or from the end. Phone Back closes it. Code and tables scroll sideways inside themselves.
- "Step 4 · 1 of 3" follows the scroll. At the very end it is the last step, however short that step is.

## Part 2: moving about

- Pressing "Step 4 · 1 of 3" lists the steps by number and title, the current one marked. Choosing one scrolls to it. Over 20 steps, a search box.
- Next session starts at its top. Going back returns to where you were.
- Esc closes the list first, then the reader. Focus returns to what opened it.

## Part 3: long content

Prompts, responses, plans and checks in full. Code and output up to 200 lines in full; longer, the first 40 and last 20 with "4,940 lines folded here" and Show all. A dataset shows its sample. Video and audio show a still and never start on their own. "Not recorded", "Secrets removed" and the rest say what the tiles say today.

The step asked for draws first, then its neighbours, then the rest. Every picture holds its space. **Nothing above the reading place changes height**, or the scroll is put right in the same frame.

## Part 4: the session's own row

Foot of the phone, and the panel from 768: "Session 3 · The engine", then Comment, Repost (when live), Copy and Save, all for the session, and its comments. From 768 the comment box is already open, so the panel's row has no Comment. The panel doesn't change as you scroll.

## Part 5: ways in

- "Open session" in the session's menu on the build page.
- The session card in a post, and a step's title on it, which opens at that step.
- `/b2/<slug>#session-<key>` keeps opening the build page at the session. The reader has no address of its own.

## Checks

- Sessions of 1, 3 and 80 steps; one with a 5,000 line output, one with six pictures. Record the scroll at 390 on a slow connection: nothing jumps.
- `reduced motion`: choosing a step jumps, with no glide.
- Playwright: `21`, `22` and `24` at both sizes; a hard pull at each end on the phone does nothing.
- Read aloud: a dialog named for the session, each step a region named "Step 4, Write the engine from the rules table".
