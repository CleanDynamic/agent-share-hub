# CS-10 plan

## Assumptions (checked on disk before any code)

- CS-09 has merged. Found: main is at `7894f63`, with CS-09 and CS-09b in it.
- `PostView.tsx`, `PostReplies.tsx`, `ReplyBox.tsx`, `AttachPicker.tsx`, `StepTileEditor.tsx`, `LineUpSteps.tsx`, `PostCard.tsx`, `src/lib/openbuilds/attach.ts`. Found, in `src/pages/site/openbuilds/`, `src/components/post/` and `src/lib/openbuilds/`.
- "Every attached step is the composer's tile (CS-01)". **Not true.** `PostCard`'s `StepAttachment` was a grey box with the head and four clamped lines. CS-01's extraction has not run on this main; CS-07 already draws a piece with `PieceTile` (built from `tileRecipes.tsx` and the notepad layer `KeyText`). CS-10 uses `PieceTile`, as CS-07 does.
- "The piece menu (CS-05) on attached pieces". Found: `PieceMenu` and `PieceActionsProvider`; `PostPieceActions` serves the post's own build strip. An attached step in another build needs its own provider, so `AttachedStep` wraps one per attachment.
- **The tile's `···` did not open with a mouse.** `TileOptions` spread `useInteractive`'s handlers after Radix's own, so the menu's `onPointerDown` was replaced (the keyboard worked). This is on main, in the List and in comments too. Fixed where it lives, with a test.
- "ReplyBox can carry a suggestion of an attached piece, drawn and marked as in CS-07". **Not storable today.** `check_post_attachment` refuses a reply that attaches work that is not its author's ("A reply can attach only your own work.") and clears the snapshot of published work. A suggestion needs both, so it needs a migration.
- "Use this runs CS-08's flow against their build". Found: `/compose/<build>?use=<comment id>`, `useUseThis`, `getComment`, `markSuggestionUsed`. These read `build_comments`; a reply's suggestion is read as a comment through one adapter (`replySuggestionAsComment`), under an id that starts `reply:`.
- "A post has one state, Answered". **Not there.** `still_open` is the builder's "this piece is still open" mark, a different thing. Answered needs `openbuild_posts.answered_at`.
- "A post that attaches or links a build makes the build page list Discussed in <n> posts". Found: `listTopicsAbout` already reads the posts about or started from a build (posts, newest first, once each). The build page used it only for per-step reply counts. `DiscussedSection` (UX-07) is not drawn anywhere on the page.
- Rewards and closing dates on posts (inventory table 6): drawn by `PostCard`'s head and properties row, and by Home's still-open rows. Found. Written by `NewPostWindow`/`sendPost`; that is CS-14 ("stops writing them").
- `npx tsc -p tsconfig.app.json --noEmit` is the type check (`tsc --noEmit` checks nothing), per CS-08.

## Plan

- Part 0: this file.
- Part 1: an attached step is `PieceTile` + origin line + `PieceMenu`, in posts, replies, the reply box and the New post window -> verified by `AttachedStep.test.tsx`, `TileOptions.test.tsx`, `openbuilds-pieces.spec.ts`.
- Part 2: `ReplyBox` Suggest an edit (a step the reply is about, a published build), sent as a step attachment whose snapshot says `suggestion`, drawn marked; the step's builder sees Use this -> verified by `ReplyBox.test.tsx`, `pieceState.test.ts`, `AttachedStep.test.tsx`, `openbuilds-pieces.spec.ts`. Migration written, not applied.
- Part 3: "Discussed in <n> posts" under the rebuilds -> verified by `DiscussedPosts.test.tsx`.
- Part 4: Answered, set and undone by the author; reward, prize, price and closing-date display removed from posts -> verified by `pieceState.test.ts`, `PostCard.test.tsx`, `HomeView.test.tsx`, `ux08.p3.test.tsx`, `openbuilds-pieces.spec.ts`.
- Part 5: dev page `?shot=post&view=openbuilds`; Playwright; `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`.
