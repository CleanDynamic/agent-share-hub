# PV-00 picture viewer foundation

## Done

- **Part 0:** `design/audits/pv/pv-00-before.md`: the viewer today, every place a picture can be pressed and what it does, what a build page knows that the viewer will need (with paths and lines), what a feed card knows and the read that loads a build (`getBuildBySlug`, `getThreadMedia`, `getMediaForBuild`).
- **Part 1:** `src/components/post/media/viewerRecipe.ts`: every measure in the reference README (phone, desktop, timings, swipe), no colour. `MediaViewer` now reads its round size and swipe distances from it.
- **Part 2:** `e2e/picture-viewer/film-phone.spec.ts` and `film-desktop.spec.ts`, with `shared.ts`: they press a picture, swipe or press next, open the caption, use the Map and close, on the real viewer, taking frames into `design/audits/pv/films/phone/` and `desktop/`. They reuse `e2e/build-page/build.ts`, `e2e/a11y/fakeDb` and `e2e/build-page/storage`. Each skips with "Waits for PV-02 ..." / "Waits for PV-04 ..." until its prompt sets `PHONE_VIEWER_READY` / `DESKTOP_VIEWER_READY`.
- **Part 3:** `?viewer=phone|desktop&at=<index>` (`viewerDevOf`, `src/components/post/media/viewerDev.ts`), read by `PostGroup` in development builds only. It works on the BP fixture page `/b2/iht-desk-calculator` and on its dev kit entry `/dev/kit/pages/connected?shot=page&build=iht`. The request carries the layout as `data-viewer-layout` for PV-02 and PV-04.

## Differences from the prompt

- Main was at `ff3323f`, not `a4b435f`. Nothing the prompt names had moved.
- The work is on the session branch `claude/eloquent-mccarthy-6wtrk4`, not `pv-00-foundation`, with PV-01 on top of it. No pull request was opened by this session.
- The walks' selectors for parts not drawn yet (`[data-viewer-current]` with `data-viewer-item`, `[data-viewer-caption]`) are named in `e2e/picture-viewer/shared.ts`. PV-02 and PV-04 draw them or change the selectors there.
- The `at` index counts the build's items. Until PV-02 and PV-04, an index on the Map opens the last picture (see PV-01).

## Questions

- Should the walks' `READY` switches become a check for the drawn layout (`data-viewer-layout`) instead of a constant that PV-02 and PV-04 change?

## Dead code seen

- `GalleryCard.tsx:288` onwards: the grid layout marked "UNUSED SINCE PT-04".

## Checks run

- `npm test`: 956 files pass and 13 fail (958 and 13 with PV-01). The same 13 fail on `ff3323f` (checked in a clean checkout): CompletenessPanel, Inspector, RebuildSection, sessionNumbers, readRpcs, typeSize, readerSessions, TileOptions, wholeTile, gallery, ux10Migration, ux15Export, sitemap.
- `npx tsc -p tsconfig.app.json --noEmit`: clean.
- `npm run lint`: 802 errors on main and on the branch. No new error. New warnings are listed in the PV-01 report.
- `npx playwright test e2e/picture-viewer --list`: both walks listed. A run skips both with their message.

## Pictures

None: PV-00 changes nothing a reader sees.
