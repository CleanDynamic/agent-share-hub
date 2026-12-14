# MV-07 before

Checked against `main` at `b196482` (MV-06 merged, #608). MV-07, MV-08 and MV-09 run in one session and one pull request, as asked.

## Assumptions

| Premise | Found |
| --- | --- |
| MV-06 has merged | True: the build page draws `MomentMap` (#608). |
| The recipes the source imports from `canvasRecipes.ts` exist (inventory table 2) | True: `TOOLBAR`, `TOOLBAR_GROUP`, `BACKGROUND_MENU`, `backgroundOf`, `swatchStyle`, `canvasReadable`, `CANVAS_BACKGROUNDS`, `FLOATING_BAR`, `FLOATING_BAR_STYLE`, `FLOATING_NAME`, `FLOATING_RULE`, `REFUSAL`, `SELECTION_RING`, `ZOOM`, `EDITOR_SCROLL_HEIGHT`, `fillFor`. |
| The recipes from `refinedStyles` exist | True: `menuItem(enabled, phone)`, `menuSurface(width?)`, `text`, `tnum`. `MenuContent` in `ComposeMenu`, `iconButtonSide` and `RecipeButton` in `modalRecipes`. |
| `stepsViewOf(tree, making)` | Not on main under that name in `src/pages/site/build/` (a dev copy is in `ConnectedGrouped.tsx`). New `stepsViewOf.ts` wraps the build page's own `readerViewOf`, as the inventory advised, so the composer and the build page never differ. |
| The composer's Map tab | `SandboxPage` drew `SessionMapColumn` with an editor slot that `MapEditorHost` (the MS editor on `map_layout`) filled through a portal. The slot now holds `MomentMap` with `editing`; the column's head (title, Map options: Show on build page, Remove map) stays. Start from build is gone with the MS editor. |
| The scratch `?mapEdit` switch | Not on main: nothing to remove. |
| `moveStep` refusals (decision 12) | True: `moveStep` in `mapMoments.ts` returns `refused`, `reason`, `nowhere`. |
| The composer's live region | `useAnnounce()` from `BuildAnnouncer`; outside the composer it does nothing. |
| MV-02 draws the picture on the stored side (decision 10) | Not quite: main drew only `layout: "picture"`. MV-07 draws `picture-left` on the left, as decision 10 says. |

## Plan

- Part 1: `stepsViewOf`; `SandboxPage`'s Map column draws `MomentMap` with `editing` in place of `MapEditorHost` -> verified by: `SandboxPage.parts.test.tsx` (the Map of the build, editing, one box per session).
- Part 2: `MomentToolbar` (Background popover with presets and hex, Open all, zoom from 90%, the hint) -> verified by: `mv07.editor.test.tsx`.
- Part 3: a box selected: ring, `BoxBar` (alignment, picture, Left/Right/None, size, More: title, description, fill), inline fields, focus back to the box; `picture-left` drawn -> verified by: `mv07.editor.test.tsx`.
- Part 4: a step selected: `StepBar`, Earlier and Later from `moveStep`, refusals and notes, announced -> verified by: `mv07.editor.test.tsx` (newsletter's Pull the new episode).
- Part 5: letting go: empty space and Escape, in order -> verified by: `mv07.editor.test.tsx`.
- Part 6: `npm test`, lint, tsc; Playwright `e2e/map-visualiser/mv-07.spec.ts` on the composer with the IHT fixture, pictures into `design/audits/map-visualiser/mv-07/`.
