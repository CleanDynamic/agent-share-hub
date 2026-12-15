# CN-07: the composer and Drafts close the loop

Look at `page/composer-proposed.jpg` and `page/drafts-proposed.jpg`. Pull request title: **CN-07 answers and imports arrive connected**. Branch `cn-07-composer-drafts`.

## Part 0

Plan file `design/audits/cn/cn-07-before.md`. Record:

- how the composer opens a draft;
- the posting window (`PublishControl`, `PublishSheet`);
- `DraftsView.tsx`'s Sessions rows;
- the connector's import (`addSession.ts`, `buildFileImport.ts`);
- MV-03's `edgeStack`.

## Additions

**H10, composer side. Answering a topic.**
- What it is: a draft opened from "Answer with a build" keeps its origin. At the top of the List it reads "Answering ‘<topic>’ in <space> · Open the topic".
- Posting offers "Post and reply" as the primary button and "Post" as the default. Post and reply posts the build and its one reply in one act (CN-00 group id).
- Answered stays the asker's choice.
- Host: the List's head, above Session 1.
- Sits: the composer's notice recipe, with the same left edge as the session header.
- Size: one line.

**H34. Imports arrive tagged.**
- What it is: on import, a file that one step makes and a later step reads gets MV-03's tags and LC's "Used in" automatically.
- The session's row in Drafts shows its harness and date, plus the output chip and "Made in Step 1, used in Step 2".
- Host: the Sessions row.
- Sits: the row's second line keeps the row's height step: at most one extra line.

**A dataset used in other builds.**
- What it is: on a dataset tile and in its window, "Also used in <n> builds", read from `useRelations`. It opens Builds filtered by that dataset.
- Host: the tile's description row.
- Size: meta size.

## Fit

Film:

- the composer opened from a topic;
- the composer opened normally (it must match the baseline);
- Drafts with a fresh import;
- the posting window.

Report the F table.
