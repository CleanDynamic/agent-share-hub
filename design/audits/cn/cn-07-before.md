# CN-07 before: answers and imports arrive connected

Read on the branch after CN-06. Fixture pages: `sandbox`, `sandbox?build=wd`, `sandbox?build=ca25&show=confirm`, `vision-drafts`, `connected?shot=imports&build=grouped`.

## What is there

- **The composer's breadcrumb.** `Breadcrumb` draws the trail's parent only: "Drafts", 13 `--label`, underlined, in the band above the title row. Desktop only; a phone has none. A draft made in reply (CM-06) said "Replying to '…'" in a filled box above the columns.
- **Posting.** The composer posts through `PublishChecklist` and then `PublishConfirm` ("Post <title>?", Cancel and Post; an `ActionSheet` on a phone, and `PhoneEditor` has its own). `PublishControl` and `PublishSheet` are the older control, on the rebuild page only. Posting a reply draft always posted the reply; there was no choice.
- **Drafts' Sessions rows.** `sessionMeta`: `<date> · for <draft> · In <n> drafts`. No harness (Synth 10).
- **The import.** `groupRows` writes each prompt with the files sent with it, made by it or left loose. Content sent twice is a link (`sent_again`). A made file a later step names is only a suggestion. A composed draft's `links` become uses in `_shared/format/draft.ts`; one from a made file was written as an `output`, which no tag is drawn for.
- **MV-03 `edgeStack`.** Lays the tags out. What they are comes from `stepEdgesOf`, from each step's `uses`. LC's "Used in" reads the same uses, so a use written on import gives both.
- **A dataset's tile.** `DatasetTileBody`: the description, then "CSV · 240 rows · 4 fields" with the access at the right.

## What the additions extend (F0)

| Addition | Choice | Host |
| --- | --- | --- |
| H10 Answering | 2 | the breadcrumb |
| H10 Post and reply | 2 | the posting window's buttons |
| H34 tags and Used in | 1 | the step's own `uses` |
| H34 harness | 1 | the session row's meta |
| Dataset in other builds | 1 | the dataset tile's structure line |

## Plan

1. A note after the breadcrumb (`useCrumbNote`). The box above the columns goes. On a phone the same line stands above the list.
2. `PublishConfirm` and the phone sheet take `answering`: Post and reply (primary) and Post. A reply that didn't send can be sent again alone.
3. `groupRows` gives a later prompt a file use when it was sent the same content an earlier step made, or its words name that file exactly. The one-prompt add and the composed draft's links do the same.
4. `sessionMeta` starts with the harness.
5. `dataset=<id>` on Builds, and the count asked with that same filter.

## Assumptions

- "Reads" is exact facts only: the same content hash, or the file's name word for word in the prompt. Nothing is guessed. A file of the same name the builder sent, whose content can't be compared, stays their own.
- Content made in an earlier session is tagged only when the new session goes after everything (no parts, nothing replaced); otherwise it stays the link it was.
- "That dataset" is the dataset and its copies: a tile brought from another build carries the source's id.

## Fit (after)

Films in `design/audits/cn/cn-07/`: `composer/`, `window/`, `drafts/`, `dataset/`, `import/`. The composer opened normally has the same regions and size as before, at 1440 and 390 in both themes; so does the posting window.

| Addition | F0 | Host component | Spacing token | Type step | Host height before, after | F0 to F8 |
| --- | --- | --- | --- | --- | --- | --- |
| H10 Answering | 2 | `BreadcrumbView` | 4 (`space[1]`), a word's gap | 13 `--label` | 24, 24 | holds; on a phone there is no breadcrumb, so it is a line above the list |
| H10 Post and reply | 2 | `PublishConfirm`'s footer; `ActionSheet` | the footer's own 8 | the buttons' | window 502, 502; phone sheet 210, 266 | holds; one primary |
| H34 tags and Used in | 1 | `EdgeTabs`, the output's row | none added | none added | the step gains the 8 every tagged step has | holds |
| H34 harness | 1 | the row's meta | none | 13 `--label` | 56, 56 | holds |
| Dataset in other builds | 1 | `dataset-structure` | none | the line's | 18, 18 at 1440; 18, 54 at 390 | partly: at 390 the line already cut its own facts, so with a count it wraps rather than hide it |
