# WD-02 before

Branch: `claude/elegant-feynman-um1n6g` (the branch this session was given, not `wd-02-type-fields-facts`). Read after WD-01 (`design/audits/wd/wd-01-before.md`).

## Part 0: text styles found (A-17, A-19)

Census of the dev kit's windows (`src/pages/dev/windowType.test.tsx` walks every state in `WD_WINDOW_STATES`), by the constant in `modalRecipes.tsx` that sets each style.

| Constant | Size / weight / colour (before) | Role | After |
| --- | --- | --- | --- |
| `TITLE` | 20 / 500 / `--text` | Window title | unchanged |
| `SECTION_TITLE` | 17 / 500 / `--text` | Section head | unchanged |
| `GROUP_TITLE` | 15 / 500 / `--text` | A group's title | 17 / 500, the section head |
| `PANEL_TITLE` | 15 / 500 / `--text` | A panel's title | 17 / 500, the section head |
| `STRONG_LABEL` | 15 / 500 / `--text` (15 / 600 on a phone) | Field label | 13 / 500 / `--text2`, the field label |
| `LABEL` | 13 / 400 / `--text2` | Field label | 13 / 500 / `--text2` |
| `SUBTITLE`, `EYEBROW_LINE` | 13 / 400 / `--text2` | Place line | 13 / 400 / `--label`, the meta role |
| `HINT`, `NOTE`, `FOOT_NOTE` | 13 / 400 / `--label` | Meta | unchanged |
| `COUNT` | 13 / 400 mono / `--label` | Count | 13 / 400 mono / `--text`, the data role |
| `BODY_TEXT`, `REVIEW_ANSWER` | 15 / 400 / `--text` | Body | unchanged |
| `REVIEW_NOTE` | 15 / 400 / `--label` | Review note | 13 / 400 / `--label`, the meta role |
| `OPTIONAL.heading` | 13 / 600 / `--text2` | Optional section head | 13 / 500 / `--text2` |
| `FactRow` key and value | 15 / 400 `--text2`; 13 mono `--text` | Fact | key 13 / 500 `--text2`; value 15 / 400 `--text` (13 mono when `mono`) |
| `RecipeButton`, `smallButtonStyle` | 13 / 600 | Button label | 13 / 500 |
| Inline `fontWeight: 600` | `MadeWithLine` name label, `ClassificationSection` fact count, `classificationPieces` legend and the matched letters, `MoreDetails` | | 500 |
| `ModelTag` | 11.5 / 500 | A tag (chip), not a text role | unchanged; marked `data-tag` and counted by the chip recipe, as a button is |
| `FullPromptWindow` `refChip`, `quiet` | 11.5 / 400 | A reference chip | unchanged here (WD-04 redraws these as the tile's tabs) |

## Part 0: control heights and radii found (A-21, A-25)

| Control | Height | Radius | After |
| --- | --- | --- | --- |
| `fieldStyle` (inputs) | 40 desktop, 44 phone | `r.field` 20 (a pill at 40) | 32 desktop, 44 phone; `r.control` 6 |
| `areaStyle` (text boxes) | rows of 20 + 18, at least 64 | `r.area` 10 | same height rule; `r.control` |
| `RecipeButton`, `smallButtonStyle` | 32 desktop, 44 phone | 16 (a pill) | `size.control`; `r.control` |
| `FindField` | 32 | `r.field` | `r.control` |
| `PromptContextFields` | 32 / 44 | `r.area` | `r.control` |
| `IconSquare` | 32 (WD-01) | `r.full` | unchanged: a square close or arrow; WD-01 chose it |
| `--r-control` | 18 | | 6, in both theme blocks of `src/index.css` and in `RADIUS` |

`r.field` and `r.area` are also read by (for WD-15, not changed here): `src/lib/theme/controls.ts` (`fieldStyle` shape "line" and "area"), `src/components/brand/SearchField.tsx`, `src/components/shell/HeaderJumpSearch.tsx`, `src/components/post/PostCard.tsx`, `src/components/brand/FluidField.tsx`, `src/components/phone/PhonePickList.tsx`, `src/pages/ComposeNew.tsx`, `src/pages/site/signin/AuthParts.tsx`, `src/pages/site/compose/OptionalSection.tsx`, and their tests.

## Plan

- Part 1: the six roles are constants in `modalRecipes.tsx`; weight 600 goes -> verified by `src/pages/dev/windowType.test.tsx` (the census, over every dev kit window, uses `src/lib/theme/textCensus.ts`).
- Part 2: `fieldStyle` 32 / 44, `r.control` for fields, text boxes and buttons; `--r-control` 6 -> verified by `radius.test.ts`, `css-parity.test.ts` and a control-height test.
- Part 3: `FactRow` is the one fact row (key 128, value at body size, hairline) -> verified by `modalRecipes.test.tsx`.
- Part 4: pictures and checks in `design/audits/wd/wd-02/`.

## Part 2: the site before and after 6px

Filmed by `e2e/wd/site-before-after.spec.ts` (56 pictures, one screen each, JPEG 85) from two servers: the commit before WD-02's change (`f22dfdc~1`, a worktree on 8081, since removed) and this branch (8080). Pages: Home (`vision-home`), Builds (`vision-builds-table`), the build page (`build-steps`), the composer (`compose`, the editor), OpenBuilds (`/openbuilds`, the network faked empty), Library (`vision-library`) and Settings (appearance), at 1440 and 390, Dusk and Exhibition. The build page and composer come from dev kit entries drawn from sample data, not the BP fixture, which needs the real route and its network. One sheet per page, before on the left and after on the right: `design/audits/wd/wd-02/site/compare-<page>.jpg`.

| Sheet | What changed | Anything wrong because of 6px |
| --- | --- | --- |
| home | Nothing visible in the top screen: its buttons already used other radii | No |
| builds | Filters, Sort and Columns went from pills to 6px rectangles; the Table, Maps and Classification toggle and the All, Rebuilt and Still open chips stay pills (chips stay 12) | No |
| build | Rebuild, Copy, Download and Lineage went from pills to 6px at 1440 and 390 | No |
| composer | Preview and Post went from pills to 6px | No |
| openbuilds | Post and Sign in went from pills to 6px | No |
| library | No visible change in the top screen: "Use in a build", Copy and Open source at 390 are still pills | No, but see below |
| settings | No visible change: the Light, Dark and System choice is still a row of pills | No, but see below |

Nothing was broken by the change: no control whose label or icon sat on 18px, no ring that no longer fits (a focus ring follows its element's radius), no pill that should have stayed one. So nothing was fixed in this part and no `after/` picture was refilmed.

What the sheets do show is a site that is now mixed. Controls that read `--r-control` are 6px; some controls never read it and stay pills: the Library detail buttons at 390, the Settings theme choice, the Post button on OpenBuilds at 390 and the 390 filter chips. They draw their own radius (`r.full` or a number). Moving them is a decision about each control's role (is it a chip or a button?) and belongs to WD-15's sweep, with `--r-field` and `--r-area`, not here.

## Part 4: checks

Measured in the browser by `e2e/wd/film-windows.spec.ts` (`e2e/wd/measure.ts`), at 1440 Dusk (A-22 at 390 Dusk), into `design/audits/wd/wd-02/checks.json`. Each cell is holds (H), partly (P) or open (O).

| Window | A-11 | A-14 | A-15 | A-16 | A-17 | A-18 | A-19 | A-20 | A-21 | A-22 | A-23 | A-25 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `builder-edit-agent` | H | H | H | H | H | H | H | H | H | H | H | H |
| `builder-edit-check` | H | H | H | H | H | H | H | H | H | H | H | H |
| `builder-edit-code` | O | O | H | H | H | H | H | P | H | H | H | H |
| `builder-edit-dataset` | P | O | H | H | H | H | H | H | H | P | H | H |
| `builder-edit-decision` | O | O | H | H | H | H | H | H | H | O | H | H |
| `builder-edit-manual` | H | H | H | H | H | H | H | H | H | H | H | H |
| `builder-edit-prompt` | P | O | H | H | H | H | H | H | H | P | H | H |
| `builder-edit-repo` | P | O | H | H | H | H | H | H | H | H | H | H |
| `builder-edit-result` | P | P | H | H | H | H | H | H | H | H | H | H |
| `builder-edit-retrieval` | P | O | H | H | H | H | H | H | H | H | H | H |
| `builder-edit-session` | H | H | H | H | H | H | H | H | H | H | H | H |
| `builder-edit-system_prompt` | O | O | H | H | H | H | H | H | H | P | H | H |
| `builder-edit-team` | H | H | H | H | H | H | H | H | H | H | H | H |
| `builder-edit-tool` | H | H | H | H | H | H | H | H | H | H | H | H |
| `builder-new-agent-first` | O | O | H | H | H | H | H | H | H | P | H | H |
| `builder-new-agent-review` | H | H | H | H | H | H | H | H | H | H | H | H |
| `builder-new-check-first` | P | O | H | H | H | H | H | H | H | P | H | H |
| `builder-new-check-review` | H | H | H | H | H | H | H | H | H | H | H | H |
| `builder-new-code` | P | P | H | H | H | H | H | H | H | H | H | H |
| `builder-new-dataset` | P | P | H | H | H | H | H | H | H | P | H | H |
| `builder-new-decision` | O | O | H | H | H | H | H | H | H | O | H | H |
| `builder-new-manual-first` | H | H | H | H | H | H | H | H | P | P | H | O |
| `builder-new-manual-review` | H | H | H | H | H | H | H | H | H | H | H | H |
| `builder-new-prompt` | H | P | H | H | O | H | O | H | H | P | H | H |
| `builder-new-repo` | P | P | H | H | H | H | H | H | H | H | H | H |
| `builder-new-result` | H | H | H | H | H | H | H | H | H | H | H | H |
| `builder-new-retrieval` | P | O | H | H | H | H | H | H | H | H | H | H |
| `builder-new-session-first` | H | H | H | H | H | H | H | H | H | H | H | H |
| `builder-new-session-review` | H | H | H | H | H | H | H | H | H | H | H | H |
| `builder-new-system-prompt` | O | O | H | H | H | H | H | H | H | P | H | H |
| `builder-new-team-first` | P | P | H | H | H | H | H | H | H | H | H | H |
| `builder-new-team-review` | H | H | H | H | H | H | H | H | H | H | H | H |
| `builder-new-tool-first` | H | H | H | H | H | H | H | H | H | H | H | H |
| `builder-new-tool-review` | H | H | H | H | H | H | H | H | H | H | H | H |
| `connected-wd-agent` | H | H | H | H | H | H | O | H | H | H | H | O |
| `connected-wd-file` | H | H | H | H | H | H | H | H | H | H | H | H |
| `part-agent` | H | H | H | H | H | H | O | H | H | H | H | O |
| `part-result` | H | H | H | H | H | H | H | H | H | H | H | H |
| `reader-check` | H | H | H | H | H | H | H | H | H | H | H | H |
| `reader-code` | H | H | H | H | H | H | O | P | H | H | H | O |
| `reader-dataset` | H | H | H | H | H | H | H | H | H | H | H | H |
| `reader-prompt` | H | H | H | H | P | H | H | H | H | H | H | H |
| `reader-repo` | H | H | H | H | H | H | H | H | H | H | H | H |
| `reader-session` | H | H | H | H | H | H | H | H | H | H | H | H |
| `wd-agent-builder` | H | H | H | H | H | H | H | H | H | H | H | H |
| `wd-agent-reader` | H | H | H | H | H | H | O | H | H | H | H | O |
| `wd-check-builder` | H | H | H | H | H | H | H | H | H | H | H | H |
| `wd-check-reader` | H | H | H | H | H | H | H | H | H | H | H | H |
| `wd-code-builder` | O | O | H | H | H | H | H | P | P | H | H | H |
| `wd-code-reader` | H | H | H | H | H | H | O | P | H | H | H | O |
| `wd-dataset-builder` | P | P | H | H | H | H | H | H | H | P | H | H |
| `wd-dataset-new` | P | P | H | H | H | H | H | H | H | P | H | H |
| `wd-dataset-reader` | H | H | H | H | H | H | H | H | H | H | H | H |
| `wd-dataset2-builder` | P | O | H | H | H | H | H | H | H | P | H | H |
| `wd-dataset2-reader` | H | H | H | H | H | H | H | H | H | H | H | H |
| `wd-decision-builder` | O | O | H | H | H | H | H | H | P | O | H | H |
| `wd-decision-reader` | H | H | H | H | H | H | O | H | H | H | H | O |
| `wd-file-reader` | H | H | H | H | H | H | H | H | H | H | H | H |
| `wd-manual-builder` | H | H | H | H | H | H | H | H | H | H | H | H |
| `wd-manual-reader` | H | H | H | H | H | H | H | H | H | H | H | H |
| `wd-prompt-builder` | P | O | H | H | H | H | H | H | H | P | H | H |
| `wd-prompt-builder-long` | P | O | H | H | H | H | H | H | H | P | H | H |
| `wd-prompt-reader` | H | H | H | H | P | H | H | H | H | H | H | H |
| `wd-prompt-reader-long` | H | H | H | H | P | H | H | H | H | H | H | H |
| `wd-repo-builder` | P | O | H | H | H | H | H | H | H | H | H | H |
| `wd-repo-reader` | H | H | H | H | H | H | H | H | H | H | H | H |
| `wd-result-builder` | P | P | H | H | H | H | H | H | H | H | H | H |
| `wd-result-reader` | H | H | H | H | H | H | H | H | H | H | H | H |
| `wd-session-builder` | H | H | H | H | H | H | H | H | H | H | H | H |
| `wd-session-reader` | H | H | H | H | H | H | H | H | H | H | H | H |
| `wd-tool-builder` | H | H | H | H | H | H | H | H | H | H | H | H |
| `wd-tool-reader` | H | H | H | H | H | H | H | H | H | H | H | H |

Totals, windows per status:

| Check | Holds | Partly | Open |
| --- | --- | --- | --- |
| A-11 | 46 | 18 | 8 |
| A-14 | 45 | 9 | 18 |
| A-15 | 72 | 0 | 0 |
| A-16 | 72 | 0 | 0 |
| A-17 | 68 | 3 | 1 |
| A-18 | 72 | 0 | 0 |
| A-19 | 65 | 0 | 7 |
| A-20 | 68 | 4 | 0 |
| A-21 | 69 | 3 | 0 |
| A-22 | 55 | 14 | 3 |
| A-23 | 72 | 0 | 0 |
| A-25 | 65 | 0 | 7 |

- `builder-edit-code` A-11 open (at 1440): left edges at 24, 62, 188
- `builder-edit-code` A-14 open (at 1440): 2 label not above (c1-title; _r_3_-code), 0 without a visible label (), fact key widths none
- `builder-edit-code` A-20 partly (at 1440): export const menu = [];
export
- `builder-edit-dataset` A-11 partly (at 1440): left edges at 24, 132
- `builder-edit-dataset` A-14 open (at 1440): 1 label not above (_r_4_), 1 without a visible label (Add a detail), fact key widths none
- `builder-edit-dataset` A-22 partly (at 390): 1 controls under 44 (INPUT 358x36)
- `builder-edit-decision` A-11 open (at 1440): left edges at 24, 39, 63, 147, 255
- `builder-edit-decision` A-14 open (at 1440): 3 label not above (_r_4_-key; _r_5_; _r_4_-ins), 3 without a visible label (Option 1; Option 2; Add a detail), fact key widths none
- `builder-edit-decision` A-22 open (at 390): 3 controls under 44 (INPUT 328x36; Move option 1 44x24; Move option 2 44x24)
- `builder-edit-prompt` A-11 partly (at 1440): left edges at 24, 132
- `builder-edit-prompt` A-14 open (at 1440): 1 label not above (_r_3_), 1 without a visible label (Title), fact key widths none
- `builder-edit-prompt` A-22 partly (at 390): 2 controls under 44 (Title 306x40; INPUT 358x36)
- `builder-edit-repo` A-11 partly (at 1440): left edges at 24, 188
- `builder-edit-repo` A-14 open (at 1440): 1 label not above (_r_3_-url), 1 without a visible label (Add a detail), fact key widths none
- `builder-edit-result` A-11 partly (at 1440): left edges at 24, 188
- `builder-edit-result` A-14 partly (at 1440): 1 label not above (r1-summary), 0 without a visible label (), fact key widths none
- `builder-edit-retrieval` A-11 partly (at 1440): left edges at 24, 188
- `builder-edit-retrieval` A-14 open (at 1440): 1 label not above (_r_3_-corpus), 1 without a visible label (Add a detail), fact key widths none
- `builder-edit-system_prompt` A-11 open (at 1440): left edges at 24, 132, 188
- `builder-edit-system_prompt` A-14 open (at 1440): 2 label not above (_r_4_; _r_3_-name), 0 without a visible label (), fact key widths none
- `builder-edit-system_prompt` A-22 partly (at 390): 1 controls under 44 (INPUT 358x36)
- `builder-new-agent-first` A-11 open (at 1440): left edges at 24, 132, 188
- `builder-new-agent-first` A-14 open (at 1440): 3 label not above (_r_4_-name; _r_4_-purpose; _r_9_), 0 without a visible label (), fact key widths none
- `builder-new-agent-first` A-22 partly (at 390): 1 controls under 44 (INPUT 358x36)
- `builder-new-check-first` A-11 partly (at 1440): left edges at 24, 132
- `builder-new-check-first` A-14 open (at 1440): 2 label not above (_r_9_; _r_d_), 0 without a visible label (), fact key widths none
- `builder-new-check-first` A-22 partly (at 390): 2 controls under 44 (INPUT 358x36; INPUT 358x36)
- `builder-new-code` A-11 partly (at 1440): left edges at 24, 62
- `builder-new-code` A-14 partly (at 1440): 1 label not above (_r_6_-code), 0 without a visible label (), fact key widths none
- `builder-new-dataset` A-11 partly (at 1440): left edges at 24, 132
- `builder-new-dataset` A-14 partly (at 1440): 1 label not above (_r_7_), 0 without a visible label (), fact key widths none
- `builder-new-dataset` A-22 partly (at 390): 1 controls under 44 (INPUT 358x36)
- `builder-new-decision` A-11 open (at 1440): left edges at 24, 39, 63, 147, 255
- `builder-new-decision` A-14 open (at 1440): 3 label not above (_r_7_-key; _r_8_; _r_7_-ins), 3 without a visible label (Option 1; Option 2; Add a detail), fact key widths none
- `builder-new-decision` A-22 open (at 390): 3 controls under 44 (INPUT 328x36; Move option 1 44x24; Move option 2 44x24)
- `builder-new-manual-first` A-21 partly (at 1440): 2 controls off 32 (_r_4_-who 1; _r_4_-who 1), 0 rows under 48
- `builder-new-manual-first` A-22 partly (at 390): 2 controls under 44 (_r_0_-who 1x1; _r_0_-who 1x1)
- `builder-new-manual-first` A-25 open (at 1440): 2 off 6px (_r_4_-who 0.5; _r_4_-who 0.5), 2 pills (_r_4_-who 0.5/1; _r_4_-who 0.5/1)
- `builder-new-prompt` A-14 partly (at 1440): 0 label not above (), 1 without a visible label (Title), fact key widths none
- `builder-new-prompt` A-17 open (at 1440): 8 styles: 13/400 rgb(140, 147, 142); 13/400 rgb(237, 239, 236); 17/500 rgb(237, 239, 236); 13/400 mono rgb(237, 239, 236); 15/400 rgb(237, 239, 236); 11.5/400 rgb(140, 147, 142); 11.5/400 rgb(237, 239, 236); 13/500 rgb(164, 170, 165)
- `builder-new-prompt` A-19 open (at 1440): 3 text under 12px (11.5px Uses; 11.5px Output of 2 · Prompt 2; 11.5px menu.pdf), 0 off weights 400 and 500 ()
- `builder-new-prompt` A-22 partly (at 390): 1 controls under 44 (Title 306x40)
- `builder-new-repo` A-11 partly (at 1440): left edges at 24, 188
- `builder-new-repo` A-14 partly (at 1440): 1 label not above (_r_7_-url), 0 without a visible label (), fact key widths none
- `builder-new-retrieval` A-11 partly (at 1440): left edges at 24, 188
- `builder-new-retrieval` A-14 open (at 1440): 1 label not above (_r_9_-corpus), 1 without a visible label (Add a detail), fact key widths none
- `builder-new-system-prompt` A-11 open (at 1440): left edges at 24, 132, 188
- `builder-new-system-prompt` A-14 open (at 1440): 2 label not above (_r_9_; _r_8_-name), 0 without a visible label (), fact key widths none
- `builder-new-system-prompt` A-22 partly (at 390): 1 controls under 44 (INPUT 358x36)
- `builder-new-team-first` A-11 partly (at 1440): left edges at 24, 188
- `builder-new-team-first` A-14 partly (at 1440): 1 label not above (_r_3_-name), 0 without a visible label (), fact key widths none
- `connected-wd-agent` A-19 open (at 1440): 0 text under 12px (), 1 off weights 400 and 500 (600 Copy as a starting point)
- `connected-wd-agent` A-25 open (at 1440): 1 off 6px (Copy as a starting point 16), 1 pills (Copy as a starting point 16/32)
- `part-agent` A-19 open (at 1440): 0 text under 12px (), 1 off weights 400 and 500 (600 Copy as a starting point)
- `part-agent` A-25 open (at 1440): 1 off 6px (Copy as a starting point 16), 1 pills (Copy as a starting point 16/32)
- `reader-code` A-19 open (at 1440): 0 text under 12px (), 1 off weights 400 and 500 (600 Copy code)
- `reader-code` A-20 partly (at 1440): Traceback (most recent call la
- `reader-code` A-25 open (at 1440): 1 off 6px (Copy code 16), 1 pills (Copy code 16/32)
- `reader-prompt` A-17 partly (at 1440): 7 styles: 13/400 rgb(140, 147, 142); 20/500 rgb(237, 239, 236); 17/500 rgb(237, 239, 236); 13/400 mono rgb(237, 239, 236); 15/400 rgb(237, 239, 236); 13/500 rgb(164, 170, 165); 13/400 rgb(164, 170, 165)
- `wd-agent-reader` A-19 open (at 1440): 0 text under 12px (), 1 off weights 400 and 500 (600 Copy as a starting point)
- `wd-agent-reader` A-25 open (at 1440): 1 off 6px (Copy as a starting point 16), 1 pills (Copy as a starting point 16/32)
- `wd-code-builder` A-11 open (at 1440): left edges at 24, 62, 188
- `wd-code-builder` A-14 open (at 1440): 2 label not above (w12-title; _r_6_-code), 0 without a visible label (), fact key widths none
- `wd-code-builder` A-20 partly (at 1440): export function route(subject:
- `wd-code-builder` A-21 partly (at 1440): 2 controls off 32 (Build cost 16; Ongoing cost 16), 0 rows under 48
- `wd-code-reader` A-19 open (at 1440): 0 text under 12px (), 1 off weights 400 and 500 (600 Copy code)
- `wd-code-reader` A-20 partly (at 1440): export function route(subject:
- `wd-code-reader` A-25 open (at 1440): 1 off 6px (Copy code 16), 1 pills (Copy code 16/32)
- `wd-dataset-builder` A-11 partly (at 1440): left edges at 24, 132
- `wd-dataset-builder` A-14 partly (at 1440): 1 label not above (_r_8_), 0 without a visible label (), fact key widths none
- `wd-dataset-builder` A-22 partly (at 390): 1 controls under 44 (INPUT 358x36)
- `wd-dataset-new` A-11 partly (at 1440): left edges at 24, 132
- `wd-dataset-new` A-14 partly (at 1440): 1 label not above (_r_7_), 0 without a visible label (), fact key widths none
- `wd-dataset-new` A-22 partly (at 390): 1 controls under 44 (INPUT 358x36)
- `wd-dataset2-builder` A-11 partly (at 1440): left edges at 24, 132
- `wd-dataset2-builder` A-14 open (at 1440): 1 label not above (_r_7_), 1 without a visible label (Add a detail), fact key widths none
- `wd-dataset2-builder` A-22 partly (at 390): 1 controls under 44 (INPUT 358x36)
- `wd-decision-builder` A-11 open (at 1440): left edges at 24, 39, 63, 147, 255
- `wd-decision-builder` A-14 open (at 1440): 3 label not above (_r_8_-key; _r_9_; _r_8_-ins), 4 without a visible label (Option 1; Option 2; Option 3), fact key widths none
- `wd-decision-builder` A-21 partly (at 1440): 2 controls off 32 (Build cost 16; Ongoing cost 16), 0 rows under 48
- `wd-decision-builder` A-22 open (at 390): 4 controls under 44 (INPUT 328x36; Move option 1 44x24; Move option 2 44x24; Move option 3 44x24)
- `wd-decision-reader` A-19 open (at 1440): 0 text under 12px (), 1 off weights 400 and 500 (600 Copy as a request)
- `wd-decision-reader` A-25 open (at 1440): 1 off 6px (Copy as a request 16), 1 pills (Copy as a request 16/32)
- `wd-prompt-builder` A-11 partly (at 1440): left edges at 24, 132
- `wd-prompt-builder` A-14 open (at 1440): 1 label not above (_r_7_), 1 without a visible label (Title), fact key widths none
- `wd-prompt-builder` A-22 partly (at 390): 2 controls under 44 (Title 306x40; INPUT 358x36)
- `wd-prompt-builder-long` A-11 partly (at 1440): left edges at 24, 132
- `wd-prompt-builder-long` A-14 open (at 1440): 1 label not above (_r_7_), 1 without a visible label (Title), fact key widths none
- `wd-prompt-builder-long` A-22 partly (at 390): 2 controls under 44 (Title 306x40; INPUT 358x36)
- `wd-prompt-reader` A-17 partly (at 1440): 7 styles: 13/400 rgb(140, 147, 142); 20/500 rgb(237, 239, 236); 17/500 rgb(237, 239, 236); 13/400 mono rgb(237, 239, 236); 15/400 rgb(237, 239, 236); 13/500 rgb(164, 170, 165); 13/400 rgb(164, 170, 165)
- `wd-prompt-reader-long` A-17 partly (at 1440): 7 styles: 13/400 rgb(140, 147, 142); 20/500 rgb(237, 239, 236); 17/500 rgb(237, 239, 236); 13/400 mono rgb(237, 239, 236); 15/400 rgb(237, 239, 236); 13/500 rgb(164, 170, 165); 13/400 rgb(164, 170, 165)
- `wd-repo-builder` A-11 partly (at 1440): left edges at 24, 188
- `wd-repo-builder` A-14 open (at 1440): 1 label not above (_r_6_-url), 1 without a visible label (Add a detail), fact key widths none
- `wd-result-builder` A-11 partly (at 1440): left edges at 24, 188
- `wd-result-builder` A-14 partly (at 1440): 1 label not above (r1-summary), 0 without a visible label (), fact key widths none
