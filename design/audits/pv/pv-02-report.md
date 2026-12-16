# PV-02 the picture viewer on the phone

## Done

- **Frame.** Below 768 (or `?viewer=phone` in development) a build's request draws `PhoneViewer.tsx`: the scrim, the round Close at 16, 16, and a vertical track of the build's items, one screen each. Pictures are contained and centred on the whole screen (72 room top and bottom) with the ALT badge 8 in from the picture's top left. The track follows the finger, snaps one item per swipe and settles in `STANDARD`. ArrowDown and ArrowUp move.
- **Bottom block,** 20 in from each side, from the bottom up: the comment box, the pill row (Comment, Rebuild and Like share the width with their counts, a zero not drawn; Save and Share are 40 rounds), the step line (the post's own `StepLine`) and the caption drawn by the post's renderer (`PostBody`, 16 on 22 at 600) at three lines with an ellipsis. No byline. Where the picture reaches under the block it sits on `PICTURE_SHADE` to the bottom edge.
- **Caption.** `role="button"` with `aria-expanded`; tap or Enter opens it upwards over the shade, easing the height; a tall caption scrolls inside, at most half the screen; moving to another item closes it.
- **Open, end, close.** The picture grows from its place on the page (a FLIP with the Web Animations API, none under reduced motion); past the last item the track gives at most 70 and settles; a swipe down from any item moves it down, fades the scrim, closes, and focus returns to the picture pressed.
- **Shared parts.** Like was inline in `EngagementRow`; it is now `useBuildLike`, which the row and the viewer both call. `StepLine` is exported from `PostBody` with an optional ink; `PostBody` takes an optional type scale.
- **Measures** are in `viewerRecipe.ts` (new: `dragStart`, `closeFade`, `closeScrimLeast`, `captionOpenMax`).

## Differences from the prompt

- **Comment box.** `Comments`' `Composer` is private and carries work attachments, so it cannot be drawn alone. The viewer's box is the same `TextBox` and Post, posting through the same four calls (`addComment`, `appendComment`, `updateEngagement`, `bumpPartCount`). Signed out, it is the sign-in link.
- **Counts on the fixture.** The fixture's engagement counts are not loaded (the fake database has no engagement read), so the pills show no counts in the walk's frames; the reference's 3 is a drawn number. The unit test draws counts from a given engagement.
- **Swipe down always closes,** as the prompt says, so there is no touch way back to the previous item; the keyboard's Up goes back.
- **Sentence.** A refused post says "Couldn't post that. Try again." (copy rule G3), not the comments section's "Something went wrong."
- **Branch.** As PV-00 and PV-01: this session's own branch, no pull request.
- **The PV-00 dev-link test** now expects the phone layout's `data-viewer-current`, since a phone request no longer draws a counter.

## Questions

- None open.

## Dead code seen

- None new.

## Checks run

- `npx vitest run` (run once, after PV-03): 13 files fail, the same 13 as on main (`readerSessions`, `typeSize`, `TileOptions`, `wholeTile`, `sitemap` and the rest of the list in the PV-01 report); nothing else. New: `pv02.phone.test.tsx` (9), all pass.
- `npx tsc -p tsconfig.app.json --noEmit`: clean.
- `npx eslint` on the changed files: 0 errors; warnings only the react-refresh kind the file already had.
- Playwright `e2e/picture-viewer/film-phone.spec.ts` (Chromium, 390 × 844, dark): passes; the walk is no longer skipped.
- `src/lib/theme/copyRules.test.ts`: passes.

## Pictures

Frames in `design/audits/pv/films/phone/`, beside the reference:

| Frame | Reference |
| --- | --- |
| `02-open.jpg` | `phone-3-open.jpg` |
| `03-caption-open.jpg` | `phone-4-caption-open.jpg` |
| `04-picture-2.jpg` | `phone-5-next-picture.jpg` |
| `08-end.jpg` | `phone-7-end.jpg` |

Light theme: `design/audits/pv/pv-02-phone-open-light.png`. Both at 390 × 844. The page shows faintly behind the scrim (`VIEWER_SCRIM` is 0.92); the reference's backdrop is plain black.
