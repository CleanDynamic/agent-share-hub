# PV-00: foundation

Branch `pv-00-foundation`. Pull request title: **PV-00 picture viewer foundation**.

## Part 0: audit

Write `design/audits/pv/pv-00-before.md`. Record each item with its path and line.

**The viewer today**
- `MediaViewer.tsx`: `ViewerRequest`, `ViewerItem`, how a press opens it, its swipe, its keyboard, its focus.
- `shade.ts`, and `PostMediaGrid.tsx`'s `data-open-viewer` buttons.

**Every place a picture can be pressed.** For each, say whether it opens the viewer today or links to the build:
- `PostGroup` on the build page;
- `FeedPost` (with `preview` and without);
- `RebuildPost`;
- `PostCard`;
- `AttachmentStrip`;
- the profile feeds (`ProfileFeed`, `ProfilePhone`);
- `HomeView`, `PhoneHome`;
- `LibraryView`;
- the OpenBuilds pages;
- `GalleryCard`.

**What a build page knows that the viewer will need, and where it is read:**
- the post document (`post_doc`) and its renderer;
- the media and their signed sources;
- the step lines ("From step n");
- the build head line ("8 sessions · …");
- the counts (comments, rebuilds, likes);
- `useSaveAndShare`;
- `Comments`;
- the Map (`MomentMap`, `ReaderMap`, the Map card with Start and Expand all in `BuildSteps.tsx`) and what it needs (the reader view).

**What a feed card knows, and what it would have to load to show a build's pictures and Map.** Name the existing read that loads a build for its page.

## Part 1: the recipe module

Create `src/components/post/media/viewerRecipe.ts`, holding every measurement in the reference README as named constants:
- the phone: margins, gaps, pill height, icon and count sizes, caption size and lines, the top and bottom room;
- the desktop: panel width, stage padding, rule and bar spacing, caption size;
- the timings.

Colours are read from tokens and `shade.ts`, never written here.

## Part 2: the walks

Move the reference's two walks to `e2e/picture-viewer/` as `film-phone.spec.ts` and `film-desktop.spec.ts`. Change them so they drive the real viewer, not the prototype:
- press the picture;
- swipe or press next;
- open the caption;
- use the Map;
- close.

Each walk:
- takes the same frames into `design/audits/pv/films/`;
- is skipped with a message until PV-02 (phone) or PV-04 (desktop) has merged;
- reuses `e2e/build-page/build.ts`, `e2e/a11y/fakeDb` and `e2e/build-page/storage`.

## Part 3: dev page

Add `?viewer=phone|desktop&at=<index>` to the build page's dev kit entry (or the BP fixture page, if that is how the BP series shows its states), so every later prompt can open the viewer on a given item without walking to it.

## Checks

- `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`.
- Both walks are listed and skip with their message.
