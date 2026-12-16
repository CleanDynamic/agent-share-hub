# ST-05: words, cleanup and the films

Branch `st-05-cleanup`. Pull request title: **ST-05 step viewer cleanup**.

## Part 1: words

Every string is in `STEP_VIEWER_COPY` or its neighbours:
- Sent with it, Made, Made by, Used in;
- "Step n of N";
- "End of the build · n steps";
- the counter and End;
- the sheet's heading facts;
- "Comment on Step n";
- each action's accessible name with its count ("Suggest an edit, 1 suggestion");
- the dialog title.

Check that no label repeats:
- the title is not repeated inside the card;
- there is no Comment button on desktop;
- there is no byline on either layout.

## Part 2: cleanup

Remove the reader paths that opened `FullPromptWindow` and `PartWindow` from a press, once nothing calls them. Keep everything maker mode uses. List what you removed.

## Part 3: the films

Run the walk in full at both sizes. Encode the films as `design/audits/st/films/phone.mp4` and `desktop.mp4`: 30 frames a second, H.264 `-preset veryfast`. Put them beside `design/reference/step-viewer/`'s two films in the report, with every difference listed.

## Checks

`npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`, and the walk at 390 and 1440 in both themes.
