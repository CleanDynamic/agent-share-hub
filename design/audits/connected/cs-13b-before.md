# CS-13b plan

## Assumptions (checked on disk before any code)

- CS-13 (PR #561) is not merged; main is `814a3d3`. CS-13b is stacked on the session's own branch `claude/admiring-hamilton-j0r6ko`, after CS-13's commits. A separate PR from the same head branch cannot be opened (see Questions in the report).
- **Library** `src/pages/site/library/LibraryView.tsx` (`ItemRow`, testId `library-tile`): draws `PieceTile` from the saved snapshot. A session shows its prompt text as one tile, a part as one tile. Short.
- **Comment quote and suggestion** `src/components/social/CommentWork.tsx`: `WorkTile` (~line 168) draws `PieceTile` from `readSnapshot(comment.snapshot)`; `WorkBox` (~line 325, composer) draws the quote and the suggestion being written as `PieceTile`.
- **OpenBuilds attachments** `src/components/post/PostCard.tsx:142` `AttachmentView` -> `src/components/post/AttachedStep.tsx` -> `PieceTile`. `PostCard` is drawn by Home (`HomeView`, `PhoneHome`), `OpenBuildsFeedView`, `PostView`, `PostReplies`, `ReplyBox`, `NewPostWindow` and saved posts in `LibraryView`, so one change reaches them all.
- **Composer** `src/pages/site/compose/UseThisPanel.tsx` (~55, `tile()` for the was, suggestion and now versions) and `src/pages/site/openbuilds/SuggestionEditor.tsx` (~27): both `PieceTile`.
- **Add from Library** `src/pages/site/compose/AddFromLibrary.tsx`: rows from `rowsFor` (`libraryWindowModel.ts:61`) stay as the picker; a selected step shows detail (`item`, line 79) but a session or a part shows nothing under the list.
- `PieceTile` is read by exactly those six files (grep); `SessionSnapshot` and `PartSnapshot` are read by `savedItems.ts`, `lib/openbuilds/attach.ts` and `lib/build/fromLibrary.ts`.
- **How CS-02 draws the read-only List**: `StepsList` (`BuildSteps.tsx:579`) gives `BuildList` (compose) `reader: true` with `steps`, `groups`, `dividers(..., "reader")`, `emptySessions`, `names`, `results`, `collapsed`/`onToggleCollapsed`, `parts` and no-op maker callbacks. `PieceView` hands the same props to `BuildList`, with the piece's slice of the build's steps; numbers stay live because the steps are the build's own `ReaderStep`s.
- **Collapse motion**: CS-03's `PostGroup` (`pages/site/build/PostGroup.tsx`).
- **Size limits**: comment and post attachment copies are capped at 262,144 bytes (`SNAPSHOT_MAX_BYTES`, `lib/social/work.ts:35`; `pg_column_size(snapshot) <= 262144` in the CS-07 and UX-04 migrations); saved items cap only the note (2,000 chars). Full session copies add each step's text; a session over 256 KB is refused for a comment and a post, not for Library.
- **Shared read**: the build page reads `["build","getBuildBySlug",slug]` and `["build","getMediaForBuild",id]`; `PieceView` reads the build once per slug through one query key, so any number of pieces from one build on a page is one read.

## Plan

- Part 0: this file -> verified by the greps above.
- Part 1: `src/components/build/PieceView.tsx` over `BuildList` read-only, with `readerViewOf` (one function the build page and the pieces share) -> `PieceView.test.tsx`.
- Part 2: Hide steps / Show n steps; starts open; per visit; no motion with reduced motion -> `PieceView.test.tsx`.
- Part 3: live read per build; saved copy when a draft or removed (with "No longer in the build"); `sessionSnapshot` keeps nodes; old copies draw prompts with "Saved before full copies were kept"; size report -> `savedItems.test.ts`, `PieceView.test.tsx`.
- Part 4: the five places use `PieceView`; `PieceTile` and its tests deleted when unread.
- Part 5: tests, dev page states, screenshots, Playwright on `fakeDb`, `npm test`, `npm run lint` (touched files), `npx tsc -p tsconfig.app.json --noEmit`.
