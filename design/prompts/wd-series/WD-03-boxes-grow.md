# WD-03: Boxes grow, windows grow

Read `design/prompts/wd-series/README.md` and Part 0 step 6 of `design/audits/wd/wd-00-before.md` first. Look at `design/reference/step-windows/proposed/prompt-builder-grown.png`: a 163-word prompt shown whole, and the dashed line where the window stops growing on a 900-high screen.

Pull request title: **WD-03 text boxes and windows grow with their text**. Branch `wd-03-boxes-grow`.

## Part 1: text boxes

- Every multi-line field in a window (`FieldArea`, `RefinedTextBox`, the reply field, a dataset's purpose, a check's cases, an agent's instructions) is as tall as its text plus its padding, from a minimum of four lines. It never scrolls inside and has no resize handle (`resize: none`).
- Grow it from its content on every change and on first draw, with one hook in `modalRecipes.tsx` (`useGrowingArea`), using `field-sizing: content` where the browser has it and measuring `scrollHeight` where it doesn't. No new dependency.
- A read-only box (a reader's prompt, a Notepad's text) is plain text, never a box with a height.
- Code and logs are the one exception: they keep their own viewer that scrolls sideways, never down (A-24).

## Part 2: the window

- The window is as tall as its content until it reaches `windowPlacement`'s maximum (`calc(100dvh - 2 * WINDOW_TOP)`). From there the header and footer stay and only the body scrolls. `frameStyle`'s separate `calc(100dvh - 80px)` goes, so there is one maximum.
- When a growing box pushes the caret below the body's visible edge, the body scrolls to keep the caret in view.
- The window doesn't move as it grows: its top stays at `WINDOW_TOP`.
- Phone: the sheet already scrolls as one; check the keyboard never hides the caret at 390 × 520.

## Part 3: compare and check

Film the WD fixture's prompt with `LONG` at 1440 × 900, 1440 × 700 and 390 × 844 into `design/audits/wd/wd-03/`, beside `proposed/prompt-builder-grown.png`. Run A-08 and A-24 on every window at maximal content. Tests: a 2,000-character prompt makes no element inside the body scrollable except the body; the window's height stops at the maximum.
