# LC-06 before: the result, sessions and parts say each thing once

The session's branch is `claude/sweet-knuth-j628wb` (the README's name would be `lc-06-result-and-sessions`), from `main` with LC-00 to LC-05 merged.

## What was left after LC-01 to LC-05

LC-01 already changed the words: "Result · Deployed app", "From Step 9", "Open site", "3 messages". LC-04 already did Decision 5 on the List and the build page's map (`useTitleSaid`, `saidBySession(…, steps)`). What still repeated:

| Repeat | Drawn by | What already says it | Rule | LC-06 |
| --- | --- | --- | --- | --- |
| The link row "crumb-bakery.vercel.app · Deployed app" under the title "crumb-bakery.vercel.app" | `tileBodies.tsx` `ResultTileBody`, in `BuildList.tsx` `ResultCard` | the title (the address) and the eyebrow "Result · Deployed app" | R1 | The row is left out when the title is the result itself (`graph.ts` `resultTitleSaysIt`: its host, host and path or URL; a file's, table's or audio's name). The title is then the link to the site, so the address stays one click away. A title in the maker's own words keeps the row (R2). A file titled by its name keeps its kind and size |
| "From step 9 Deploy" under the post's picture | `PostBody.tsx` `StepLine`, `gridSteps.ts` `GRID_LINKS_COPY.from` | | R3 | "From Step 9 · Deploy" (`stepRefName`); the editor's "Linked to Step 9 · Deploy" says it the same way |
| A session's window: eyebrow "Session 4", title "Session 4 · Claude Code", place "Claude Code · 6 Oct 2026", chips "Claude Code · Sonnet 5.5 · 6 Oct · 4 comments", footer "4 comments" | `PartWindow.tsx` | the place line and the footer | R1 (LC-05 left it for LC-06) | The window is headed as a step's is: eyebrow "Session 4", title the session's own ("Build and deploy"), place "Claude Code · 6 Oct 2026" (`windowPlace.ts` `sessionWindowTitle`, `sessionWindowPlace`). The chips say the model alone. The comment count is said once, in the footer. An untitled session keeps "Session 4 · Claude Code" as its title and its place line then says the date alone |
| The footer's "From " | `BuildList.tsx` `ResultCard` | | every string in a `*_COPY` | `RESULT_CARD_COPY.from` |

Checked and left as asked:

- "3 messages" (LC-01).
- A one-step session with the step's title shows it once, on the session (LC-04, Decision 5): on the List, at every width, and on the build page's map. Tested again here.
- A part's "2 sessions" count, and the jump bar's chips (Part 1 · Design, 1 Brand brief …), stay as navigation.

## Not changed, and why

- **Session rows' harness and model.** Neither a part head nor the page gives the harness and model for its sessions anywhere today (the page says "4 sessions · 9 steps · 3–6 Oct"; a part says its name and its count). So every session row keeps its own (R2), and this fixture, with Claude in Session 2, is a mixed build anyway. I added no mechanism for it, because nothing would provide the fact.
- **`ResultFrame.tsx`.** The prompt names it, but it is the old part viewer's evidence frame (`BuildPage.tsx`), not the result on the build page. The build page's result is `BuildList.tsx` `ResultCard`, which is what changed.
- **The result's window** (`PartWindow.tsx` `ResultBody`) keeps its link row: in the window that row is the link to the site.
- **The phone's date said twice** (LC-00's inventory, "Phone layout"). At 390 the session head draws the date once, in the composer and on the build page, so nothing was taken out.

## Part 3 notes

Pictures in `design/audits/lc/lc-06/`, each at 1440, 1180, 900 and 390, Dusk and Exhibition:

- `b3-result`: parts, sessions and the result, beside `design/reference/language/pictures/b3-result-proposed.jpg`.
- `b1b-steps`: Steps 6 to 9, Expand all on, beside `b1b-steps-proposed.jpg`.
- `p1-map`: the build page's map, Sessions 2 and 3, beside `p1-map-proposed.jpg`.
- `post-from`: the post's "From Step 9 · Deploy".
- `part-session`: Session 4's window.

Differences from the Proposed pictures:

- `b1b-steps`: the result sits below the fold at 1440 because the scroll stops at Step 7 and the steps are drawn as LC-04 left them; the result is the same as in `b3-result`.
- `p1-map`: the "Used in Step 4" chips under Steps 2 and 3 are not there yet. They are the maps' outputs, LC-07's.
