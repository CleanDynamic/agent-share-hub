# ST-02 before: the step viewer on the phone

ST-02 was on no branch when ST-03 was started, and ST-03 to ST-05 need it, so it is built here, first, on the same branch. This file was written with ST-03 to ST-05's, after the first pass of the code and before its tests; the reads were made before the code.

## Assumptions

- **How the picture viewer's phone layout takes an item.** `PhoneViewer.tsx` drew the scrim, the track, the swipe and the bottom block in one file, each item a picture or the Map. A step has no place in it, so the frame is shared: `PhoneFrame.tsx` (scrim, track, swipe, keys, focus) takes the item's drawing, and `viewerControls.tsx` holds the pills, the rounds and the comment box. The picture viewer draws through both.
- **The step card's parts.** The window's bodies are exported and drawn alone: `TileBody`, `DecisionBody`, `AgentRuntimeBody`, `Facts`, `FieldRows`, `Section` (`PartWindow.tsx`), `GapsLine`, `ShapeRead`, `RebuildsRead` (`FullPromptWindow.tsx`), `CodeReader`, `OutputChip`.
- **The conversation.** The pictures show the build page's comment rows, so it is `Comments` narrowed to one step, not the window's `StepConversation`.
- **The leftovers.** ST-00's `No place yet` rows go under the Response.
- **The recipe wins over the picture.** The Result card is as tall as its content (README), though the picture's is taller.

## Plan

- Shared frame -> verified by: `src/components/post/media/pv02` to `pv07`, unchanged but for one import.
- Part 1, the step card -> verified by: `stepViewer/st02.phone.test.tsx`, and the phone walk's frames.
- Part 2, the bottom block -> verified by: the same file (sizes, a number moves the track, a piece's window opens above, a 0 is not drawn).
- Part 3, the conversation sheet -> verified by: the same file (heading, focus in, focus back).
- Part 4, the Result, the end and close -> verified by: the same file, and `e2e/step-viewer/film.spec.ts` (phone).
