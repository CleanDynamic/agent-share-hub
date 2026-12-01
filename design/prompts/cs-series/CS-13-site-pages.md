# CS-13 · Home, Builds, Profile, Library and Activity

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** After CS-12 has merged. Read `CONNECTIVITY.md` sections 4b and 8. Look at `07-home-activity-library.png`. Pull main. Branch `cs-13-site-pages`. Open one pull request titled `CS-13 site pages`.

Every page shows the same piece the same way and links to its address.

## Part 0: plan

The README's audit file and plan. For each page, what it shows of builds, rebuilds, steps, comments and posts today.

## Part 1: Home

- Rebuilds show as a card with the rebuild's title, its builder, "Rebuilt from <build> by @<builder>", the note and the first Δ line (CS-09). `RebuildPost.tsx` is the place.
- New comments on a build show as one item per build, only to its builder and to people who commented on it.
- Any steps a card shows use the tile's strip variant with the notepad layer (CS-01).

## Part 2: Builds and Profile

- Builds: filters by what was built, harness and model; a Rebuilt view; title-only rebuilds left out (CS-09).
- Profile: a person's builds, rebuilds, posts and replies.

## Part 3: Library

Saved builds and pieces of any size, in collections, each drawn as the tile (or the build card) and linking to its address. A saved build that was edited shows "edited". A saved piece that no longer exists shows "No longer in the build" with its snapshot when there is one.

## Part 4: social counts only

Counts shown anywhere are comments, suggestions, rebuilds, saves, likes and followers, each on the thing it counts, in the same words on every page, and only above zero. List every other count removed.

## Part 5: check

Dev page or story for each card. Playwright: Home shows a rebuild card that opens the rebuild; a Library piece opens its address. `npm test`, `npm run lint`, `npx tsc --noEmit`.
