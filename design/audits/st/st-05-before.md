# ST-05 before: words, cleanup and the films

Written with ST-02's, ST-03's and ST-04's files.

## Assumptions

- **The strings** are in `STEP_VIEWER_COPY`, or in the COPY object of the part drawn (the window's bodies, the comments, the picture viewer's bar).
- **What can go.** The windows' reader modes are still called: a piece inside a step opens its window above the viewer, a session and a part open theirs, and a page given no `viewer` keeps them. Only a path nothing calls goes.

## Plan

- Part 1, words -> verified by: `stepViewer/st05.words.test.tsx`.
- Part 2, cleanup -> verified by: `npm test` and a search for callers.
- Part 3, the films -> verified by: `design/audits/st/films/phone.mp4` and `desktop.mp4`, beside the reference's.
