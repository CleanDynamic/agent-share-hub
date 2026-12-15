# CN-02: the build page's links

Look at `page/build-top-proposed.jpg`, `page/build-rebuild-proposed.jpg` and `page/edits-proposed.jpg`. Pull request title: **CN-02 the build page links out and back**. Branch `cn-02-build-page`.

## Part 0

Plan file `design/audits/cn/cn-02-before.md`. Record:

- `TitleFold.tsx`'s body order;
- where `RebuildCredit`, `DiscussedSection` and the rebuilds list sit today;
- the lineage page's "Back to…" (`LineageDemo`).

Ask Miles about Decision 6 (the edit log).

## Additions

**H2. Links under the header.**
- What it is: one line of links read from `useRelations`, in this order: Rebuilt from … · <n> rebuilds · Family · <n> builds · Discussed in <n> posts · Answers ‘…’ · Edits. Any part with nothing to show is left out.
- Host: `TitleFold`'s body, straight after the byline.
- Sits: a hairline above it, as the picture shows, using the hairline token. The gap above and below matches the gap between the summary and the byline.
- Size: meta size, text-2 colour, underlined links. One line at 1440, at most two at 390 (F4). The first screen still shows the start of the post (F7).
- The existing `RebuildCredit` moves into this line, so the credit is not said twice (F6).

**H29. Watch level.**
- What it is: a default button, "Watching · <level>", that opens a menu with Everything, Suggestions only, Only when mentioned and Mute.
- Host: the same line, at its right end.
- Size: the control height of the page's other default buttons. It is not a primary button (F3).

**H17. Back to where you came from.**
- What it is: a link line, "Back to <place>", taken from the arrival state. The place is a reply, a Library collection, Activity or Builds with its filters.
- Host: above the h1, inside the page column.
- Sits: in the same position as the lineage page's existing "Back to…".
- Size: meta size.
- Drawn only when you arrived from another page (F5). Back restores that page's scroll and filters.

**H22. Source changed.**
- What it is: a notice for a rebuild whose source changed after it was posted: "The source changed Step <n>: <change>", followed by View the change, Use it and Leave it.
- How it works: View opens CS-08's compare for that step; Use it opens the composer with the change applied; Leave it hides the notice until the next change. It is computed with `changeSet` and `matchNodes` against the source's current version.
- Host: under H2's line.
- Sits: the panel recipe the composer uses for notices, one per build. Several changes group into one notice: "The source changed 3 steps".
- Size: one primary button only (Use it).

**H24 and H25. Edits and Family.**
- Family links to the existing lineage page; it never draws a second tree.
- Edits, if Miles approves, is a section after the result. It holds dated rows of `<date> · <change>`, built from the Δ lines in `serialiseChangeSet`, newest first, with five rows and then "Show all".
- Host: the page's lower column, in the same section recipe as the rebuilds list.

**More from the builder, and results like this one.**
- What it is: two links, "More by @<builder> in <harness>" and "Builds with <result kind>". Both open Builds filtered (CN-08).
- Host: the result frame's foot row.
- Size: meta size.

## Fit

Film the build page with `fit.cjs` at four widths and two themes, signed out and as the builder, for:

- a build;
- a rebuild with a source change;
- a build with no links (F5: it must match the baseline exactly).

Compare with `page/build-top-proposed.jpg`. Report the F table, one row per addition above.
