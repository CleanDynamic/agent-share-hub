# CS-11 plan

## Assumptions (checked on disk before any code)

- CS-10 has merged. Found: main is at `9a4e05d`, with CS-10 in it.
- "`rc_notify` and every migration that changes it". Found in `20261001200000` (written), `20261025120000` (access), `20261111120000` (UX-15: block and preference early returns; the body this migration extends).
- "New kinds ... using the same mechanism the existing kinds use (a kind column or `target_type` check)". The kind is `notifications.notification_type`, free text with no check; `target_type` has the check (`20261031120000_sv20_notifications.sql` finds it in the catalogue). The new kinds need no new `target_type`: a suggestion leads to its comment (`build_comment`), a used step to the new build (`build`). `node` would have been wrong: UX-15's `notification_pref_key` reads `node` as a saved-item row.
- "`post_reply` is new". **Not true.** UX-04 already writes `post_reply` (and `post_thread`) from `rc_notify_post_reply`. Only its words change, in the app ("replied to your post").
- "`source_ref` on posted nodes". Found: SV-17's `source_ref ->> 'node_id'` (indexed) names the node a piece was copied from. Rebuilds use `source_ref.local_id`, so they are not mistaken for it, and the parent build is skipped anyway (the builder hears `rebuilt`).
- "A report that hides a comment later deletes its unread notification". Three functions hide a comment (`rc_resolve_report` variants in `20261001190000`, `20261108140000`, `20261108160000`). One trigger on `build_comments.is_hidden` covers every path.
- "Savers hear only that a saved build was edited". SV-20 sends savers `rebuilt`, `reproduced` and `solution` only (never comments). There is no "edited" notification in the database; "edited" is Library's `sourceVersions` state. The page still drops any saver row of a comment kind, as a guard.
- "Mute on the build's row menu". There is no row menu today: a row is one link. A menu is drawn beside the link, never inside it.
- `resolveTarget.ts` has no step numbers. Added `stepNumbers.ts`: `stepNumberOf` runs `buildSteps` over the build's placed nodes as they are now.
- `npx tsc -p tsconfig.app.json --noEmit` is the type check, as in CS-08 and CS-10.

## Plan

- Part 0: this file.
- Part 1: `20261206120000_cs11_notifications.sql`, written not applied -> verified by `ActivityMute.test.tsx` (migration text), `keys.test.ts` (every kind a migration writes has a key).
- Part 2: Activity rows: words, why-line, Mute menu, count, step number from the node id -> verified by `activityModel.test.ts`, `stepNumbers.test.ts`, `ActivityMute.test.tsx`.
- Part 3: `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`.
