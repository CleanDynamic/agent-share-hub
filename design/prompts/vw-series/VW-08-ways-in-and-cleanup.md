# VW-08: every way in, words, cleanup and the films

Branch `vw-08-cleanup`. Pull request title: **VW-08 viewers: ways in and cleanup**.

## Part 1: every way in

Each of these opens its viewer on the right item:
- a suggestion, from the comments or a step's count;
- an output: its chip, tile or attachment, and a comment's output;
- the Result and its link;
- a code tile;
- "Rebuilt from" and a rebuild count;
- a dataset, or a reference to one.

These work on every page where they appear:
- the build page;
- feed cards;
- profiles;
- OpenBuilds posts;
- Library.

Focus returns to what was pressed.

## Part 2: words

Every string is in a `*_COPY` object. Check:
- no panel repeats a label;
- every icon-only action has its name;
- the placeholders name where a comment goes.

## Part 3: cleanup

Remove each viewer's own panel code, and any older full-screen readers these replace, once nothing calls them. List what you removed.

## Part 4: the films

Run the walks in full at both sizes. Encode them as:
- `design/audits/vw/films/suggestions.mp4`;
- `design/audits/vw/films/five-viewers.mp4`;
- `design/audits/vw/films/panels.mp4`.

Use 30 frames a second, H.264 `-preset veryfast`. Put them beside the reference's films and pictures in the report, with every difference listed.

## Checks

`npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`, and the walks at 390 and 1440 in both themes.
