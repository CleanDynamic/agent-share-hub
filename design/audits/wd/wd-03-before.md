# WD-03 before

Branch: `wd-03-boxes-grow`, made from `claude/nice-noether-s08s7n`, where Parts 1 and 2 were done (the session was given that branch). Read after WD-02 (`design/audits/wd/wd-02-before.md`).

## Assumptions

Each fact the prompt states, checked against the code before the change (paths and lines are as of the commit that did Parts 1 and 2, `7e84081`).

| Fact in WD-03 | Found | Where |
| --- | --- | --- |
| `FieldArea` is the multi-line field of every form window | True. A `<textarea>` over `areaStyle`, with `minHeight` and `resize: "vertical"` before | `src/pages/site/compose/modalRecipes.tsx:772` (the component), `:649` (`areaStyle`) |
| `RefinedTextBox` is the prompt box | It is not a textarea: a read-only `div` (`full-prompt-text`) with `height` 120 (42dvh on a phone), `overflowY: auto`, `resize: vertical` before | `src/components/build/FullPromptWindow.tsx:325`, used at `:705` |
| The reply field | `FieldArea` with 5 rows, `id="reply-<step>"` | `FullPromptWindow.tsx:402` |
| A dataset's purpose | `FieldArea`, 3 rows (description); columns 4 rows and sample 5 rows, both mono | `src/pages/site/compose/AddDatasetDialog.tsx:194`, `:237`, `:241` |
| A check's cases | `FieldArea`, 2 rows, three of them (tested, passing, failed) | `src/pages/site/compose/AddCheckDialog.tsx:347`, `:351`, `:406` |
| An agent's instructions | `typedArea` textarea, `resize: none` already, 64 high minimum | `src/pages/site/compose/AgentSetupFields.tsx:330` |
| Other boxes | `typedArea` in six more files, `MoreDetails`, `AgentRuntimeFields`, the progression's answer; all in WD-00's table | `design/audits/wd/wd-00-before.md`, "Part 0 step 6" |
| `windowPlacement`'s maximum | `calc(100dvh - 2 * WINDOW_TOP)`, with `top: WINDOW_TOP` | `modalRecipes.tsx:99-106` |
| `frameStyle` has its own, different maximum | True: `calc(100dvh - 80px)`, 96 from the top-and-bottom pair's 96 by 16px. Three other callers used it: `LinkPanel`, `AdminDialogs`, the inline `ColourPicker` | `modalRecipes.tsx:178` before; callers at `src/components/post/editor/LinkPanel.tsx:375`, `src/components/admin/AdminDialogs.tsx:37`, `src/components/brand/ColourPicker.tsx:843` |
| `WINDOW_TOP` | 48 | `modalRecipes.tsx:94` |
| Read-only boxes | `PartWindow`'s `part-text` well had `maxHeight` 320 and `overflow: auto`; the Notepad's reader is 70vh and its editor `overflowY: auto` at `calc(100dvh - 64px)` | `src/components/build/PartWindow.tsx:210`; `src/components/brand/Notepad.tsx:309`, `:320`, `:471` |
| Code and logs have a viewer of their own | `CodeLines`: a flex well with `overflow: hidden` whose inner line area is `overflowX: auto`, so it scrolls sideways | `src/components/code/CodeLines.tsx:54-56` |

The Notepad is a window of its own for one long field and is left as it is: it is where a long field is read or written in full (WD-00).

## Plan

- Part 1: every multi-line window field grows from its content, four lines at least, no handle (`growingArea.tsx`: `useGrowingArea`, `GrowArea`, `GROWS`; re-exported from `modalRecipes.tsx`) -> verified by: `src/pages/site/compose/growingArea.test.tsx`, then `e2e/wd/boxes-grow.spec.ts` (step 2 of WD-03a). Done in `7e84081`, tests in `8fefd54`.
- Part 2: one maximum for the window, only the body scrolls, the caret kept in view (at the end of the text) -> verified by: `modalRecipes.test.tsx` (`frameStyle` has no maximum of its own), `e2e/wd/boxes-grow.spec.ts`. Done in `7e84081`, `8fefd54`.
- Part 2, phone: the sheet scrolls as one; the keyboard never hides the caret at 390 × 520 -> verified by: the phone test in `e2e/wd/boxes-grow.spec.ts`. Open.
- Part 3: pictures with LONG at 1440 × 900, 1440 × 700, 390 × 844 beside `proposed/prompt-builder-grown.png`; A-08 and A-24 on every window at maximal content -> verified by: `design/audits/wd/wd-03/`, `checks.json`, the table below. Open.
- Checks: `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`, `npx playwright test e2e/wd/boxes-grow.spec.ts`.

Known before this series' tests: `TileOptions.test.tsx` ("opens the menu on a mouse press") and `wholeTile.test.tsx` (G9, the options button) fail on the commit before WD-03 too.

## Part 3: pictures

`design/audits/wd/wd-03/`: `prompt-long-<dusk|exhibition>-<1440x900|1440x700|390x844>.jpg`, `prompt-short-<theme>-1440x900.jpg`, and `compare.jpg` (the proposed picture, then the three Dusk pictures). Filmed by `e2e/wd/film-boxes-grow.spec.ts`.

What the pictures show: the 149-word prompt is shown whole in its box at every size, the window is as tall as its content at 1440 x 900 (short prompt: shorter still), and at 1440 x 700 and 390 x 844 the window stops at the screen less its two margins with the header and footer fixed and only the body scrolling. Where they differ from `proposed/prompt-builder-grown.png`, and why:

- The proposed window's Inputs, Response (Verbatim, Summary), Outputs and Facts are WD-04 and WD-05; today's window has the title field, "Sent with it" and Done, so it is shorter.
- The proposed picture's dashed line is the maximum: `100dvh - 2 * WINDOW_TOP` (900 - 96 = 804). The window's own height in the 1440 x 900 picture is below it because the fixture's content fits; at 700 it stops at 604.
- The prompt box has the focus ring in the pictures because it is a tab stop (`tabIndex 0`); the proposed picture draws it unfocused.
- The proposed picture is drawn at 12px window radius and 448 wide; the token wins (16, 440), as WD Decisions 2 and 3 say.

## Part 3: checks

A-08 and A-24 measured by `e2e/wd/maximal-checks.spec.ts` at 1440 x 900 Dusk over the 72 windows of `e2e/wd/windows.ts`: optional rows opened, every text box filled with 34 lines (2,000 characters), results in `design/audits/wd/wd-03/checks.json`. A-08: no text box scrolls or resizes, and nothing but the body scrolls vertically. A-24: every table has headers and no wrapped cell (or scrolls sideways); code and logs scroll sideways, never down.

| Window | A-08 | A-24 |
| --- | --- | --- |
| builder-edit-agent | holds | holds |
| builder-edit-check | holds | holds |
| builder-edit-code | holds | holds |
| builder-edit-dataset | holds | holds |
| builder-edit-decision | holds | holds |
| builder-edit-manual | holds | holds |
| builder-edit-repo | holds | holds |
| builder-edit-result | holds | holds |
| builder-edit-retrieval | holds | holds |
| builder-edit-system_prompt | holds | holds |
| builder-edit-team | holds | holds |
| builder-edit-tool | holds | holds |
| builder-edit-prompt | holds | holds |
| builder-edit-session | holds | holds |
| builder-new-agent-first | holds | holds |
| builder-new-agent-review | holds | holds |
| builder-new-check-first | holds | holds |
| builder-new-check-review | holds | holds |
| builder-new-code | holds | holds |
| builder-new-dataset | holds | holds |
| builder-new-decision | holds | holds |
| builder-new-manual-first | holds | holds |
| builder-new-manual-review | holds | holds |
| builder-new-prompt | holds | holds |
| builder-new-repo | holds | holds |
| builder-new-result | holds | holds |
| builder-new-retrieval | holds | holds |
| builder-new-session-first | holds | holds |
| builder-new-session-review | holds | holds |
| builder-new-system-prompt | holds | holds |
| builder-new-team-first | holds | holds |
| builder-new-team-review | holds | holds |
| builder-new-tool-first | holds | holds |
| builder-new-tool-review | holds | holds |
| reader-check | holds | holds |
| reader-code | holds | holds |
| reader-dataset | holds | holds |
| reader-repo | holds | holds |
| reader-session | holds | holds |
| reader-prompt | holds | holds |
| part-agent | holds | holds |
| part-result | holds | holds |
| connected-wd-agent | holds | holds |
| connected-wd-file | holds | holds |
| wd-prompt-reader | holds | holds |
| wd-prompt-builder | holds | holds |
| wd-prompt-reader-long | holds | holds |
| wd-prompt-builder-long | holds | holds |
| wd-dataset-reader | holds | holds |
| wd-dataset-builder | holds | holds |
| wd-dataset2-reader | holds | holds |
| wd-dataset2-builder | holds | holds |
| wd-repo-reader | holds | holds |
| wd-repo-builder | holds | holds |
| wd-file-reader | holds | holds |
| wd-agent-reader | holds | holds |
| wd-agent-builder | holds | holds |
| wd-check-reader | holds | holds |
| wd-check-builder | holds | holds |
| wd-manual-reader | holds | holds |
| wd-manual-builder | holds | holds |
| wd-code-reader | holds | holds |
| wd-code-builder | holds | holds |
| wd-decision-reader | holds | holds |
| wd-decision-builder | holds | holds |
| wd-tool-reader | holds | holds |
| wd-tool-builder | holds | holds |
| wd-result-reader | holds | holds |
| wd-result-builder | holds | holds |
| wd-session-reader | holds | holds |
| wd-session-builder | holds | holds |
| wd-dataset-new | holds | holds |

All 72 hold for both checks after the fix below. Before it, five windows were partly on A-08: the code windows (`builder-edit-code`, `builder-new-code`, `wd-code-builder`) because `CodeEditorField` capped its height at 24 lines (14 on a phone) and scrolled down inside, and the code readers (`reader-code`, `wd-code-reader`) because `CodeLines`' sideways scroller computed to `overflow-y: auto`. `CodeEditorField` is now as tall as its lines from its 12 (8 on a phone), its textarea `overflow-y: hidden`; `CodeLines` sets `overflow-y: hidden`; `CodeEditorField.test.tsx` follows.

What the measuring could not reach: the 72 windows hold no table at all (78 sideways code viewers), so A-24's table half is not exercised: a dataset's sample is still lines of text until WD-06 to WD-08 make it a table; the dataset sample's table is WD-07 and WD-08's, and the check should be run again there. Open for WD-15: the Notepad (its editor and reader scroll inside by design, see Assumptions) was not in the 72 windows.
