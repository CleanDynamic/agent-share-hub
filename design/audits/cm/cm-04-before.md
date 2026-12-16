# CM-04 before: requests for help replace Still open

Written against `claude/inspiring-newton-hgwa76` at `da4ecf0` (main after CM-03, with the CM-03 migration applied by Lovable as `drizzle/migrations/0070_cm03_kind_title.sql`). CS-07 (0065), CS-08 (0066) and CS-10 (0068) are applied too, so `openbuild_posts.answered_at`, `kind` and `title` are live; CM-01 is not (`reward_gbp` is still in `types.ts`).

## Assumptions

### `stillOpen.ts`, `stillOpenMarks.ts`, and publishing

- `stillOpenMarksOf(making, tree)` (pure) reads the marks: parts and sessions from `openTargetsOf(making)`, step tiles from `collectGaps(tree)`.
- `startStillOpenTopics` (`src/lib/openbuilds/stillOpen.ts`) starts one `still_open` post per mark not already posted. Called only from `src/pages/site/compose/stillOpenTopics.ts` (`sendStillOpenTopics`), which `ComposePage.tsx`'s `onPublish` imports lazily after the build is live.
- The publish checklist's space choice: `SandboxPage.tsx` keeps `stillOpenIn` and hands `opensIn: <StillOpenSpaces>` to the publish control; `publishChecklist` takes `opens` (the mark count) and opens the checklist when it is above 0 (`opensTitle` "Opens on OpenBuilds", `opensWords` "This opens n still-open posts").

### Where a builder marks a piece still open, and what it stores

- A step tile: the tile's `···` (`useStillOpenTile` in `StillOpenTile.tsx`): `is_gap` and `payload.gap_problem`; `StillOpenLine` says "Still open" under its title.
- A session: the session head's menu (`OPEN_REQUEST_COPY.openSession`): `sessions_meta[key].open`.
- A part: the ghost row "Ask for the next session in <part>": `workstreams[i].open`.
- All three go through `OpenRequestWindow` ("What's missing").

### Readers of `still_open` / `stillOpen` (about 470 matches over 70 files, most of them the composer's own marks)

- The feed's Still open filter: `listPosts({ stillOpen })` -> `.eq("still_open", true)`; `OpenBuildsFeedView` `OPEN_ITEMS` (All, Still open) and the phone pills; the address `?open=1` (`openBuildsFeedModel.ts`); the optimistic insert test `sendPost.ts` (`key[4]`).
- The pill under a card: `PostCard` draws "Answered" (from `usePieceState`, the post page only) or "Still open" (`card.stillOpen`).
- The build page: `stillOpenTopicsByNode` (gaps linked to their topic), `DiscussedPosts` ("Discussed in n posts").
- Writes: `createPost` sends `still_open`; `fieldsOf` sets it for the three answerable kinds (CM-03); `startStillOpenTopics`; `editPost` (no caller).
- The composer counts: `stillOpenMarksOf(...).length` for the checklist.

### `pieceState.ts` and the piece menu (CS-05)

- `pieceMenuModel.ts` holds the items and order: copy, copyLink, comment, suggest/edit, addToDraft, save, rebuild. `PieceMenu` draws an item only when the page's `PieceActions` gives its action; the builder sees Edit.
- `PieceActions` is provided by the build page (`BuildPage.tsx`), a post's step (`PostPieceActions`), Library and the reader List. The composer gives none (its tiles have their own `···` with the still-open items).
- `pieceState.ts` reads `answered_at` separately for the post page (`readPieceState`); cards in lists never know Answered.

### Other facts this prompt depends on

- `listTopicsAbout(buildId)` reads root posts attaching the build through `post_attachments` (`startedSelect`). A draft piece attached to a post keeps `build_id`, `node_id`, `session_key`, `part_key` beside its snapshot (`attachmentPayload`), so the same read finds requests about a draft's pieces.
- Per-piece lines on the List and the heads come from a context the page provides (`PieceCountsProvider` -> `usePieceCountsLine` in `BuildList`'s `TileFoot`, `SessionHead`, `WorkstreamHead`); the composer and the build page share those components.
- No "space last used" is stored anywhere. It is added as one browser-storage key, written when a post is sent.

## Plan

- Part 1: publishing posts nothing: the lazy `sendStillOpenTopics` call goes from `onPublish`, `opens` goes from the checklist and `StillOpenSpaces` from the publish control; `startStillOpenTopics`, `stillOpenTopics.ts` and `StillOpenSpaces.tsx` are deleted. A marked tile's menu in the composer gains "Ask for help with this piece" -> verified by: `publishChecklist` tests (no `opens`), a source test that `ComposePage` no longer imports the sender, `StillOpenTile` test.
- Part 2: `askHelp` in `pieceMenuModel` after Edit (step, session, part; builder only), `PieceActions.askHelp`; the build page opens Start a post with `helpDraftFor(...)` (kind Ask for help, the piece attached by reference, its stored problem as the first answer, the last-used space) -> verified by: `pieceMenuModel.test.ts`, `helpRequests.test.ts`.
- Part 3: `helpRequestsOf` (pure) from `listTopicsAbout`'s attachment rows; `HelpRequestsProvider` and `HelpRequestLine` ("Help requested for this step · 1 post, answered") in `TileFoot`, `SessionHead`, `WorkstreamHead` and an attached tile in a post -> verified by: `helpRequests.test.ts`, `HelpRequestLine.test.tsx`.
- Part 4: `listPosts({ requests, notAnswered })` by kind and `answered_at`; the address keeps `?open=1` for Requests for help and adds `?unanswered=1`; chips All posts, Requests for help, Not answered; the card's line "Not answered" or "Answered · <name> marked it", none for Discuss; "Discussions about this build" -> verified by: `posts.test.ts`, `openBuildsFeedModel` tests, `PostCard.test.tsx`, `DiscussedPosts` test, Playwright at 1440.
- Part 5: `createPost` no longer sends `still_open: true` once the kind column is live; `fieldsOf` stops asking for it -> verified by: `posts.test.ts`.
- Checks: unit tests, lint, typecheck; Playwright `e2e/community/requests-for-help.spec.ts`.
