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
