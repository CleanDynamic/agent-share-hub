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

Run these for every addition, in its own page. Each prompt's last part reports them in a table.

- **F0, extend before adding.** Take the first of these that works, and say which in the plan file:
  1. Make words already on the page into a link.
  2. Add to a line the page already has: a byline, a meta line or a count row.
  3. Add an item to a menu the page already has.
  4. Reuse a component the site already has (CS-08's three-way choice, `PostCard`, a pill, a panel row) in a place where the page already shows that kind of thing.
  5. Add a new row or section. This needs the prompt to ask for it.

  Never add a new box, border, banner or hint line to carry words.
- **F1, place.** Name the host component. The addition uses the host's own element and recipe, cloned rather than restyled.
- **F2, spacing.**
  - Spacing comes from tokens only.
  - The gap between the addition and its neighbours equals the host's own gaps.
  - It lines up with the host's text column.
  - No fixed heights.
- **F3, hierarchy.**
  - The addition uses the host's existing type step, never one above it.
  - Counts, reasons and dates take the meta size and the label or text-2 colour.
  - Each region keeps at most one primary button.
  - Going somewhere is a link; doing something is a button.
- **F4, words.**
  - An addition's own words stay under five: "3 rebuilds", "Source changed Step 4", "Watch", "Following".
  - No sentence that explains the feature. A definition goes in the accessible name or the hover title (H7).
  - Inside a piece, the piece is not named again (LC R1).
- **F5, nothing at zero.** With nothing to say, nothing is drawn, and the page then matches the baseline exactly.
- **F6, say it once.** LC's rules R1 to R6 apply. A count is shown once, in one place: the count row "3 rebuilds" opens the rebuilds; nothing above them repeats it.
- **F7, first screen.** At 1440×900:
  - the build page shows its title, byline and the start of the post;
  - Home and OpenBuilds show the first feed item.
- **F8, whole page.** Film the full page before and after with `design/audits/cn/fit.cjs` at 1440, 1180, 900 and 390, in both themes, and put each pair beside `design/reference/connectivity/page/`. Check that:
  - nothing overflows;
  - the host grows by exactly the addition's height;
  - no unrelated region moves sideways;
  - tab order follows reading order.

The report table, one row per addition:

- the addition;
- the F0 choice (1 to 5);
- the host component;
- the spacing token;
- the type step;
- the host's height before and after;
- F0 to F8, each marked holds, partly or open.

## The words

| Addition | Words | Where |
| --- | --- | --- |
| H2 | Rebuilt from <build> · <n> rebuilds · <n> posts | The byline, as links |
| H22 | Source changed Step <n> | The byline, as a link |
| H22 opened | <source> changed Step <n> after you rebuilt it. Columns: when you rebuilt · <source> now · yours. Buttons: Take it, keep my edit · Take it · Keep mine | CS-08's three-way choice |
| H8, H15, H26 | <n> new comments · <n> posts · <n> rebuilds | The step's count row (today's "1 suggestion used" row) |
| H26 opened | Columns: @<builder> · <date> | The three-way component, read only, under the step |
| H11, H29 | Discuss in a space · Watch | Step menu |
| H29 levels | Everything · Suggestions only · Only when mentioned · Mute | Step menu |
| H4 | Your threads; meta: <space or build> · <n> new | Home's right panel rows |
| H6 | Following · <space> · Rebuild of a saved build | Card meta, after the time |
| H3 | Answers ‘<topic>’ | The card's text; the meta gets the space |
| H5 | Spaces; meta: <purpose> · <n> posts | OpenBuilds' right panel rows |
| H7 | Not marked answered | The Still open pill's title |
| H9 | Posts · Work; meta: Answers ‘…’ · Quoted in ‘…’ · Shared in ‘…’ | Space tabs and cards |
| H10 | Answer with a build; composer: · Answering ‘<topic>’ | Topic action links; composer breadcrumb |
| H12 | <n> changes | Library's existing head |
| H13 | Bell, named "Notify me of new builds" | Profile action row |
| H18, H31 | Suggestions · Step <n> used in <n> builds · <n> suggestions used | Profile pills and side list |
| H25 | <a few words on what the branch changed> | Under each lineage node |
| H27, H28 | <fact> · Steps <n> · Posts <n> · Follow | Builds head and tabs |
| H30 | just now | Comment meta |
| H32 | <step title>; meta: Step <n> · <build> | Search results |
| H34 | <harness> · <date> · In <n> drafts | Drafts session meta |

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
