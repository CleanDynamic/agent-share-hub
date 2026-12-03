# CS-08 plan

## Assumptions (checked on disk before any code)

- `build_comments.used_at` is in `types.ts`. Found (CS-07 applied: `660e42c`).
- `matchNodes` and `changeSet` in `src/lib/build/rebuild.ts`. Found. `matchNodes` also pairs a renamed step by its place in the run; a suggestion does not take that guess (the title or the text must agree).
- A "Use this" button on a suggestion. Not found: CS-07 drew "Suggestion" / "Used" only. Added to the comment's actions, to the builder only.
- The payload's credit field. Found: `payload.credit` read by `creditOf` (`src/lib/build/credit.ts`), kind `suggested`, `by` is the handle. The prompt's `{ kind: "suggestion", by: <user id>, handle, ... }` is not used; `kind: "suggested"` is kept and `by_id`, `comment_id`, `at` are added.
- The step window already prints "Suggested by @kofi · used 2 Dec" (CS-04, `CreditLine`). Found; unchanged.
- CS-07's migration lets only the comment's author update it, so the builder cannot set `used_at` directly. Not covered: `use_build_suggestion` is added in a new migration.
- `tsc --noEmit` checks nothing; `npx tsc -p tsconfig.app.json --noEmit` is the check.

## Plan

- Part 0: this file.
- Part 1: `?use=<comment id>` on the composer opens `UseThisPanel` in the Build column's strips; two or three versions; buttons from `choicesOf` -> verified by `useThis.test.ts`, `UseThisPanel.test.tsx`.
- Part 2: `takeSuggestion` writes words, model, tool and `payload.credit` in one history step; `use_build_suggestion` (migration, not applied) marks the comment; footer "1 suggestion used" -> verified by `useThis.test.ts` (credit persists with the comment deleted), `cs08Migration.test.ts`.
- Part 3: `?shot=use-this&versions=2|3` on the connected dev page; `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`.
