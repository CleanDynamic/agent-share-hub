# CN-02: the build page links out, and hears back

Look at `page/build-top-*`, `page/build-rebuild-*`, `page/source-change-proposed.jpg` and `page/lineage-notes-*`. Pull request title: **CN-02 build page links and source changes**. Branch `cn-02-build-page`.

## Part 0

Plan file `design/audits/cn/cn-02-before.md`. Record:

- the byline in `TitleFold.tsx`;
- where `RebuildCredit`, `DiscussedSection` and the rebuilds list draw today;
- CS-08's three-way choice (`connected?shot=use-this`);
- the lineage page.

Ask Miles about Decision 6.

## Additions

**H2. Links in the byline (F0 choice 2).**
- What it adds: after `@builder`, the links Rebuilt from <build> · <n> rebuilds · <n> posts, read from `useRelations`. Any link with nothing to show is left out.
- Host: the byline's own element. Same type, same colour; links underlined as the byline's existing links are.
- Removes: the separate `RebuildCredit` line, so the credit is not said twice.
- Opens:
  - Rebuilt from opens the source.
  - <n> rebuilds opens the lineage page.
  - <n> posts opens the first post, with the others listed in `DiscussedSection`, which stays where it is.

**H22. Source changed (F0 choice 2, then 4).**
- In the byline: on a posted rebuild whose source changed a matched step after the rebuild, add "Source changed Step <n>", using `changeSet` and `matchNodes` against the source's current version. If several steps changed: "Source changed 3 steps".
- What the link does: it opens the composer on that step with CS-08's three-way choice:
  - headed "<source> changed Step <n> after you rebuilt it.";
  - columns: when you rebuilt, <source> now, yours;
  - buttons: Take it, keep my edit (primary), Take it, Keep mine.
- Posting after Take it adds "Updated from <source>" to that step's credit.
- After Keep mine, the byline link stays hidden until the source changes again.
- Host: the three-way component as CS-08 built it. Change only its words.

**H25. What each branch changed.**
- What it adds: on the lineage page, under each node's builder, the rebuild's note (its first few words, cut with "…").
- Host: the node's own meta line, cloned.

**H29. Watch.** Watch a build from the build's menu (CS-05), with the levels in CN-09. Nothing is added to the page itself.

**H24. Edit log.**
- If Miles says yes: an Edits entry in the build's menu opens a panel of dated Δ lines from `serialiseChangeSet`.
- Nothing is added to the page.

## Fit

Film with `fit.cjs`:

- a build;
- a rebuild with a changed source, before and after Take it;
- a build with no links, which must match the baseline;
- the lineage page.

Check that the byline stays one line at 1440 and two at most at 390 (F4, F7). Report the F table.
