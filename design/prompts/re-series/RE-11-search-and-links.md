# RE-11: search that finds the right step, and links that open one

Branch `re-11-search-and-links`. Pull request title: **RE-11 closest match first, error text as written, and step links any AI can open**.

Needs nothing else in the series.

## Part 0: plan

Read `published_search` in the MC-13 migration, `openbuilds_search`, `readBuildRef` and `get_piece`. With the fixtures, run these and write down what comes back today:

- "Google Sheets duplicate rows retry receipt import";
- an error message with a code, a file name and a line number in it;
- one word spelt wrong;
- a step's own title.

Expect the first to find nothing: `websearch_to_tsquery` joins words with AND, so one step has to hold all six.

## Part 1: matching

One new version of `published_search`, for Miles:

- **Any of the words can match.** A step holding more of them comes first, then one where they sit closer together, with words in a title or prompt counting for more than words in a file. Then newest. The same words always give the same order.
- **Error text is matched as written.** Codes, paths, file names, versions and anything in quotes go through an index that leaves words alone (`simple`, or trigrams where part of a word has to match). English endings are for sentences.
- **A near miss is found** when nothing else is: `pg_trgm`, if the project has it or can. Say in the migration what it needs.
- **At most three steps from one build** on a page.
- Everything the gate refuses today is still refused. No like, save, rebuild or person touches the order. Change the comment that says nothing ranks, in the SQL, the tool description and the contract: search orders by the words typed, and by nothing else.

`EXPLAIN` it in the migration's header, on the fixture scaled up. Until it is applied, the old search answers.

## Part 2: what a match says

`openbuilds_search` returns steps first when asked for steps (`kinds`), and for each: why it matched, in words the server fixes ("same error text", "4 of your 6 words, in the prompt"); the harness, model and tools it was made with; and what it needs that sits elsewhere in the build. Never "best", "recommended" or a number out of a hundred.

Nothing found is "No close match", never "nobody has solved this".

## Part 3: links

- `get_piece` takes a step's address (`/b2/<slug>#node-<id>`), a session's and a part's, as `get_build` takes a build's. Only OpenBuilds' own addresses. A piece since removed says so and offers the build.
- A build's address with a piece in it, given to `get_build`, says which piece it names.

## Part 4: help posts

`prepare_help_post` has what they are doing, expected, observed and attempted. Add `exact_error`, `made_with` (harness, model, versions), `example` and `removed` (what was taken out for privacy, in a few words), and show each on the post under its own plain label. The step they were on goes in `piece_refs`, as now.

The site's own Ask for help window takes the same fields, all optional.

## Part 5: tests

Part 0's four, before and after. The order doesn't change when likes do. An error code isn't stemmed. A hidden build, a draft and a reported build never appear. Every form of address, and one from another site.
