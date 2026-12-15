# CN-08: Builds, search and topic pages

Look at `page/builds-filter-*`, `page/topic-page-*` and `page/search-*`. Pull request title: **CN-08 facts lead somewhere**. Branch `cn-08-builds-search-topics`.

## Part 0

Plan file `design/audits/cn/cn-08-before.md`. Record:

- `buildsModel.ts` filters and their address form;
- the Builds head and tabs;
- search (`lib/build/search.ts`, `PhoneSearchPage.tsx`);
- follows.

## Additions

**H16. Arriving from a fact.**
- What it shows: a link from a harness, model, tool, result kind or dataset opens Builds with only that filter, its count, and Clear all.
- Back is the browser's, and it restores the step's scroll.
- No new elements.

**H27, H28. Topic pages (F0 choice 4).**
- When one exists: for a fact, or a pair of facts, with at least 5 posted builds (Decision 7), `/topics/<slug>` renders the Builds page with:
  - the topic's name as the heading;
  - a Follow button in the head's default button recipe;
  - tabs All · Steps <n> · Posts <n>, in the tab recipe.
- Following a topic feeds Home's Following (CN-05).
- No other new elements.

**H32. Search finds steps.**
- What it shows: the header search's results, grouped Builds · Steps · Posts · People. A step row reads `<step title>`, then `Step <n> · <build>`.
- A file name matches the steps that make or use it.
- Host: the search's existing results panel or the phone search page, in its row recipe.

## Fit

Film:

- Builds from a harness link;
- a topic page;
- search for a file name, at 1440 and on the phone.

Report the F table.
