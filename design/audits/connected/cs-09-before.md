# CS-09 plan

## Assumptions (checked on disk before any code)

- `startRebuild`, `getRebuildDraft`, `changeSet`, `matchNodes`, `serialiseChangeSet`, `rebuildReadiness` in `src/lib/build/rebuild.ts`. Found, as described.
- `RebuildCredit.tsx`. Found at `src/components/brand/RebuildCredit.tsx`, not under `build/`.
- The `/rebuild/<slug>` route in `src/pages/site/rebuild/`. Found: `RebuildPage.tsx`. It is not a stop page in name only: it forks, then draws a decision page (`RebuildView`: family, changes, readiness, Publish rebuild / Keep as draft) and sends the reader to `/compose/<id>?from=rebuild` only on "Keep as draft".
- "The rebuild's composer" is the `BuildList` composer. **Not true.** `ComposeRoute` sends any draft with a parent, or any `?from=` address, to the legacy `ComposePage`. The `BuildList` composer (`SandboxPage`) has no rebuild support at all: no `useRebuildDiff`, no marks, no Δ lines, no note, no `rebuildReadiness` in its Post step. The legacy workspace has `NodeTree` treatments (`inherited`, `changed`, `added`, from `useRebuildDiff`), a `RebuildSection` in `PublishControl`, and an optional note.
- Menu items pass a hash to `/rebuild/<slug>` (`#node-`, `#session-`, `#part-`). Found in `BuildPage.tsx` (`onRebuild`, `rebuild:`). Nothing reads the hash after the fork.
- The note is required. **Not true today.** `publishRebuild` and `RebuildSection` say the note is optional, on purpose. This prompt reverses that.
- A title-only rebuild is hidden from the feed and Builds. **Not true today.** `rebuildReadiness` only refuses an unchanged copy; title, cover and sequence changes are "not a change", so a title-only rebuild cannot be posted at all. The prompt says it can, but is hidden.
- The note and first Δ line travel with the rebuild. The note is `builds.rebuild_note` and is already selected on card columns. The Δ line is **not stored**: `deltaLine(serialiseChangeSet(changeSet(source, draft)))` is computed from both records on the build page only. Showing it on Home cards, Activity and profiles without reading two records per card needs a stored column. CS-09 has no migration, so those places show the note only, and the Δ line is a question for Miles.
- A rebuild started from a comment can reply there. **Not found.** `post_attachments` carries a rebuild attached to an OpenBuilds reply (`listRebuildsMadeInReply`); `build_comments` has no link to a rebuild, and CS-09 has no migration to add one.
- `build_comments` carry suggestions (CS-07, applied). Found.
- `npx tsc -p tsconfig.app.json --noEmit` is the type check (`tsc --noEmit` checks nothing), per CS-08.

## Plan

- Part 0: this file.
- Part 1: `/rebuild/<slug>` forks (or reuses the draft) and goes straight to the composer, carrying the piece from the hash -> verified by `RebuildPage.test.tsx`.
- Part 2: one marks model, `rebuildMarks(source, draft)`, from `matchNodes`: Changed, Added, Removed, Moved, Unchanged, Unsure -> verified by `rebuildMarks.test.ts`. Drawn where the workspace draws a rebuild.
- Part 3: `rebuildReadiness` needs the note; `isTitleOnly` decides what the feed and Builds leave out -> verified by `rebuild.test.ts`.
- Part 4: not built (needs a column that links a rebuild to a comment). Reported.
- Part 5: "3 rebuilds" list under the build page's comments, from `listRebuilds` and `rebuild_note`.
- Part 6: `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`.
