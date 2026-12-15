# CN-00: links, events, read points and the fit check

Read the README first, including the Fit rules. Pull request title: **CN-00 links, events, read points and the fit check**. Branch `cn-00-foundation`.

## Part 0

1. Confirm LC-08 has merged. If not, stop and say so.
2. Write the plan file `design/audits/cn/cn-00-before.md`. List every place a link between pieces is stored and read, and name each one's table, column and reader:
   - rebuild credit (`RebuildCredit.tsx`, `rebuild.ts`);
   - `source_ref` on copied nodes;
   - post attachments (`attach.ts`);
   - comment quotes and suggestions (`build_comments`);
   - "Discussed in" (`DiscussedPosts.tsx`, `DiscussedSection.tsx`);
   - `rc_notify` kinds;
   - read state (`ThreadView.tsx`, `useUnreadMessages.ts`).

## Part 1: the fit check (used by every prompt)

Add `design/audits/cn/fit.cjs`. It takes a dev-kit address, a list of CSS selectors for the additions, and a `--before`/`--after` flag. For each width (1440, 1180, 900, 390) and theme (Dusk, Exhibition), it:

- films the full page;
- records each addition's box, the box of its host region and the boxes of the host's siblings;
- checks the addition's computed font size, weight, colour and margins against those siblings;
- writes `design/audits/cn/<prompt>/fit.json` and the pictures.

It flags:

- overflow;
- a gap to a neighbour that differs from the host's own gaps;
- a font size or weight above the host heading's;
- more than one primary button in a region;
- any region that moved sideways.

Also add an OpenBuilds fixture page, `vision-openbuilds`. It renders the real `OpenBuildsFeedView` and `SpaceView` with sample data, modelled on `design/reference/connectivity/source/ScratchOpenBuilds.tsx.txt`. This replaces the scratch page.

## Part 2: one read of every link (H1)

Write a migration for a view, `piece_relations`, over the existing tables, returning rows of `kind`, `from_address`, `to_address`, `at` and `by`.

- **Kinds:** `rebuilt_from`, `quoted_in`, `suggested_in`, `used_in`, `discussed_in`, `answers`, `mentioned_in`.
- **Addresses:** use CS-06's `/b2/<slug>#node-|#session-|#part-`.
- Write the migration; never apply it.

Add `src/lib/relations/useRelations.ts` (one hook), and a pure `relationsOf(rows, address)` for tests. Every later prompt reads its links through it.

## Part 3: events that belong together (H3)

Add an optional `group_id` to the event and notification rows, in the same migration file. Acts written together share one id; Post and reply is one example. Add `groupEvents()`, which Home and Activity will use to draw one card or row per group. Nothing changes on screen yet.

## Part 4: read points and watches (H15, H14, H29)

Write a migration for two tables:

- `thread_reads (user_id, thread_key, read_at)`;
- `watches (user_id, address, level)`, where `level` is one of `everything`, `suggestions`, `mentions` or `muted`.

Then:

- Add pure helpers: `unseenCount(thread, readAt)` and `shouldNotify(event, watches)`.
- Commenting or suggesting sets a `watch` on that thread, not the build (Decision 4).
- Keep the existing per-build Mute working: map it to `muted` at the build's address.

## Part 5: check

Run `fit.cjs --before` on every view in the reference and save the results as the baseline in `design/audits/cn/baseline/`. Tests:

- `relationsOf` returns every edge from both ends for the connected fixture;
- `groupEvents` makes one group for a build and its reply;
- `shouldNotify` respects each level.
