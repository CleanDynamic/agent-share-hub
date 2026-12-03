# CS-06 plan

## Part 0: where each address is read and written today

Checked on disk at `d4f4d7e` on main (CS-05 merged).

| Address | Read today | Written today | Change in CS-06 |
| --- | --- | --- | --- |
| `#node-<id>` | `BuildPage.tsx`, the `useEffect` on `hash` | `pieceActions.tsx` `pieceAddress`, `BuildSteps.tsx` `GoToStep`, `PostBody.tsx`, `PhoneBuild.tsx`, `resolveTarget.ts` (a `node` notification), `LibraryPage.tsx`, `PostPieceActions.tsx` | the same effect, now through `parseAddress`; writers call `pieceAddress` |
| `#session-<key>` | same effect: the session's first step is rung, its head is not focused and a folded session is not opened | `pieceAddress`, `LibraryPage.tsx` | opens the session, scrolls to its head and focuses it |
| `#part-<key>` / `#workstream-<key>` | same effect (`#workstream-` since CA-17; `#part-` since CS-05): the part's `step-<key>` element is rung | `pieceAddress` | opens a folded part, head scrolled to and focused; `#workstream-` stays read |
| `#comment-<id>` | nowhere | nowhere | `Comments.tsx` scrolls to the row and rings it |
| `#comments` | `Comments.tsx` (`wantsComments`) | `EngagementRow`, `reports.ts`, `resolveTarget.ts`, `LibraryPage.tsx` | unchanged; recognised by `parseAddress` |

## Assumptions (checked at `d4f4d7e`)

- `pieceAddress(size, build, piece)` already exists in `src/components/build/pieceActions.tsx` (CS-05). Found. It now calls the new `pieceAddress(slug, piece)`, so there is one writer.
- The only reader of `#node-` is the effect in `BuildPage.tsx`. Found. It is rewritten around `parseAddress`; no second reader is added. `Comments.tsx` keeps its own `location.hash === "#comments"` test, which `parseAddress` now answers.
- Sessions and parts fold in `StepsList` (`foldedKeys`, `foldedParts` in `BuildSteps.tsx`). Found, local state. The focus effect already opens the session that holds a targeted step; a part and a session head had no such path.
- A session head is `[data-session-key=<key>] [data-testid="session-head"]`; a part is `[data-workstream-group=<key>]` with `id="step-<key>"`. Found.
- A comment row is `article[data-comment-id]`. Found.
- Snapshots (CS-07, CS-11) do not exist yet. The prompt's "button that opens the snapshot" has nothing to open today; see the report.
- `npx tsc --noEmit` checks nothing (`tsconfig.json` has `files: []`); the real check is `npx tsc -p tsconfig.app.json --noEmit`.

## Plan

- Part 1: `src/lib/build/addresses.ts` -> verified by: `addresses.test.ts`.
- Part 2: `BuildPage` reads through `parseAddress`; `StepsList` opens, scrolls and focuses a session or part head; `Comments` scrolls to and rings `#comment-`; the map selects the piece; a removed piece shows the one line -> verified by: `BuildSteps.reader.test.tsx`, `Comments.test.tsx`, `BuildPage.test.tsx`.
- Part 3: writers call `pieceAddress` -> verified by: the notification, Library and post suites.
- Part 4: Playwright `e2e/tier3/addresses.spec.ts`, `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`.

## Found while building

- The reader effect in `BuildPage.tsx` depended on `postLinks`, which `useReaderPostLinks` returns as a new object every render. Any `#node-`, `#session-` or `#part-` address on a build with parts or sessions made the effect call `setFocus` on every render (the focus counter reached 180 within a second). It now depends on `postLinks.firstStep`, which changes only with the build.
- `Comments` reports a missing comment through `onCommentGone`; the page keeps that line until the hash changes.

## Where each link is written now

| Place | File | Writes |
| --- | --- | --- |
| Copy link in the piece menu | `pieceActions.tsx` | `pieceAddress` for step, session, part |
| A comment notification | `resolveTarget.ts` | `#comment-<id>` (was `#comments`); `#comments` without an id |
| A step notification | `resolveTarget.ts` | `#node-<id>` through `pieceAddress` |
| The admin Reports list, a comment report | `reports.ts` | `#comment-<id>` (was `#comments`) |
| A Library item's Open, and its menu's Comment and Suggest | `LibraryPage.tsx` | the piece's address (was the build's top, or a hand-built string) |
| A post attachment's Suggest an edit | `PostPieceActions.tsx` | `#node-<id>` through `pieceAddress` |
| A post's "From step" line on the build page | `PostBody.tsx` | `pieceHash` |
| The phone What you need row, the List's file row | `PhoneBuild.tsx`, `BuildSteps.tsx` | `pieceHash` |
| Feed items (`FeedPost.tsx`), Home and Activity cards | no change | they point at a whole build and carry no piece |
