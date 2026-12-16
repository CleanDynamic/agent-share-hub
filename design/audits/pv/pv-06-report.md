# PV-06 the picture viewer everywhere

## Done

- **One way in** (`src/components/post/media/BuildViewerScope.tsx`). A card wraps its pictures in the scope. A press opens the viewer at once on the pictures the card already holds, in the build's order. Only then does the scope read what the build page reads, with the page's own query keys (`["build","getBuildBySlug",slug]`, `getThreadMedia`, `getMediaForBuild`), and joins the rest to the open viewer: later posts' pictures and signed sources, the Map (`readerViewOf`, then `ViewerMap`), the counts and the comments. A failed read leaves the card's pictures and no Map, with no error text. Nothing is read before a press: the loader (`ScopeLoader`) is mounted by the press.
- **Callers moved:** `FeedPost` (Home, profiles, the Library's builds) and `RebuildPost`. Every caller of the viewer now opens the one build request: `PostMediaGrid`, `AttachmentStrip` and `PicturesBlock` open their pictures as items with `build: null` (`requestOfPictures`), so the viewer draws no actions, no comment box and no Map for them.
- **Scope.** The items are one build's pictures, then its Map; nothing follows. A topic's own pictures are its items. A topic that attaches exactly one build (`attachedBuildOf`, by the card's `/b2/<slug>` link) gets that build's Map last, read by slug (`mapOnly`: the record and the files, not the thread, and no actions, comments or byline, because the pictures are not the build's). A topic that attaches none has no Map.
- **Cards that link.** `FeedPost` keeps the overlay link and its title link; the picture is now a button that opens the viewer. A press inside the viewer (drawn in a portal) bubbles to the card through React, so `forwardToBuild` now ignores a press whose target is not inside the card.
- The desktop panel's byline is `BuildByline`, loaded when the viewer opens (its prop type is narrowed to `Pick<BuildThreadView, "follow" | "published">`).

## Differences from the prompt

- Branch `claude/serene-einstein-uf4i9g` (the session's), not `pv-06-everywhere`; no pull request opened.
- **`AttachmentStrip`'s pictures** belong to a message, not a build: they open with no build and no Map.
- **OpenBuilds topics:** an attachment of the build kind is a card of tiles, not pictures, so a topic's pictures are the items and the build's Map is joined only when the post attaches exactly one build with a link. A post that attaches several has no Map.
- **A press in a feed card opens on the pictures held at once; those of later posts show blank until their rows load** (they are in the list, in order, from the first moment).
- **No Playwright walk of a Home or profile feed.** `installFakeDb` has no feed queries (the profile page answered "Nothing at this address" with the BP fixture), and the profile spec's own fake needs its own build fixtures. The press is covered by unit tests (`pv06.scope.test.tsx`, `readers.test.tsx`'s Gallery card) and the build page's walk.
- A tile in the viewer's Map on a feed has no page to open a step window in (`useSharedSelection` is the build page's): a double click does nothing there. On the build page it opens the window as before.

## Questions

- Should a tile press in a feed's viewer Map go to the build page's step address (`/b2/<slug>#node-<id>`) instead of doing nothing?

## Dead code seen

- `GalleryCard.tsx` grid layout, "UNUSED SINCE PT-04" (also in PV-00).

## Checks run

`npm test`: the same 13 files fail as on `ff3323f` (listed in PV-00's report); everything else passes, 18 failed tests in those. `npx tsc -p tsconfig.app.json --noEmit`: clean. `npm run lint`: 802 errors, as on main.
