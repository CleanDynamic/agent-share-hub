# CS-13 plan

## Assumptions (checked on disk before any code)

- Main is at `814a3d3` (CS-12 merged). The branch is `claude/admiring-hamilton-j0r6ko`, the one this session may push to, not `cs-13-site-pages`.
- Home: "Rebuilds show as a card with title, builder, 'Rebuilt from', the note and the first Δ line. `RebuildPost.tsx` is the place." **Already true** (CS-09b): `RebuildPost` draws `RebuildNote` (note, stored first Δ line), the "Rebuilt from" box with the source's handle and title, and the build link. No change.
- Home: "New comments on a build show as one item per build, only to its builder and to people who commented." **Not there at the start; built in the follow-up.** No comment kind in the feed or in `ActivityEvent`. `build_comments` is readable wherever its build is, so two reads give it: the builds the reader made, and the builds they commented on (`src/lib/feed/commentItems.ts`). No migration. Drawn as a section beside "Since you were last here", desktop Home only (the phone Home draws no such section).
- Home: "steps a card shows use the tile's strip variant with the notepad layer." Home's build card is `FeedPost`; it draws no steps. Nothing to change.
- Builds: filters by what was built, harness and model, and a Rebuilt view. **Found**: Built, the `made_with` filter labelled Tools, and Works on model, and the Rebuilt lens. The harness filter existed under the wrong name; Works on model read `worked_models`, the proof of runs. Follow-up: Tools is now Harness; Model reads `builds.models_used`, the models the steps' sessions used. The Reproductions range and Last confirmed were already stripped from every address by `withoutRunFilters` (Synth 08) and are not drawn; their code stays for CS-14.
- Builds: "title-only rebuilds left out (CS-09)". **Not true.** `rebuild_light` is stored (CS-09b) and `get_build_feed` leaves light rebuilds out, but the Builds page reads `builds` directly (`listGallery`, `listBuildsTable`, their counts) and never filters it. Fixed in Part 2.
- Profile: a person's builds, rebuilds, posts and replies. **Found** (`profileEntries.ts` builds entries of kind build, topic and reply; a rebuild is a build with "Rebuilt from"). No change.
- Library: saved builds and pieces in collections, each linking to its address. **Found** for steps, parts and sessions (`pieceAddress`, CS-06) in the detail panel. The list drew text rows, not the tile or the build card; the follow-up draws `PieceTile` and a build card, each with an address link under it.
- Library: "A saved build that was edited shows 'edited'." **Not there at the start; built in the follow-up.** A saved build stores no version, so the baseline is the save's own time and the version is the newest `build_nodes.updated_at` across the build's steps (SV-19's stamps, `listBuildEdits`). `builds.updated_at` is not used: counts move it.
- Library: "A saved piece that no longer exists shows 'No longer in the build' with its snapshot." The state exists (`removed`, snapshot kept and shown), worded "Removed". Reworded in Part 3.
- Counts: social counts are comments, suggestions, rebuilds, saves, likes, followers. The other counts on these pages are listed under Part 4.

## Plan

- Part 0: this file.
- Part 1: Home: no change (above) -> verified by reading `RebuildPost`.
- Part 2: Builds leave out light rebuilds in `listGallery`, `listBuildsTable` and their counts, falling back when the column is missing -> `gallery` tests.
- Part 3: Library's removed state reads "No longer in the build" -> `LibraryView.test.tsx`, `LibraryPage.test.tsx`.
- Part 4: the counts list below.
- Part 5: `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`.

## Part 4: counts

Social counts: comments, suggestions, rebuilds, saves, likes, followers.

**Removed**
- Profile record line: "n builds" and "n topics and replies" (`recordParts`). The lists are one click away.
- Profile "What others did" lines: "Steps added to n other drafts" and "Started n topics" (`othersLines`).

**Kept, and why**
- Library "Used in n": about the saver's own work. Added to CONNECTIVITY.md section 8 as the one exception.
- "Saved by n people" (a save count), "n followers", "n following" (follow counts), "rebuilt from n times" (rebuilds), the engagement rows' likes, comments, saves and rebuilds.
- Builds table columns Steps and Sessions: what a build is made of, not a popularity count; a column the reader chooses. Rebuilds and Likes columns and ranges are social counts.
- Home "n new since you looked", "n rebuilds of your builds", "n builds have new comments", "Active n of 7 days", Library "n saved · n collections", "n changes": counts of what the page itself is showing, not counts on a thing. Not removed; a question for Miles.
- Reproductions, Confirmed and Runs columns and ranges: already not drawn or offered (Synth 08). Their code goes with CS-14.
