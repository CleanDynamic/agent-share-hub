# LC-06: the result, sessions and parts

Look at `b3-result` and `b1b-steps`. Pull request title: **LC-06 result and sessions without repeats**. Branch `lc-06-result-and-sessions`.

## Part 1: the result

The result (`ResultFrame.tsx`, `graph.ts` result words):

- The header is "Result · <kind>".
- The title is the result itself (the URL, file or table name), once.
- The footer is "From Step 9" on the left and the action on the right ("Open site", from LC-01).
- The inner link row that repeated the URL and the kind goes.
- On the post above the steps, "From step 9 Deploy" becomes "From Step 9 · Deploy" (R3).

## Part 2: sessions and parts

- "Length: 3 messages" becomes "3 messages" (LC-01).
- **Session rows.** If a part or the page already gives the harness and model for every session in it, the session row doesn't repeat them. Today each session says its own; a mixed build keeps them per session (R2).
- **Single step (Decision 5).** A one-step session with the same title shows it once, on the session.
- **Part counts.** A part's "2 sessions" count stays. The jump bar's chips above the list (Part 1 · Design, 1 Brand brief …) stay, as navigation.

## Part 3: compare and check

Film `b3-result`, `b1b-steps` and `p1-map` into `design/audits/lc/lc-06/` beside the reference. Tests: the result's URL appears once in the result frame, and a one-step session with a matching title renders that title once.
