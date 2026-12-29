# RE-13 Part 0: before Make this with my AI

29 December 2026. No migration: signed in, it keeps what RE-12's does, and works before that is applied.

The build page was pictured at 1440 and 390. The side panel is Details, then What you need. On a phone What you need is under every step, so nothing near the top says how to make the build. The step viewer shows one step at a time at both sizes, with its frame, its card and its panel or block.

## Assumptions

| Question | Taken |
| --- | --- |
| Where the button is on a phone | Between the post and the steps, not under a hundred of them. The picture's fixed panel has no dock; the page has one, so nothing is fixed over it |
| Whose words the bar copies | Signed in, their own copy of the step, from when they started (RE-12). In a browser, the page as it is now |
| What the card shows while making | The same words the bar copies, with what they typed marked in place |
| Yes and No on the picture's third phone | The prompt's words: As expected, Not as expected, Skip |
| Opening a step to read it while part way through | No bar. It is there from Follow on this page or Carry on |
| Moving with the arrows or a swipe | Shows the bar for that step. Where they are only changes when a step is done |
| A piece inside a step | Made with its step, as RE-12 has it |
| Which tools are connected | Asked for when the menu opens, so the page asks nothing more to load |
| A variable named like a key | Filled in while the page is open, and never kept |
| Signed in before RE-12's migration | Kept in this browser, and says so |

## Plan

- Part 1: `MakeThis.tsx` over What you need; `makeUse` in the piece menu -> verified by: `make.test.tsx`, `pieceMenuModel.test.ts`
- Part 2: `pageSteps.ts` (which steps, and their copies, held to RE-12's shared cases), `local.ts` and `moveLocal.ts` (this browser, and across on signing in), `useMaking.ts`, `MakingBar.tsx` in the step viewer -> verified by: `pageSteps.test.ts`, `local.test.ts`, `MakingBar.test.tsx`, `e2e/your-ai/making.spec.ts`
- Part 3: `wholeText.ts` from the page's own steps -> verified by: `text.test.ts`, `pageSteps.test.ts`
- Part 4: every choice signed in and out, one variable in three prompts, 100 steps at 390 against today's page, Not as expected then help, the keyboard -> verified by: the same walk
