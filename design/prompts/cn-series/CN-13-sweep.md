# CN-13: sweep

Pull request title: **CN-13 connectivity sweep**. Branch `cn-13-sweep`.

## Part 1: every page together

Run `fit.cjs --after` on every reference view and every dev-kit page, at four widths and in both themes, and compare each with `design/audits/cn/baseline/`. Fix any regression. If a change is intended, list it with its reason.

## Part 2: one page at a time, whole

Look at each page top to bottom: Home, Builds, the build page, the step window, OpenBuilds, a space, a topic, the composer, Drafts, Library, Profile and Activity. For each page, check:

- every link leads somewhere and has a way back;
- no fact appears twice (LC R1);
- each region has one primary action;
- the first screen shows the page's own job first (F7).

Write the findings to `design/audits/cn/cn-13-pages.md`.

## Part 3: clean up

- Remove the scratch fixture notes in the reference README, now that `vision-openbuilds` exists.
- Delete any `*_COPY` keys no longer used.
- Delete the old per-page link reads that `useRelations` replaced.
- Under a new heading "As built" in `design/reference/connectivity/README.md`, record the differences you accepted.
