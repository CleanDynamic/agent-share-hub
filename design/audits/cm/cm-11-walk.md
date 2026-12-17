# CM-11 Part 3: the walk

The ten steps of the walk were taken on the real screens at 1440, 1180, 900 and 390, in the CM-00 world with CM-10 on: p1 started by the reader, b1 theirs, r4 a suggested edit, runners set, and Apps and coding's space information filled in.

To take them again:

```
CM_FRAMES=1 CM_OVERLAY=0 npx playwright test e2e/community/frames.spec.ts -g "the walk" --trace off
```

`CM_WIDTHS=1440` limits the run to one width. The frames are written to `test-results/community/walk/<step>-<width>.png`. Five of them are kept in `cm-11-walk/`.

| Step | Reference | What the screen does now |
| --- | --- | --- |
| 01 landing | 01-proposed-landing | My spaces / All posts, Start a post, Requests for help, the new head line. The right column (Your threads, Waiting for a first reply) needs CM-09's migration, so it stays off. |
| 02 start a post | 02-proposed-start-a-post | Matches: four kinds, a title, the kind's questions, "Posting to All posts". |
| 03 post | 03-proposed-post | Matches after this part: the side panel shows the space's information under Run by. The breadcrumb names the space only, not "Ask for help · space", and Joined is a button where the reference has About this space and Leave links. Both are listed. |
| 04 shared work | 04-proposed-shared-work | Matches. |
| 05 reply | 05-proposed-reply | Matches. |
| 06 mark answered | 06-proposed-mark-answered | Matches. |
| 07 compare | 07-proposed-compare | Matches. |
| 08 ask for help | 08-proposed-ask-for-help | "Ask for help with this piece" is in the step menu and opens Start a post with Ask for help chosen. |
| 09 space | 09-proposed-space | Matches: Posts, Shared work and About, Run by, and Start a post. |
| 10 find spaces | 10-proposed-find-spaces | Matches, except: no count of spaces (on purpose, since nothing ranks), the footer Propose a space is primary where the reference has it secondary, and the search field has no icon. All are listed. |
