# RP-05 plan

Written against `a2fd152b` (RP-04, on the same branch). RP-02's migrations are applied; everything here still works without them: with no Repost button there is no window to attach work in, and a reply attaches work as it does today.

## What is there today

- **The menu is already its own module.** `AttachWorkMenu.tsx` holds `AttachWorkContent` and the button that opens it; the reply box and the phone's reply bar both use it. A draft already opens into its sessions and its steps, with the tiles of a step under it, as ticks.
- **The copy is already made** by `attachmentPayload` (`attach.ts`), and `createRepost` already sends each post's own work through it, with every copy in the one check for keys.
- **A reply says what it holds in a small box**: a name, where it is from, and "You are sharing this step only". No tile.
- **A reader sees a draft's copy in a reply** as a full piece with "No longer in the build" under it, which is wrong: it never was in one they could open.
- **The words card draws nothing of the writer's own.** `ownPieces` (`chain.ts`) already says which pieces those are.
- **A draft's copy keeps the draft's address** (`source.buildSlug`), so every reader's page is sent it. The address opens nothing, but nobody needs it.
- **A session's copy has no numbers.** It says neither that it is Session 2 nor that its steps are 3 and 4.
- **A session over 120,000 bytes loses its steps** and keeps the words of its prompts, and nothing says so.

## Assumptions

1. **What the box shows is what readers get.** A draft's piece in the box is drawn from the same function that makes the copy to be posted, never from the draft. The copy is made again when it is posted, so an edit in between is in it.
2. **`attach.ts` changes a draft's copy in three ways, all in the copy itself**: no address of the draft; a session's own number and its steps' numbers; and, where a session is too long, how many of its prompts are kept. Copies already stored are read as they are.
3. **Too long to copy whole**: a session keeps the words of its prompts, as today, and says so in the box, on the tile and when it is opened. If those are still too many, it keeps the first of them that fit and says how many of how many. A single step that is too long by itself can't be cut without changing it, so it is refused in words, in the box and when posting.
4. **"Draft, 24 Dec" is the day of the post it is in**, which is the day the copy was taken. A day of another year says the year.
5. **Whether a draft has since been posted is asked of the build, by its id**, with the page's other builds. The policies answer nothing while it is a draft. Its owner is answered, and sees "Draft" like everyone else.
6. **One tile, drawn in one place** (`OwnWork.tsx`): in the window, in the reply box, on the card, in the card being checked, in replies and in topics. A copy is drawn by `PieceView` from the copy. Live work is drawn by the tiles RP-03 made for originals.
7. **Posted work in a reply keeps the piece it has today**: whole, live, with "Open in <build>", its menu and Use this. Only a draft's copy changes there. Report, Hide and the piece's menu stay on both.
8. **A copy opens in a full-screen dialog of its own** until RP-07's reader exists. It has no address, so Back leaves the page as it does from any other dialog.
9. **A kept draft of a repost holds the pieces' ids only**, never a copy. The copy is made again when the window opens.
10. **Work counts as words**: with a piece in the window it is a post, leaving asks "Keep these words?", and Undo puts the pieces back with the words.
11. **A second post in the window is RP-06.** Picture 11's second post isn't drawn here; its step is attached to the first.

## Plan

| Part | What changes | Verified by |
|---|---|---|
| 1 | `attach.ts` (the copy); `src/lib/reposts/ownWork.ts` (what a piece is, for every place that draws it); `OwnWork.tsx`; `AttachWorkMenu` takes a button and a Done; `RepostWindow`, `draft.ts`, `sending.ts`, `RepostProvider`, `spaceDraft.ts`; `ReplyBox` and `PhoneReplyBar` show the tile | `attach.test.ts`, `ownWork.test.ts`, `RepostWindow.test.tsx`, `draft.test.ts`, `ReplyBox.test.tsx`, `PhoneReplyBar.test.tsx` |
| 2 | `cardWork.ts` asks whether the draft is posted; `postCardModel.ts` marks a copy; `WordsCard` draws own pieces after the original; `AttachedStep` draws a copy as the same tile | `cardWork` and `postCardModel` tests, `WordsCard.test.tsx`, `AttachedStep.test.tsx` |
| 3 | `CopyReader.tsx`: Close, where it is from, every step open, Copy, Add to a draft; `PieceView` numbers a session's copy; `addPieceToDraft` takes a session's copy | `CopyReader.test.tsx`, `PieceView` tests |
| 4 | Nothing on a copy reposts it; the post's own Repost passes on the post | `CopyReader.test.tsx`, `e2e/reposts/rp-05.spec.ts` |
| Checks | `e2e/reposts/rp-05.spec.ts`, scenes `11`, `12`, `17`, `18`, pictures at 1440, 1180, 900 and 390 in both themes | the walk |
