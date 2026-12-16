# PV-02 before: the phone viewer

Main with PV-00 and PV-01 merged (`9c8e29f`).

## Assumptions

- **The existing viewer's swipe code.** `MediaViewer.tsx` `Body` (`onPointerDown` / `onPointerUp`): a sideways swipe over `VIEWER_SWIPE` (50) moves, a swipe down over `VIEWER_SWIPE_CLOSE` (80) closes; it reads the end of the gesture only. PV-02 needs a track that follows the finger, so the phone layout has its own pointer handlers (`PhoneViewer.tsx`), with the same two distances from `viewerRecipe.ts`.
- **The phone sheet patterns.** `FullPromptWindow`'s phone sheet is a bottom sheet through `PhoneBottomSheet`. The viewer does not open a sheet in PV-02; PV-03 opens a step's window from the Map.
- **The comment box.** `Comments`' box is the `Composer` (`Comments.tsx:414`), private to that file and tied to its work attachments. It cannot be drawn alone. The part that is the box is `TextBox` (`commentControls.tsx:20`), exported, and the posting is `addComment` + `appendComment` + `updateEngagement` + `bumpPartCount` (`Comments.tsx:269`). The viewer's box (`CommentBox`) is `TextBox` and `Post`, posting through those same four calls.
- **Where the pill row's fill comes from.** The head bar's control fill is `t.control` (`src/lib/theme/tokens.ts`); the phone build page's row uses `t.module`. The pills use `t.control`, as the README says.
- **The actions.** `useSaveAndShare` (Save and Share) is used as it is. Like was written inline in `EngagementRow`; it is now `useBuildLike` (`src/components/social/useBuildLike.ts`), which `EngagementRow` calls too. Rebuild is `navigate("/rebuild/<slug>")`, with the sign-in redirect, as `BuildPage.tsx:1259` does.
- **The step line.** `StepLine` in `PostBody.tsx` was private; it is exported, with an optional ink.
- **The caption.** `PostBody` draws the post's own blocks (reference links included); it takes an optional type scale so the caption can be 16 on 22 at 600 in the picture ink.

## Plan

- Part 1: the frame -> verified by: `pv02.phone.test.tsx` (track, items, Map last, Up and Down); the phone walk.
- Part 2: the bottom block -> verified by: `pv02.phone.test.tsx` (recipe numbers, counts, none for zero); frames.
- Part 3: the caption opens -> verified by: `aria-expanded` test, frame `03-caption-open`.
- Part 4: open, end, close -> verified by: swipe tests; frames `08-end`, `09-closed`.
