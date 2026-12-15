# CN-01: leftovers

Pull request title: **CN-01 leftovers out**. Branch `cn-01-cleanup`.

## Part 0

Plan file `design/audits/cn/cn-01-before.md`.

- **L1:** find every import of `CompletenessPanel` and `ComposeFrame`. If no route reaches them, list them as dead code.
- **L2:** find what draws "completeness 86 · 41 reproduced" on Activity (`ActivityView.tsx`, `activityModel.ts`).
- **L3:** list the routes that reach `Upload.tsx` and `ContentDetail.tsx`.
- **L4:** ask Miles to decide two pairs from CONNECTIVITY section 11: Rebuild or Remix, and Use this or Accept. Write his answer down. Without one, keep today's words.

## Part 1

- **L1:** delete the panel if no route reaches it; otherwise remove it from the composer.
- **L2:** remove the line from Activity's rows and from its data read.
- **L3:** redirect `/upload` to `/compose` and the old content address to `/b2/<slug>`. Then delete the pages and their tests.
- **L4:** if Miles chose new words, change them in CONNECTIVITY and in every `*_COPY` object.

## Part 2: fit

Film Activity and the composer before and after with `fit.cjs`, and compare with `page/activity-proposed.jpg`. F5 applies: where a line goes, its row closes up, with no gap left behind. Report the F table.
