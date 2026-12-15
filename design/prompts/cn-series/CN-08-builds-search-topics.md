# CN-08: Builds, search and topic pages

Builds' job is to find a build by what it is and how it was made. Look at `page/builds-filter-proposed.jpg`, `page/search-proposed.jpg` and `page/topic-page-proposed.jpg`. Pull request title: **CN-08 facts lead somewhere**. Branch `cn-08-builds-search-topics`.

## Part 0

Plan file `design/audits/cn/cn-08-before.md`. Record:

- `buildsModel.ts` filters and their address form;
- `BuildsView.tsx`'s head;
- search (`lib/build/search.ts`, `search_build_ids`, `PhoneSearchPage.tsx`);
- follows.

## Additions

**H16. Landing from a fact.**
- What it is: a link from a harness, model, tool or result kind opens Builds with only that filter set. Back is "Back to <place>" (H17), and the count is for that filter.
- Host: the Builds head.
- Sits: Back sits above the count, at meta size.
- The filter row shows only the arrived filter, with Clear all.

**H27 and H28. Topic pages.**
- What it is: for a fact (or a pair of facts) with at least 5 posted builds (Decision 7), `/topics/<slug>` is Builds' own page with:
  - the topic's name as the h1, plus Follow (primary);
  - a meta line: `<n> builds · <n> steps · <n> posts`;
  - tabs: Builds · Steps · Posts.
- Following a topic adds its builds to Home's Following with the reason "You follow <topic>" (CN-05).
- Host: Builds' head recipe. No new layout.

**H32. Search finds steps.**
- What it is: results group as All · Builds · Steps · Posts · People. A step result shows:
  - an output chip, if a file name matched;
  - `Step n · <title>`;
  - `Made here` or `Used here`, then `· <build> · @<builder>`.
- Enter still opens Builds with the query.
- Host: the header search's existing results panel, or the phone search page.
- Sits: rows use the panel's row recipe.

## Fit

Film, beside the reference pages:

- Builds from a harness link;
- a topic page;
- search for a file name and for a person, at 1440 and on the phone search page.

Report the F table.
