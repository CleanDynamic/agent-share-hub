# ST-03: the step viewer on desktop

Branch `st-03-desktop`. Pull request title: **ST-03 the step viewer on desktop**.

Match `openbuilds-step-viewer-desktop.mp4` and `pictures/desktop-*.jpg`, with the measurements in the reference README's Desktop section.

## Part 0

Plan file. Record:
- how the picture viewer's desktop layout takes an item;
- how its panel eases its height between items, and how a step item uses the same.

## Part 1: the stage card

The ST-02 card at the desktop sizes:
- at most 720 wide;
- as tall as its content up to the stage less 64 at the top and the bottom;
- centred in the stage.

The arrows and the counter are the picture viewer's. The counter reads "6 / 22" on a step and End on the Result, and the next arrow is hidden on the Result. Left and Right move.

## Part 2: the panel

In order:
1. the place line with the day;
2. the title;
3. Sent with it, Made or Made by, Used in;
4. the action bar: Suggest an edit (count), Rebuild from here, Copy, Save. No Comment;
5. the heading's fact, or "No comments";
6. `StepConversation`;
7. the comment box with "Comment on Step n".

The panel scrolls inside. Numbers move the viewer; a sub-piece's number opens its window above it.

On the Result, the panel holds the build's title line, Rebuild, Like, Save, Share and the build's comments.

## Part 3: moving

Use the picture viewer's movement:
- the card slides out left and the next slides in from the right;
- the panel's old lines fade out over the first half and the new fade in over the second;
- the block's height eases, so the action bar and the conversation move smoothly.

## Checks

- **Unit tests:** layout numbers from `viewerRecipe.ts`; Left and Right; Escape; the counter's words; no Comment button in the panel.
- **Playwright:** `e2e/step-viewer/film.spec.ts` (desktop) runs. Put its frames beside `desktop-2-open.jpg`, `desktop-3-suggestion.jpg`, `desktop-4-code.jpg` and `desktop-7-end.jpg` in the report.
- **Themes:** both, at 1440 × 900 and 1024 × 768.
