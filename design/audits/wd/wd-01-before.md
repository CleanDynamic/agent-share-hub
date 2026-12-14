# WD-01 before

Checked against `main` at `5cc0696` (WD-00 merged, #610). This session works on `claude/blissful-dirac-xwr00l`, the branch it was given, not `wd-01-the-shell`.

## Assumptions

| Premise | Found |
| --- | --- |
| WD-00 has merged and its plan is `design/audits/wd/wd-00-before.md` | True (#610). |
| Three window frames: `ModalShell` and `ModalForm` (`ModalFrame.tsx`), `ProgressionWindow.tsx`, `FullPromptWindow.tsx` with `PartWindow.tsx` for readers | True. `PartWindow` does not use the modal recipes for its frame: it draws its own (760 wide, `top: 96`, padding `20px 24px`, radius 12, `IconButton` from `brand/`, a `Button` for Done). |
| `HEADER`, `TITLE`, `SUBTITLE`, `EYEBROW_LINE`, `frameStyle`, `windowPlacement`, `bodyStyle`, `footerStyle`, `IconSquare` are in `modalRecipes.tsx` | True. |
| `NavSquare` and `StepProgress` | Both are private functions in `FullPromptWindow.tsx`, not recipes. |
| `textStep.title` is 20, `textStep.section` 17, `textStep.body` 15, `textStep.meta` 13 | True (`src/lib/theme/type.ts`); `textStep.headline` is also 20. |
| `size.control` is 32, `space[6]` 24, `space[8]` 32, `space[3]` 12 | True (`src/lib/theme/space.ts`). |
| `MODAL_PAD` is 20 | True. It is read by `ModalShell`, `ModalForm`, `ProgressionWindow`, `FullPromptWindow`, and also by four windows that are not step windows (`ColoursWindow`, `SandboxCard`, `ReferenceGroupWindow`, `AdminDialogs`). Changing it moves those to 24 too. |
| `TITLE` is 15/500 | True (`textStep.body`, 500, line 20). It is also read by `AdminDialogs`, `PublishChecklist` and `saveWindows`, which move to 20 with it. |
| An edit window knows its place line | False. `TileEditDialog` gets a `DetailsView` (number, kind, name) but no session; its title is `editTitle(view)` ("Tool 11 · Gmail") under the eyebrow "Edit". The place line has to come from the caller, which holds `steps` and `groups`. |
| An edit window has neighbours to move to | False. Only `FullPromptWindow` has previous and next (`onNavigate`), and it moves between prompts only (`windowPrompts`), not in List order (audit B-14). |
| `IconSquare` is 28 | True: `28`, radius `r.full`; a disabled one gets `t.dimFilter` on the whole button, which changes its fill (audit B-24). |

## Part 0: the three frames today

### `ModalShell` and `ModalForm` (`src/pages/site/compose/ModalFrame.tsx`)

Every adding and edit window with a form: code, dataset, decision, approval, repository, result, retrieval, system prompt, and the non-step windows (Card, setup prompt, reference group, open request, deployment, colours, recently removed, blocks, data).

| Part | Drawn by | Values from |
| --- | --- | --- |
| Frame | `Dialog.Content` with `windowPlacement(width, LAYER.window)` | `frameStyle` (440, `r.window`, `t.window`, `t.windowShadow`), top `WINDOW_TOP` 48, at most `100dvh - 96` |
| Header | `<div style={HEADER}>` (padding 16 20 12) holding `HEADER_TEXT` (the eyebrow "Edit" at `EYEBROW` from `refinedStyles`, the title at `TITLE` 15/500, the subtitle at `SUBTITLE` 13 `t.text2`) and `HEADER_ICONS` (close, `IconSquare` 28) | `modalRecipes.tsx` |
| Body | `<div data-testid="modal-body" style={bodyStyle(phone)}>` (padding 4 0 12, scrolls); rows and blocks pad themselves `MODAL_PAD` 20 through `ModalInset` | `bodyStyle`, `Block` (padding 16 20, gap 12), `Row` |
| Footer | `footerStyle(phone)` (padding 12 20 16, `t.windowFoot`): `FOOT_NOTE` status ("Required: …" or "Required fields complete"), Cancel (ghost), Add or Save (primary) | `MODAL_COPY`, `requiredLine` |
| Phone | `BottomSheet` with the title and the subtitle as its line, the eyebrow in the body, `PHONE_FOOTER` | `PHONE_MARGIN` |

### `ProgressionWindow` (`src/pages/site/compose/ProgressionWindow.tsx`)

Agent, check, manual, team, tool and session, adding and editing.

| Part | Drawn by | Values from |
| --- | --- | --- |
| Frame | `windowPlacement(MODAL_WIDTH.standard)`; on a phone `stepSheetStyle` | `modalRecipes.tsx` |
| Header | `progressionHeader(phone)` (= `HEADER`): `EYEBROW_LINE` ("Session 2 · Question 3 of 7"), `Dialog.Title` at `TITLE` (the question), the question's help as `Hint`; close `IconSquare` | `PROGRESSION_COPY.counter` |
| Bar | `progressRow` with `PROGRESS_TRACK` and `progressFill` | `modalRecipes.tsx` |
| Body | `keptHeight(phone, tallest)` over `bodyStyle`; `ModalInset` `MODAL_PAD` | |
| Footer | `footAtSheetEnd(phone)`: Back (Cancel on the first screen), Skip, Next or Review or Save (primary); Discard and Keep going while confirming | `PROGRESSION_COPY` |

### `FullPromptWindow` (`src/components/build/FullPromptWindow.tsx`)

The prompt, maker and reader.

| Part | Drawn by | Values from |
| --- | --- | --- |
| Frame | `windowPlacement(MODAL_WIDTH.wide, LAYER.promptWindow)`; phone `stepSheetStyle` | |
| Header | `HEADER` with `HEADER_TEXT`: the maker's `RefinedTitleField` or a reader's `PromptName` at 15, the line `full-prompt-line` at `SUBTITLE` ("Step 1 · Prompt · 1 of 9 in Session 1 · Claude Code · 2 Nov 2026"), `CreditLine` for a reader; `HEADER_ICONS`: `NavSquare` previous and next (`IconSquare`, disabled at the ends), close | `bodyFacts` |
| Phone progress | `StepProgress` (segments, "Session 1 · 1 of 9") | `STEP_SEGMENT` |
| Body | `bodyStyle`, `ModalInset` `MODAL_PAD` | |
| Footer | `footerStyle` (phone: `footAtSheetEnd`): Back to the post or Back to Step n, the hint "Esc Close · ← → Previous or next prompt", "Saved", a reader's `EditAction`, Close (primary); on a phone Back and Next | `FULL_PROMPT_COPY` |

### `PartWindow` (`src/components/build/PartWindow.tsx`)

Every reader window that is not a prompt: steps of every other kind, sessions, built pieces, results, setup items.

| Part | Drawn by | Values from |
| --- | --- | --- |
| Frame | Its own `Dialog.Content` style: 760, `top: 96`, padding `20px 24px`, gap 16, radius 12, `t.windowBorder`, `maxHeight: calc(100dvh - 120px)`, the window scrolls whole | inline |
| Header | The eyebrow as the `Dialog.Title` (`EYEBROW`), a close `IconButton` 28; then an `h2` at `textStep.headline` (20) for the title | inline |
| Body | The part's own sections | |
| Footer | A rule above, Back to the post or Back to Step n or Back to Session n, a result's comment count, Edit (setup item), Comment, `EditAction` (Suggest an edit or Edit), Rebuild from here (session), Done | inline |

## Plan

- Part 0: this file.
- Part 1: one `WindowHeader` in `modalRecipes.tsx` (eyebrow at 13 `t.label` with previous, next and close as 32 `IconSquare`s; the title at `TITLE`, now 20/500; the place line at 13 `t.label`); a header arrow with no neighbour is dimmed (its glyph only) and says "No earlier step" or "No later step". The eyebrow and place line for a step come from one function, `windowPlaceOf` in `src/lib/build/windowPlace.ts`; neighbours in List order from `windowNeighboursOf`. `ModalShell`, `ProgressionWindow`, `FullPromptWindow` and `PartWindow` draw it. Edit windows get their place and neighbours from `TileEditDialog`'s caller. Subtitles go from step windows -> verified by: `src/pages/dev/windowShell.test.tsx` (each frame's title is 20/500 and a section head 17/500; previous dimmed at the first step and says why) and `src/lib/build/windowPlace.test.ts`.
- Part 2: padding 24 (`MODAL_PAD` is `space[6]`, the header, body and footer); one `WindowFooter` (status left, one action right); no Cancel in any window; Add the only filled button; `PartWindow` at `MODAL_WIDTH.standard` with `windowPlacement`, its footer the comment count and Suggest an edit (Edit for the builder) -> verified by: `windowShell.test.tsx` (no Cancel in any frame; one filled button at most) and the existing frame tests, updated.
- Part 3: the build page, a quote, a post attachment, Library and Activity open the same `PartWindow` and `FullPromptWindow`, so they follow; the phone sheet keeps Back and Next and draws the same three lines -> verified by: the pictures at 390.
- Part 4: every window at 1440 and 390, Dusk and Exhibition, in `design/audits/wd/wd-01/`, with audit checks A-01 to A-05 and A-26 to A-28 -> verified by: the filming script's log and the table in this file.
- Checks: `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`.

## Part 3: the rest of the site

Every step window outside the composer is drawn by the build page's `BuildSteps`: it opens `FullPromptWindow` (prompts) and `PartWindow` (every other step, a session, a result, setup and built pieces). A comment's quote or suggestion, a post attachment, Library and Activity link to the build page (`#step-<id>`, the address), which opens the step there, so they draw the same shell. The one change Part 3 needed: the build page's prompt window was given no session groups, so it had no place line; it now gets `view.groups`, as `PartWindow` already did.

The post composer's own windows (`NewPostWindow`, `AttachPicker`, `ReferencePicker`, `LinkPanel`, `EditMediaDialog`, `MediaViewer`, `AltSheet`) are not step windows and are left alone.

On a phone, `FullPromptWindow` keeps its Back and Next in the footer and `stepSheetStyle`'s safe-area padding; `PartWindow` is a sheet from the same recipe; both draw the eyebrow, title and place line, without the arrows (the sheet's own Back and Next move).
