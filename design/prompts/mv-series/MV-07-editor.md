# MV-07 · The editor in the composer's Map tab

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** After MV-06 has merged. Read the README (decisions 2, 7, 10 and 12, house rule "The build editor's parts"), `source/MomentMapEditor.tsx.txt`, the editor half of `source/MomentMap.tsx.txt` (`editBox`, `editTile`, `editField`, the floating bar's position in `measure`, the scroller's click and Escape, `doneEditing`, `smallCopyOf`), `source/stepsViewOf.ts.txt` and `source/SandboxPage.diff.txt`. Look at pictures `07` to `10`. Pull main. Branch `mv-07-editor`. Open one pull request titled `MV-07 Map editor`.

The builder arranges the Map in the composer's Map tab with the build editor's own tools. Changes stay in the session here; MV-08 saves them.

## Part 0: plan

The README's audit file and plan. Check each recipe the source imports from `canvasRecipes.ts` and `refinedStyles` exists (inventory table 2).

## Part 1: the composer's Map tab

`stepsViewOf(tree, making)` builds the reader's steps view from the draft. `SandboxPage` draws `<MomentMap view={stepsViewOf(tree, made)} phone={phone} onRead={select} editing />` in the Map tab. Remove the scratch `?mapEdit` switch: the build page never edits.

## Part 2: the toolbar

`MomentToolbar` in the build editor's `TOOLBAR` and `TOOLBAR_GROUP`: Background (a popover from `BACKGROUND_MENU` with the four presets and a hex field with Use), Open all, and zoom (−, the percentage, +; editing opens at 90%, applied as CSS `zoom` on the inner grid), and the hint line ("Select a box: its tools float above it", "Select a step: Earlier and Later move it a row") in the composer's live region. No Lines group.

## Part 3: a box selected

Clicking a box or its title selects it, with `SELECTION_RING`. Its `BoxBar` floats 8px above the box's top right (`FLOATING_BAR_STYLE`, inside the box when there's no room above), named "Session 3": how its steps sit (left, centre, right, full; icon buttons with `aria-label`s), Add picture or Replace picture, Picture Left, Right and None (`Segmented`, writing `layout` `picture-left`, `picture` or `plain`; the words in `MOMENT_EDITOR_COPY.pictures: { left, right, none }`, decision 10), Picture size S, M, L (`Segmented`), and More (`MenuContent`): Edit title, Edit description, Fill (the `MAP_FILLS` swatches). Title and description edit inline; Enter or Escape ends the edit and returns focus to the box, never to the first tile. An added picture is copied small in the browser (640px wide at most, JPEG 0.8) before it's kept.

## Part 4: a step selected

Clicking a tile selects it. Its `StepBar` floats above it: "Step 9", Earlier, Later (`data-testid` `moment-earlier`, `moment-later`), and under it either the row note ("On its own row", "At the same time as Step 8") or the refusal from `moveStep` in the `REFUSAL` style, announced in the live region. Earlier and Later are each disabled when `moveStep` refuses them, which includes any move that would change nothing (decision 12): Later on a step alone on the bottom row, Earlier on a step alone on the top row. A step that shares the bottom or top row keeps them. Every move that's off says why. A floor's refusal shows in the `REFUSAL` style; a move with nowhere to go (`nowhere: true`) shows its reason as the row note, not in the refusal style, and both are announced in the live region. Later on the last step in its session reads "Already the last step in Session n"; Earlier on a step alone on the top row, "Already the first step". Test: in the newsletter build, Later on "Pull the new episode" is off with "Already the last step in Session 1", and pressing it leaves the stored moments unchanged.

## Part 5: letting go

Clicking the Map's empty space, or Escape, lets go of the selection (Escape first leaves an inline edit). Clicks inside a box, a box head, a tile or the floating bar never do.

## Part 6: check

`npm test` (selection, refusals, Escape order, focus after an inline edit, a disabled Later never changes the stored moments), `npm run lint`, `npx tsc --noEmit`. Playwright on the composer with the inheritance tax fixture: select a box, change alignment, picture off and on, size, fill, title; select a step, Later, Earlier, a refused Earlier; background preset and hex; zoom. Screenshot each, as pictures `07` to `10`.
