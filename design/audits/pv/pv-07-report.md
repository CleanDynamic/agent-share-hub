# PV-07 picture viewer cleanup

## Done

- **Words.** `src/components/post/media/viewerCopy.ts` holds `VIEWER_COPY` (the title, Close, Previous and Next picture, Actions, each action and its Unlike/Unsave, the comment box, both caption names, Image description, the Map's and the panel's label, the nouns counts are read with), `viewerCounter` ("2 / 5") and `actionName` ("Comment, 3 comments", just "Comment" at 0). `PHONE_VIEWER_COPY` and `DESKTOP_VIEWER_COPY` are now the same object. Checked in `pv07.words.test.tsx`: no Comment button beside the desktop comments, no byline on the phone, the dialog titled, and no screen that says the build's title and its head line together (the viewer never draws the title).
- **Cleanup.** Removed: the old grid-only request type `ViewerRequest` and `drawnRequest`; the old left-and-right `Body` of `MediaViewer` (its Close, counter, arrows, ALT badge, sideways swipe and Escape, now in both layouts); `RoundButton`; the old `VIEWER_COPY` object (and its second copy of the title); the old scrim background of the dialog; `MediaViewerProvider`'s second state. Moved: the grid request of `PostMediaGrid` and `AttachmentStrip` is `requestOfPictures`.
- **Films.** `design/audits/pv/films/phone.mp4` and `desktop.mp4`, 30 fps, H.264 `-preset veryfast`, recorded by the walks (`PV_FILM_DIR=<dir> npx playwright test e2e/picture-viewer`; `finishFilm` in `shared.ts` encodes them). The frames are in `films/phone/` and `films/desktop/`. New walk `widths-phone.spec.ts`: 390 in both themes, to `films/widths/390-*`.

## Differences from the prompt

- Branch `claude/serene-einstein-uf4i9g`; no pull request.
- Playwright ran with `PW_CHROMIUM_PATH` pointing at the installed headless shell and a Vite server started by hand on 127.0.0.1 (the sandbox cannot bind IPv6, which the config's server does).

### Films against the reference films

| | Reference | Now |
| --- | --- | --- |
| Phone size | 780 × 1688 (a 2× capture) | 390 × 844, scale 1 |
| Phone length | 27.6 s | 15.8 s |
| Desktop size | 1440 × 900 | 1440 × 900 |
| Desktop length | 30.2 s | 17.4 s |

The walks run without the reference's human pauses, so they are shorter. Seen in the opening frames against `pictures/`:

- **The backdrop** is the translucent `VIEWER_SCRIM` (0.92), so the page shows faintly behind the picture, on the phone as on desktop (PV-04 chose this). The reference is solid black.
- **Counts on the phone's pills.** The reference shows "3" on Comment; the walk's fake database has no engagement read, so the counts are 0 and are not drawn. The accessible names are tested with counts in `pv07.words.test.tsx`.
- **The phone caption** is cut at three lines but without the ellipsis the reference draws ("Coutts in…"): `-webkit-line-clamp` on a box of paragraphs does not draw it in this Chromium. Not changed here.
- The desktop and phone Map frames were not compared by eye; the walks assert the Map is the last item and that scroll, Expand all, tile selection and the step window work.

## Questions

- Should the backdrop go solid black on the phone, as the reference has it?

## Dead code seen

- `viewerDev.ts` `?viewer=` is development only and still used by the walks' dev links; nothing else new.

## Checks run

`npm test`: the same 13 files as before fail, nothing new. `npx tsc -p tsconfig.app.json --noEmit` clean. `npm run lint`: 802 errors as on main. `npx playwright test e2e/picture-viewer`: 8 passed (both films; the desktop viewer at 1440 and 1180 in dusk and noon; the phone viewer at 390 in dusk and noon).
