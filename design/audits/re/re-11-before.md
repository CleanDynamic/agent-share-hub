# RE-11 before: search that finds the right step, and links that open one

Read on the session's branch after RE-10, 29 December 2026.

## Part 0: four searches, before and after

On the steps `supabase/tests/re11-closest-match.sql` makes.

| Search | Before | After |
| --- | --- | --- |
| Google Sheets duplicate rows retry receipt import | Nothing. No step holds all seven words | The step with six of them, then the others by how many they hold |
| Error [ERR_MODULE_NOT_FOUND]: Cannot find module ./src/lib/orders.ts:42 imported from server.ts | Nothing. The line number alone rules it out | The step with that error, at line 118 of the same file |
| reciept | Nothing | The step about receipts, and it says it is a near spelling |
| One row for each receipt | That step, among whatever is newer | That step first |

## Assumptions

| Assumed | Checked | Found |
| --- | --- | --- |
| The text index is used today | `EXPLAIN` as a visitor, on 40,000 steps | **No.** Row level security stops it, since the match operators are not leakproof. Every search read every step: 5 seconds there |
| So a caller's own rights can do the matching | The same | No. `published_matches` does it as its owner, applies MC-13's gate itself, and returns ids. The text is still read under the caller's rights |
| `pg_trgm` is there | RC-P07's migration | It asks for it. Without it a near spelling finds nothing and the rest works |
| A near spelling is one similarity number | `word_similarity` on common slips | No. "reciept" is only 0.375 like "receipt", less than "invoice" is like "voice". Two letters swapped is looked for by itself |
| Three steps a build can be kept page by page | Offsets | Not and keep one order. It is three in the whole answer, with the rest counted |
| A line number should match | The error above | No. Lines move, so it is left out |
| A missing function reads as "not available yet" | `publishedFailure` | **No.** It knew only five-character codes, and PostgREST's is eight. MC-13 had the same fault |
| A private dataset row stays private | WD-09, `published_piece` | **No.** `get_piece` and `export_reuse` returned rows the page hides, and search matched them. Fixed in the server and in the new search |
| Parts can be read | `published_build` | Not at all. `published_place` reads one part or session |

## Plan

- Part 1: `20270119120000_re11_closest_match.sql` -> verified by: `supabase/tests/re11-closest-match.sql` and MC-13's own test, both on a local replay
- Part 2: `whyMatched` and the new fields of `openbuilds_search` -> verified by: `published.test.ts`
- Part 3: `readPieceRef`, `readPlaceHash`, `published_place` -> verified by: `published.test.ts`, every form of address
- Part 4: four fields on `prepare_help_post`, and "Add more detail" in Ask for help -> verified by: `proposals.test.ts` in both places, `NewPostWindow.test.tsx`, pictures
- The order: how many words, then how many in a title or prompt, then how close together, then newest
