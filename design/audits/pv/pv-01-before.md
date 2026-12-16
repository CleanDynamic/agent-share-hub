# PV-01 before: the viewer's items

Main at `ff3323f` with PV-00 on top (this branch).

## Assumptions

- **How the post document is stored.** `builds.post_doc` is a `ThreadDoc` (`src/lib/build/thread.ts:186`): `{ type: "doc", content: ThreadBlock[] }`. Posts are cut at `postBreak` (`splitThread`, l. 304). Text blocks are `paragraph` (l. 78, `content` of `text` and `hardBreak`, with `bold`, `italic`, `underline`, `link` and `ref` marks), `heading` (l. 85), `codeBlock`, `bulletList` and `orderedList`. Found as stated.
- **The picture nodes.** A picture is `postMedia` (l. 148) with `PostMediaAttrs` (l. 122: `mediaId`, `alt`, crop and warnings). Since CA-07 each post holds its pictures in one `postMediaGrid` (l. 160), its last block; an old post's loose `postMedia` and `postMediaRow` are read into that shape by `toGrids` (l. 362) before drawing. Found as stated.
- **The `step` attribute.** `postMediaGrid.attrs.step` is `"node:<build_nodes id>"` or null (l. 162), read by `gridStepOf` (l. 334). "From step n" is `StepLine` (`src/components/post/PostBody.tsx:259`): `linkedStep(step, refs.lookup)` and `GRID_LINKS_COPY.from` (`src/lib/build/gridSteps.ts:15, 35`), drawn only inside the build page's `PostRefsProvider`. So the step is per grid: every picture of a grid shares it.
- **How `PostMediaGrid` builds its `ViewerItem`s today.** `src/components/post/media/PostMediaGrid.tsx:184`: `attrs.map((one) => ({ attrs: one, media: mediaById.get(one.mediaId) }))`, the grid's own pictures only; a press opens them at the tile's index in that grid (l. 218, 244). Found as stated.
- **The fixture.** `e2e/build-page/build.ts:175-193`: four posts, each words then one grid of one picture, steps 17, 10, 18 and 16. Captions by the README's rule (every paragraph since the previous picture): picture 1 the first post's two paragraphs, picture 2 the second post's two, picture 3 the third post's one, picture 4 the fourth post's two.
- **What tells the page the build has steps.** `reader` in `BuildPage.tsx:638-642` (`readerViewOf`, null when the build has no steps), with its head line `reader.counts` (`readerView.ts:31`). `BuildThreadView` (`buildModel.ts:151`) carries neither, so PV-01 adds one optional field for it. The Map item follows `reader.mapAvailable` (`readerView.ts:37`), so the viewer offers the Map only where the page shows it.
- **Video.** `GalleryMedia.kind` is `"video"` for a video (`tileKind`, `GridTile.tsx:28`); the viewer already plays one.

## Plan

- Part 0: this file -> verified by: read against the code at the lines given.
- Part 1: `src/lib/post/viewerItems.ts`, `viewerItemsOf(doc, media, options)` (pure) and `viewerIndexOf` -> verified by: `src/lib/post/viewerItems.test.ts` on the BP fixture's post (the seven cases the prompt lists).
- Part 2: `MediaViewer` takes a build request `open({ build, items, index, returnTo, srcByPath })` beside the old grid request; `ViewerBuildProvider` gives a post's grids the build's items; `PostMediaGrid` opens the build's items on the picture pressed; `PostGroup` provides them on the build page, with the Map when the page shows its Map (`viewerMapOf`) -> verified by: `src/components/post/media/pv01.open.test.tsx` (pressing the third picture opens at index 2 of the build's items; the old request still works) and the PV-00 dev link test.
