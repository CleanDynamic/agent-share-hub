# PV-06 before: every page opens the picture viewer

Branch `claude/serene-einstein-uf4i9g` (the session's branch), on top of PV-05 (`0902bbc`).

## Assumptions

PV-00's table of places (`pv-00-before.md`) still holds. Checked against the code today:

| Place | Holds of the build | Must load to open the viewer |
| --- | --- | --- |
| `FeedPost` (Home, profiles, Library of builds) | the build row with `post_doc` and `media`, first post's pictures and their signed sources, `engagement` (counts, liked, saved) | later posts' media, the build's tree and files (reader view for the Map), comments |
| `RebuildPost` (Home) | the same row, through `PostThread` | the same |
| `PostCard` / `PicturesBlock` (OpenBuilds, Library) | a topic's own pictures with their signed sources. An attached build is a card with a title, counts and tiles, no pictures | nothing for the pictures. An attached build's Map needs its record |
| `ReaderAttachmentStrip` | a message's pictures (paths) | signed sources, read when pressed |

- A card has no tree, no reader view and no comments. The build page's reads are `getBuildBySlug` (`["build","getBuildBySlug",slug]`), `getThreadMedia` and `getMediaForBuild`; the Map is `readerViewOf(build, tree, files)`.
- `MediaViewer` takes an old grid request or a build request. The old grid request draws `Body`, which PV-07 removes, so PV-06 moves every caller to the build request: `build` may be null for pictures that belong to no build (topics, message attachments), and then the viewer has no actions, no comment box and no Map.

## Plan

- Part 1: `BuildViewerScope` wraps a card's pictures. It opens the viewer at once from the card's own pictures, then loads the build page's own reads and fills in the rest: later posts' pictures, the Map, the counts and the comments. A failed read leaves the pictures and no Map and no error text -> verified by: `pv06.scope.test.tsx`.
- Part 2: scope. A build request holds one build's items. A topic's pictures are its items, with no Map unless it attaches a build (`BuildAttachment` is a card of tiles, not pictures, so a topic's items never include one: listed in the report) -> verified by: `pv06.scope.test.tsx`.
- Part 3: a card that links to the build keeps the link on its title and body; a press on a picture opens the viewer (`FeedPost` gives its pictures a provider) -> verified by: `pv06.cards.test.tsx`.
