# PV-07: words, cleanup and the films

Branch `pv-07-cleanup`. Pull request title: **PV-07 picture viewer cleanup**.

## Part 1: words

Every string is in `VIEWER_COPY` or its neighbours:
- the accessible names of each action, with the count ("Comment, 3 comments");
- the caption button's names;
- the counter;
- the dialog title.

Check the viewer has no repeated label:
- on desktop, no Comment button beside the comments;
- on the phone, no byline;
- nowhere, the build's title and the head line together.

## Part 2: cleanup

- Remove the old grid-only request once nothing calls it.
- Remove the old left-and-right body of `MediaViewer` once both layouts replace it.
- List what you removed.

## Part 3: the films

Run both walks in full. Encode them as `design/audits/pv/films/phone.mp4` and `desktop.mp4`, 30 frames a second, H.264 `-preset veryfast`. Put them beside `design/reference/picture-viewer/`'s two films in the report, with every difference listed.

## Checks

`npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`, and both walks at 390 and 1440 in both themes.
