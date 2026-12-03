# CS-13 plan

## Assumptions (checked on disk before any code)

- Main is at `814a3d3` (CS-12 merged). The branch is `claude/admiring-hamilton-j0r6ko`, the one this session may push to, not `cs-13-site-pages`.
- Home: "Rebuilds show as a card with title, builder, 'Rebuilt from', the note and the first Δ line. `RebuildPost.tsx` is the place." **Already true** (CS-09b): `RebuildPost` draws `RebuildNote` (note, stored first Δ line), the "Rebuilt from" box with the source's handle and title, and the build link. No change.
- Home: "New comments on a build show as one item per build, only to its builder and to people who commented." **Not there.** The feed (`HomeFeedItem`) has build, rebuild and post items only; `ActivityEvent` has no comment kind. Comment notifications exist (CS-11, Activity), but Home has no comment item, and no read tells which builds have new comments for a commenter. Not built: see Questions.
- Home: "steps a card shows use the tile's strip variant with the notepad layer." Home's build card is `FeedPost`; it draws no steps. Nothing to change.
- Builds: filters by what was built, harness and model, and a Rebuilt view. **Found**: Built, Tools and Works on filters, and the Rebuilt lens (`rebuild_count >= 1`). There is no filter named harness; Tools (`stack`) is the nearest.
- Builds: "title-only rebuilds left out (CS-09)". **Not true.** `rebuild_light` is stored (CS-09b) and `get_build_feed` leaves light rebuilds out, but the Builds page reads `builds` directly (`listGallery`, `listBuildsTable`, their counts) and never filters it. Fixed in Part 2.
- Profile: a person's builds, rebuilds, posts and replies. **Found** (`profileEntries.ts` builds entries of kind build, topic and reply; a rebuild is a build with "Rebuilt from"). No change.
- Library: saved builds and pieces in collections, each linking to its address. **Found** for steps, parts and sessions (`pieceAddress`, CS-06). It draws a table of rows, not the tile or the build card.
- Library: "A saved build that was edited shows 'edited'." **Not there.** A saved build is always `state: "same"` (`savedBuildRow`). A build has no edit version of its own: `builds.updated_at` also moves when counts change, and a build's node versions need a second read. Not built: see Questions.
- Library: "A saved piece that no longer exists shows 'No longer in the build' with its snapshot." The state exists (`removed`, snapshot kept and shown), worded "Removed". Reworded in Part 3.
- Counts: social counts are comments, suggestions, rebuilds, saves, likes, followers. Other counts on these pages are listed in Part 4 and not removed where they are a built feature.

## Plan

- Part 0: this file.
- Part 1: Home: no change (above) -> verified by reading `RebuildPost`.
- Part 2: Builds leave out light rebuilds in `listGallery`, `listBuildsTable` and their counts, falling back when the column is missing -> `gallery` tests.
- Part 3: Library's removed state reads "No longer in the build" -> `LibraryView.test.tsx`, `LibraryPage.test.tsx`.
- Part 4: audit list of counts, in the report.
- Part 5: `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`.
