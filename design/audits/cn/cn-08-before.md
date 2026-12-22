# CN-08: before, and the plan

Boards: `builds-filter-*`, `topic-page-*`, `search-*` in `design/reference/connectivity/page/`. CN-07 and LC-08 are merged. Work is on the session's branch, `claude/wonderful-babbage-q6c4n4`.

## What is there

**Builds' filters and address.** The address is the state. `src/lib/build/galleryParams.ts` reads it (`parseGalleryParams`) and writes it (`galleryHref`): `view`, `lens`, `model`, `tool`, `pattern`, `f` (classification keys, tools and result kinds among them), `dataset`, the ranges, `sort`, `q`, `set`. `buildsModel.ts` turns it into the list's request (`listParamsOf`), the chips (`activeChips`) and what Clear all leaves (`clearedFilters`). Values of one facet are ORed, facets are ANDed.

**The head and tabs.** `BuildsHead` (`BuildsFrame.tsx`): the count at 20/600 where a title would be, the view switch at the right; on a phone the count is for screen readers and the views are in the bar's More. The Table draws the lens tabs (`TextTabs`, `PhonePills` on a phone) in one row with Filters, Sort and Columns, then the chips and Clear all.

**Links in (H16).** Harness and model: `BuildsLink` (CN-03) on the session row and in the window's facts. Tool and result kind: every classification value on the build page (`ClassificationSection`). Dataset: the dataset tile's "Used in" (CN-07). All five go through `galleryHref`, so each opens Builds with that one filter. Back: `ScrollKeeper` keeps the scroll of each history entry.

**Search.** `HeaderJumpSearch` is the header's panel: "Search" (all builds) and "Jump to" (pages); it finds nothing itself. `PhoneSearchPage` groups builds, posts and people, read by `listGallery` and `lib/search/phoneSearch.ts`. `lib/build/search.ts` tidies the query and holds the SQL search's caller. Neither finds a step or a file.

**Follows.** `lib/profile/follow.ts` follows people. `get_build_feed(only_following)` reads them. `cardReason` already takes a topic's name; nothing passes one.

## F0

| Item | Choice | Host |
|---|---|---|
| H16 arriving | 1, links already there | Builds, unchanged |
| H27 topic page | 4, the Builds page | `BuildsHead` (the name where the count is), the lens tabs' row |
| H28 Follow | 4, `BuildsControl` | `BuildsHead`'s row, after the view switch |
| H28 in Following | 2, the reason line | Home's card |
| H32 steps | 4, the panel's own row and heading | `HeaderJumpSearch`; `PhoneSearchPage`'s `Group` and `PhoneRow` |

## Assumptions

- **The topic is not a filter on its own page.** Its facts are applied apart from the address's filters (`BuildsTableOptions.within`), each ANDed. So a filter added on the page always narrows it, two tools can be a pair (as two values of one facet they would be ORed), and chips, the Filters count and Clear all cover only what the reader added. The heading already names the topic (F6).
- **Slugs** come from the names in the registries (`claude-code`, `claude-code-with-vercel`). One order for a pair, so the other order leads to the same page and one follow.
- **Fewer than five posted builds, or no such topic:** the address leads to Builds with the same filter, or to Builds.
- **Tabs at nothing** are left out (F5). A number that can't be counted in full is not drawn.
- **Posts** are the topics that attach one of the topic's builds or are about one, each once.
- **Following's topics are merged in the browser**, so `get_build_feed` is not replaced. The two reads are paged by the same time cursor.
- **`topic_follows` is a migration, not applied.** Until it is, Follow is not drawn and Following is as it is today.
- **A step's number** is worked out from the build as it is now, by the step groups, never stored.
- **Search reads step titles and file names from `build_nodes`** with one request, then the matching builds' nodes with one more. No migration is needed.

## Plan

- Part 0: this file, the "before" pictures.
- Part 1 (H16): a test that each kind of link opens Builds with only its filter, its chip and Clear all, and that Back restores the scroll -> verified by: `cn08.arrive.test.tsx`.
- Part 2 (H27): `topics.ts`, `within`, the topic page, its tabs, its route -> verified by: `topics.test.ts`, `topicPage.test.tsx`, the route table's test.
- Part 3 (H28): `topic_follows`, Follow, Following's merge and its reason -> verified by: `topicFollows.test.ts`, `followingFeed.test.ts`.
- Part 4 (H32): `stepSearch.ts`, the panel's groups, the phone's Steps -> verified by: `stepSearch.test.ts`, `headerSearch.results.test.tsx`, `phoneChrome.test.tsx`.
- Part 5: dev page states, films, the F table.

## Fit

Pictures and measures: `cn-08/` (`builds-*-before` from main; `arrive`, `topic`, `topic-steps`, `search` after). Sample data, at 1440, 1180, 900 and 390 in both themes. The first "before" set was blank and was taken again; the sample page now follows the window's width.

| Addition | F0 | Host | Spacing token | Type step | Host height before / after (1440) | F0–F8 |
|---|---|---|---|---|---|---|
| H16 arriving from a fact | 1, links already there | Builds, unchanged | none added | none added | 60 / 60 | holds |
| H27 topic's name | 4, the Builds page | `BuildsHead`, where the count is | `20px 20px 8px`, gap 12 (the head's) | 20/600 (the count's) | 60 / 60 | holds; on a phone the head is a new 68 px block, as its heading was only for screen readers |
| H27 tabs | 4, the lens tabs | the Table's tab row | the row's | the row's | same row | holds |
| H27 Steps rows | 4, the Table's row | the Table's place | 12 sides, 48 high | 15/600, 13/400 | new tab | holds |
| H28 Follow | 4, `BuildsControl` | `BuildsHead`'s row | gap 12 | the control's 13 | 60 / 60 | holds; the view switch is centred, as in the picture |
| H28 topic in Following | 2, the reason line | Home's card | none added | the line's | unchanged | holds |
| H32 steps, computer | 4, the panel's headings and options | `HeaderJumpSearch` | 12 sides, rows 48 | 15/400, 13/400 | the panel grows with what is found, then scrolls | holds; partly at 900 (below) |
| H32 steps, phone | 4, `Group` and `PhoneRow` | `PhoneSearchPage` | the row's | the row's | one more group | holds |

What `fit.cjs` flags, and why it stands:

- `moved` on the topic page is the view switch, centred once Follow is at the right, as in the picture. On `arrive` it is one filter chip standing where the sample's five were.
- `gap` and `type` on `arrive` compare the count with the smaller words beside it. The count is as it was.
- `overflow` on the Steps tab is the tab row's 4 px bleed for its focus ring, which the Table's row has too. On `arrive` at 390 it is the heading only screen readers get. No page scrolls sideways.
- `overflow` on search at 1180 and 900 is the focused field, which grows to 460 as it did before. At 900 it covers the bell, the theme control and New build while it is focused. This was so before CN-08 and is left.
