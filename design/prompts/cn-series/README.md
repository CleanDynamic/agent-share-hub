# Series CN-00 to CN-13: one connected site

The CS series gave every piece an address, a menu and credit. The LC series made each piece say things once and carry one name. The CN series connects the pages to each other:

- links that work in both directions;
- changes that reach every copy;
- each page doing one job;
- every page leading back to where you were.

Every addition has to sit in its page with the same spacing and hierarchy as what is already there.

This file is `design/prompts/cn-series/README.md`. Each prompt sits beside it as `CN-nn-<name>.md`. To run one, tell a session its file, for example "Run `design/prompts/cn-series/CN-02-build-page.md`". Every prompt first reads:

- this file;
- `design/reference/connectivity/README.md`;
- `design/reference/connectivity/HYPOTHESIS.md`;
- `design/prompts/lc-series/README.md`;
- `design/prompts/cs-series/README.md`;
- `design/prompts/cs-series/CONNECTIVITY.md`.

## The reference

`design/reference/connectivity/` holds 22 views of real pages with the additions in place:

- `page/` has the whole page, top to bottom;
- `detail/` has the first screen;
- `source/views.js` holds the exact change per view.

The canvas: https://claude.ai/artifact/Ks5MVDZhmh2HFndLmg1kxu

The pictures show placement, words and order. They were made by editing the live page, so where a measured spacing or size differs from a token, the token wins.

## The series follows LC

- **Run CN-00 only after LC-08 has merged.** CN uses LC's "said above" context, its chips and its naming rule (`Step n · <title>`). If LC-08 has not merged, stop at Part 0 and say so.
- **Look comes from the tokens.** No new colour, size, radius, shadow or motion. Spacing comes from `src/lib/theme/space`, type from `src/lib/theme/type`, and chips from the `EdgeTabs` tag component.
- **Every width and both themes:** 1440, 1180, 900 and 390, in Dusk and Exhibition.

## Fit rules

Run these for every addition, in its own page. Each prompt's last part runs F1 to F8 and reports them in a table.

- **F1, place.** An addition goes inside a region the page already has: a header, a section, a tile, a panel or a row. Name that host component in the plan file. A new region or panel needs the prompt to ask for one.
- **F2, spacing.** Only spacing tokens. The gap to its neighbours equals the gap between the host's existing children. It lines up with the host's text column, not the card edge. No fixed heights, and no margins that cancel the host's padding.
- **F3, hierarchy.** Type comes from the host's existing steps.
  - An addition is never larger or heavier than its host's heading.
  - A count, reason or date uses the meta size and the label or text-2 colour.
  - A region has at most one primary button; the rest are default buttons or links.
  - Going somewhere is a link; doing something is a button.
- **F4, weight.** An addition costs the reader as little as it can. It takes one line where one line will do. A link line under the build header is one line at 1440 and wraps to at most two at 390.
- **F5, nothing at zero.** With nothing to say, an addition draws nothing: no empty row, no "0", no placeholder. The page is then pixel-identical to today.
- **F6, say it once.** LC's rules R1 to R6 apply to every addition's words. Inside Step 4 it says "In 3 rebuilds", not "Step 4 in 3 rebuilds".
- **F7, the first screen.** At 1440×900 the build page still shows the title, description and the start of the post. Home and OpenBuilds still show the first feed item. If an addition pushes these down, it moves to a panel or a menu.
- **F8, the whole page.** Film the full page before and after, with `design/audits/cn/fit.cjs` from CN-00, at all four widths and in both themes. Put each pair beside `design/reference/connectivity/page/`. Check that:
  - nothing overflows;
  - the host region grows by exactly the addition's height;
  - no unrelated region moves sideways;
  - tab order follows reading order.

The report table, one row per addition: addition · host component · spacing token · type step · host height before and after · F1 to F8 (holds, partly or open).

## The words

CONNECTIVITY's terms and nothing else. Sentence case, no em dashes, British English, every string in a `*_COPY` object.

| Addition | Words |
| --- | --- |
| H2 | Rebuilt from <build> by @<builder> · <n> rebuilds · Family · <n> builds · Discussed in <n> posts · Answers ‘<topic>’ · Edits |
| H4 | Your threads; a row's meta: <space or build> · <n> new replies |
| H6 | You follow @<handle> · In <space> · Rebuild of a build you saved · You follow <harness> |
| H7 | Still open: not marked answered by whoever asked |
| H9 | Posts · Work; a row's reason: Used to answer ‘<topic>’ · Quoted in ‘<topic>’ · Shared in ‘<topic>’ |
| H10 | Answer with a build · Answering ‘<topic>’ in <space> · Post and reply |
| H11 | Discuss in a space |
| H12 | <n> changes · Since your last visit · <n> edited · <n> removed |
| H13 | Notify me of new builds (the bell's accessible name) |
| H14 | You built this · You commented on this thread · You watch this build · You were mentioned · Watching this thread |
| H17 | Back to <where you came from> |
| H19 | Mentioned in <n> comments · <n> posts |
| H22 | The source changed Step <n>: <change> · View the change · Use it · Leave it |
| H24 | Edits; a row: <date> · <change> |
| H26 | In <n> rebuilds; under the list: Date order. No ranking. |
| H29 | Watching · Everything · Suggestions only · Only when mentioned · Mute |
| H30 | just now |
| H32 | Results grouped as All · Builds · Steps · Posts · People; a step row: Made here or Used here · <build> · @<builder> |
| H34 | Made in Step <n>, used in Step <n> |

## Decisions made for this series

1. **The menu keeps the name OpenBuilds.** The research suggested "Community". CONNECTIVITY names it OpenBuilds, and two names for one place is the repetition LC removes.
2. **Changes travel as an offer, never a sync.** A rebuild or a saved piece is an independent copy that knows where it came from. It is told when its source changes, and it takes the change or leaves it.
3. **Counts sit on what they count.** No list is ordered by a count, there is no contribution grid, and nothing ranks people.
4. **Commenting watches the thread, not the build.** "Watch build" is separate. Mute works per thread and per build.
5. **New-build notices to followers are off by default,** with a bell per person.
6. **A dated edit log per build (H24): needs Miles's approval.** CONNECTIVITY says builds are edited with no version numbers, and a dated log has none. CN-02 Part 0 asks. Without an answer, build it behind a flag that is off.
7. **Topic pages exist only for a fact with at least 5 posted builds.** A page with fewer would sit empty.
8. **Feeds stay in time order.** A new reply never moves a topic up, and opening a thread sets its read point everywhere. Scrolling past a card marks nothing read.

## How every prompt works

As the CS README says ("How every prompt works", "House rules"), with these names:

- branch `cn-nn-<name>`;
- plan file `design/audits/cn/cn-nn-before.md`;
- pictures in `design/audits/cn/cn-nn/`;
- one pull request, titled as the prompt says.

The report goes at the end of the pull request description, under:

- `Done`;
- `Fit` (the F1 to F8 table);
- `Differences from the prompt`;
- `Questions`;
- `Dead code seen`;
- `Checks run`.

The house rules from earlier series still hold:

- migrations written, never applied;
- no secrets in the repo or bundle;
- no new dependencies;
- tokens only;
- no new motion;
- every action works by keyboard;
- ids and keys stay;
- `npm test` after every part;
- `npm run lint` and `npx tsc -p tsconfig.app.json --noEmit` before the pull request.

Two more for this series:

- **Part 0 checks main first.** The reference README lists what already exists. Extend it; never build a second one.
- **Nothing is notified twice.** Every new notification kind goes through CN-00's event group, says why it came, and can be muted.

## Order
README.md
CN-00-foundation.md
CN-01-cleanup.md
CN-02-build-page.md
CN-03-steps.md
CN-04-references.md
CN-05-home.md
CN-06-openbuilds.md
CN-07-composer-drafts.md
CN-08-builds-search-topics.md
CN-09-attention.md
CN-10-profile.md
CN-11-maps.md
CN-12-dead-ends.md
CN-13-sweep.md
