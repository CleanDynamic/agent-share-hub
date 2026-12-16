# PV-00 before: the picture viewer foundation

Main at `ff3323f` (16 December 2026), not `a4b435f`: the CM series merged since. Every path and line below is from `ff3323f`.

## Assumptions

### The viewer today

- `src/components/post/media/MediaViewer.tsx`
  - `ViewerItem` (l. 29): `{ attrs: PostMediaAttrs; media: GalleryMedia | undefined }`. No caption, no step, no Map.
  - `ViewerRequest` (l. 34): `{ items, index, srcByPath, returnTo }`. The items are whatever the caller passes: today one grid's pictures.
  - How a press opens it: `MediaViewerProvider` (l. 49) holds the request in state and draws `MediaViewer`; `useMediaViewer()` (l. 45) gives the open function, or null outside a provider. A caller with null draws no open button.
  - Swipe (l. 139-150): pointer down/up on the body; sideways past 50 moves, down past 80 closes. No drag follow, no snap.
  - Keyboard (l. 130-138): Left and Right move; Esc closes through Radix Dialog.
  - Focus: Radix `Dialog` traps it; `onCloseAutoFocus` (l. 102) sends it back to `returnTo`, the pressed tile's button.
  - Body is keyed on `request.index` (l. 108), so a new request restarts the body. Title "Pictures" is visually hidden (l. 153).
  - Close (l. 162), counter "2 / 4" (l. 172), previous and next (l. 177-178, hidden at the ends), ALT badge bottom left (l. 179) opening `AltSheet`.
- `src/components/post/media/shade.ts`: `PICTURE_SHADE` (l. 9), `PICTURE_INK` (l. 11), `VIEWER_SCRIM` (l. 13). The only file allowed raw colours (`lookRules.test.ts`).
- `PostMediaGrid.tsx`: the `data-open-viewer` button (l. 311-320) covers each `ReaderTile` only when `onOpen` is given, which is only when `useMediaViewer()` is not null (l. 180, 218, 244). Items are built at l. 184 from the grid's own pictures only.

### Every place a picture can be pressed

| Place | Path | Today |
| --- | --- | --- |
| `PostGroup`, the build page | `src/pages/site/build/PostGroup.tsx:90` | Opens the viewer: its own `MediaViewerProvider` around `PostThread`. Each grid opens only its own pictures |
| `FeedPost` with `preview` | `src/components/gallery/FeedPost.tsx:291` | Opens the viewer (composer's Preview) |
| `FeedPost` without `preview` | `src/components/gallery/FeedPost.tsx:182, 287` | Links to the build: no provider, so no open button; a press goes through the overlay link to `/b2/<slug>` |
| `RebuildPost` | `src/pages/site/home/RebuildPost.tsx:97` | Neither: `PostThread` with no provider, so the pictures are not buttons; the title line links to the build (l. 117) |
| `PostCard` (topics) | `src/components/post/PostCard.tsx:129-140` (`PicturesBlock`) | Opens the viewer: its own provider; a topic's pictures, not a build's |
| `AttachmentStrip` | `src/components/build/AttachmentStrip.tsx:140-195` | Opens the viewer with the strip's pictures (its own provider where the page has none) |
| `ProfileFeed` | `src/pages/site/profile/ProfileFeed.tsx:178` | `FeedPost`: links to the build |
| `ProfilePhone` | `src/pages/site/profile/ProfilePhone.tsx:203` | `FeedPost phoneFeed`: links to the build |
| `HomeView` | `src/pages/site/home/HomeView.tsx:474` | `FeedPost`: links to the build. Rebuilds: `RebuildPost` (neither) |
| `PhoneHome` | `src/pages/site/home/PhoneHome.tsx:174` | `FeedPost`: links to the build |
| `LibraryView` | `src/pages/site/library/LibraryView.tsx:523` | `PostCard compact`: a topic's pictures open the viewer (`PicturesBlock`) |
| OpenBuilds pages | `src/pages/site/openbuilds/OpenBuildsFeedView.tsx`, `PostView.tsx`, `PostReplies.tsx` | Through `PostCard`: a topic's pictures open the viewer |
| `GalleryCard` | `src/components/gallery/GalleryCard.tsx:154` (feed layout delegates to `FeedPost`); grid layout l. 187+ | Links to the build |

### What a build page knows that the viewer will need

- **The post document**: `build.post_doc`, read by `threadOf(build, threadMedia)` (`src/lib/build/thread.ts:741`) in `BuildPage.tsx:519-522`, cut into posts by `splitThread` (`thread.ts:304`). Drawn by `PostThread` (`src/components/post/PostThread.tsx`) and `PostBody` (`src/components/post/PostBody.tsx:298`), which reads each post through `toGrids` (`thread.ts:362`) so every post's pictures are one `postMediaGrid`, its last block.
- **The media and their signed sources**: `getThreadMedia` (`thread.ts:750`) via `BuildPage.tsx:408`, kept as `threadById` (l. 525) and `srcByPath` (l. 888, `useSignedMedia`). Both reach `PostGroup` as `BuildThreadView.mediaById` and `.srcByPath` (`buildModel.ts:151-163`).
- **The step lines** ("From step n"): `StepLine` in `PostBody.tsx:259-293`, from the grid's `attrs.step` (`"node:<id>"`, `gridStepOf`, `thread.ts:334`) and `linkedStep` + `GRID_LINKS_COPY.from` (`src/lib/build/gridSteps.ts:15, 35`), drawn only inside a `PostRefsProvider` (the build page's `refs`, `BuildPage.tsx:1228`).
- **The build head line** ("8 sessions · …"): `view.counts` from `buildCounts(steps)` (`src/lib/build/readerSteps.ts:1062`), set in `readerViewOf` (`src/pages/site/build/readerView.ts:31`), drawn as `steps-meta` in `BuildSteps.tsx:993`.
- **The counts**: comments and likes from `useEngagement` (`BuildPage.tsx:894`, `engagementFor`, `src/hooks/useEngagement.ts`) as `BuildThreadView.engagement.counts`; rebuilds from `build.rebuild_count` (`BuildPage.tsx:1226`).
- **`useSaveAndShare`**: `src/components/social/useSaveAndShare.ts:23`, `(build: { id, slug, title }, saved)`, used in `BuildView.tsx:591` and `PhoneBuild.tsx:205`.
- **`Comments`**: `src/components/social/Comments.tsx:133`, `({ build: { id, slug }, builderId, pieces, request, onCommentGone })`, drawn in `BuildPage.tsx:1318` inside `CommentsPanel`.
- **The Map**: `MomentMap` (`src/pages/site/build/MomentMap.tsx:157`, props l. 68: `view`, `phone`, `onRead`, `onPick`, `clickReads`) and `ReaderMap` (`ReaderMap.tsx:46`), both lazy in `BuildSteps.tsx:220-222` and drawn at l. 1046-1048. Start and Expand all (`EXPAND_ALL_COPY`, l. 580) are in the Map card's bar. Both need the reader view (`readerViewOf`, `BuildPage.tsx:641`); the Map is offered when `mapAvailable` (`readerView.ts:37`: two or more shown sessions and the maker shows it).

### What a feed card knows

- `FeedPost` has the build row (with `post_doc`), the first post's media (`mediaById`, `srcAll`) and, when opened, the rest through `useThreadRest` (`FeedPost.tsx:162`). It has no tree, no reader view, no comments and no step lookup (`PostRefsProvider`), so it cannot draw step lines or the Map.
- To show a build's pictures and Map it would load what the build page loads: `getBuildBySlug(slug)` (`src/lib/build`, read in `BuildPage.tsx:383-388`, query key `["build", "getBuildBySlug", slug]`), then `getThreadMedia(buildId)` (`BuildPage.tsx:408`) and `getMediaForBuild(buildId)` (l. 400) for the Map's files. That is PV-06's.

### Other facts

- The composer's easing is `STANDARD` (`src/lib/theme/motion.ts:158`); `BASE` is 200 (l. 57). `prefersReducedMotion()` is the reduced-motion test.
- The BP series films its states on the real page, `/b2/iht-desk-calculator`, with `e2e/build-page/build.ts`, `e2e/a11y/fakeDb` and `e2e/build-page/storage`, and draws the same build on its dev kit entry, `/dev/kit/pages/connected?shot=page&build=iht` (`src/dev/fixtures/iht.ts`, `ConnectedDemo.tsx:221`). Both draw the post through `PostGroup` (`ConnectedDemo.tsx:389`), so Part 3's switch goes in `PostGroup`, development builds only, and works on both.
- The reference walks import `./a11y/fakeDb` from `e2e/` and load a prototype from `/home/claude/xv/`; under `e2e/picture-viewer/` they import `../a11y/fakeDb` and drive the real viewer.

## Plan

- Part 0: this file -> verified by: read against the code at the lines given.
- Part 1: `src/components/post/media/viewerRecipe.ts`, every measure in the reference README as named constants, no colour -> verified by: `viewerRecipe.test.ts` (values match the README; no colour in the file) and `lookRules.test.ts`.
- Part 2: `e2e/picture-viewer/film-phone.spec.ts` and `film-desktop.spec.ts` driving the real viewer, frames into `design/audits/pv/films/`, skipped with a message until PV-02 / PV-04 -> verified by: `npx playwright test e2e/picture-viewer --list` and a run that skips.
- Part 3: `?viewer=phone|desktop&at=<index>` on the build page and its dev kit entry, in development builds: `viewerDevOf` (pure) and `PostGroup` opens the viewer on the item -> verified by: `viewerDev.test.ts` and a `PostGroup` test.
