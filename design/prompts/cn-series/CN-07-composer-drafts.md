# CN-07: answers and imports arrive connected

Look at `page/composer-*` and `page/drafts-*`. Pull request title: **CN-07 answers and imports arrive connected**. Branch `cn-07-composer-drafts`.

## Part 0

Plan file `design/audits/cn/cn-07-before.md`. Record:

- the composer's breadcrumb ("Drafts");
- posting (`PublishControl`, `PublishSheet`);
- `DraftsView`'s Sessions rows;
- the connector's import;
- MV-03 `edgeStack`.

## Additions

**H10. Answering a topic (F0 choice 2).**
- What it shows: a draft opened from "Answer with a build" shows "· Answering ‘<topic>’" after the breadcrumb, in its meta style. The topic's name links back.
- What posting offers: Post and reply (primary) and Post. Post and reply posts the build and its reply in one act (CN-00 group). Answered stays the asker's choice.
- Host: the breadcrumb, then the posting window's buttons.

**H34. Imports arrive tagged.**
- What happens: on import, a file one step makes and a later step reads gets MV-03's tags and LC's "Used in" automatically.
- In Drafts: the session row's meta reads `<harness> · <date> · In <n> drafts`.
- Host: the row's meta element.

**A dataset used in other builds.**
- What it shows: the dataset tile's existing meta gains `· in <n> other builds`, linking to Builds filtered by that dataset.
- Shown only above 0.

## Fit

Film:

- the composer from a topic, and normally (normally must match the baseline);
- the posting window;
- Drafts with an import.

Report the F table.
