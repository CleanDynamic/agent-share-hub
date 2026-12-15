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
| `builder-edit-agent` | H | H | H | H | H | H | H | H | O | H | H | O |
| `builder-edit-check` | H | H | H | H | H | H | H | H | O | H | H | O |
| `builder-edit-code` | O | O | H | H | H | H | H | P | O | H | H | O |
| `builder-edit-dataset` | P | O | H | H | H | H | H | H | O | P | H | O |
| `builder-edit-decision` | O | O | H | H | H | H | H | H | O | O | H | O |
| `builder-edit-manual` | H | H | H | H | H | H | H | H | O | H | H | O |
| `builder-edit-prompt` | P | O | H | H | H | H | H | H | O | P | H | O |
| `builder-edit-repo` | P | O | H | H | H | H | H | H | O | H | H | O |
| `builder-edit-result` | P | P | H | H | H | H | H | H | P | H | H | O |
| `builder-edit-retrieval` | P | O | H | H | H | H | H | H | O | H | H | O |
| `builder-edit-session` | H | H | H | H | H | H | H | H | O | H | H | O |
| `builder-edit-system_prompt` | O | O | H | H | H | H | H | H | O | P | H | O |
| `builder-edit-team` | H | H | H | H | H | H | H | H | O | H | H | O |
| `builder-edit-tool` | H | H | H | H | H | H | H | H | O | H | H | O |
| `builder-new-agent-first` | O | O | H | H | H | H | H | H | P | P | H | O |
| `builder-new-agent-review` | H | H | H | H | H | H | H | H | O | H | H | O |
| `builder-new-check-first` | P | O | H | H | H | H | H | H | P | P | H | O |
| `builder-new-check-review` | H | H | H | H | H | H | H | H | O | H | H | O |
| `builder-new-code` | P | P | H | H | H | H | H | H | O | H | H | O |
| `builder-new-dataset` | P | P | H | H | H | H | H | H | O | P | H | O |
| `builder-new-decision` | O | O | H | H | H | H | H | H | O | O | H | O |
| `builder-new-manual-first` | H | H | H | H | H | H | H | H | P | P | H | O |
| `builder-new-manual-review` | H | H | H | H | H | H | H | H | O | H | H | O |
| `builder-new-prompt` | H | P | H | H | O | H | O | H | O | P | H | O |
| `builder-new-repo` | P | P | H | H | H | H | H | H | O | H | H | O |
| `builder-new-result` | H | H | H | H | H | H | H | H | P | H | H | O |
| `builder-new-retrieval` | P | O | H | H | H | H | H | H | O | H | H | O |
| `builder-new-session-first` | H | H | H | H | H | H | H | H | H | H | H | O |
| `builder-new-session-review` | H | H | H | H | H | H | H | H | O | H | H | O |
| `builder-new-system-prompt` | O | O | H | H | H | H | H | H | O | P | H | O |
| `builder-new-team-first` | P | P | H | H | H | H | H | H | P | H | H | O |
| `builder-new-team-review` | H | H | H | H | H | H | H | H | O | H | H | O |
| `builder-new-tool-first` | H | H | H | H | H | H | H | H | H | H | H | O |
| `builder-new-tool-review` | H | H | H | H | H | H | H | H | O | H | H | O |
| `connected-wd-agent` | H | H | H | H | H | H | O | H | H | H | H | O |
| `connected-wd-file` | H | H | H | H | H | H | H | H | P | H | H | O |
| `part-agent` | H | H | H | H | H | H | O | H | H | H | H | O |
| `part-result` | H | H | H | H | H | H | H | H | P | H | H | O |
| `reader-check` | H | H | H | H | H | H | H | H | H | H | H | O |
| `reader-code` | H | H | H | H | H | H | O | P | P | H | H | O |
| `reader-dataset` | H | H | H | H | H | H | H | H | P | H | H | O |
| `reader-prompt` | H | H | H | H | P | H | H | H | O | H | H | O |
| `reader-repo` | H | H | H | H | H | H | H | H | P | H | H | O |
| `reader-session` | H | H | H | H | H | H | H | H | P | H | H | O |
| `wd-agent-builder` | H | H | H | H | H | H | H | H | O | H | H | O |
| `wd-agent-reader` | H | H | H | H | H | H | O | H | H | H | H | O |
| `wd-check-builder` | H | H | H | H | H | H | H | H | O | H | H | O |
| `wd-check-reader` | H | H | H | H | H | H | H | H | H | H | H | O |
| `wd-code-builder` | O | O | H | H | H | H | H | P | O | H | H | O |
| `wd-code-reader` | H | H | H | H | H | H | O | P | H | H | H | O |
| `wd-dataset-builder` | P | P | H | H | H | H | H | H | O | P | H | O |
| `wd-dataset-new` | P | P | H | H | H | H | H | H | O | P | H | O |
| `wd-dataset-reader` | H | H | H | H | H | H | H | H | P | H | H | O |
| `wd-dataset2-builder` | P | O | H | H | H | H | H | H | O | P | H | O |
| `wd-dataset2-reader` | H | H | H | H | H | H | H | H | P | H | H | O |
| `wd-decision-builder` | O | O | H | H | H | H | H | H | O | O | H | O |
| `wd-decision-reader` | H | H | H | H | H | H | O | H | H | H | H | O |
| `wd-file-reader` | H | H | H | H | H | H | H | H | P | H | H | O |
| `wd-manual-builder` | H | H | H | H | H | H | H | H | O | H | H | O |
| `wd-manual-reader` | H | H | H | H | H | H | H | H | H | H | H | O |
| `wd-prompt-builder` | P | O | H | H | H | H | H | H | O | P | H | O |
| `wd-prompt-builder-long` | P | O | H | H | H | H | H | H | O | P | H | O |
| `wd-prompt-reader` | H | H | H | H | P | H | H | H | O | H | H | O |
| `wd-prompt-reader-long` | H | H | H | H | P | H | H | H | O | H | H | O |
| `wd-repo-builder` | P | O | H | H | H | H | H | H | O | H | H | O |
| `wd-repo-reader` | H | H | H | H | H | H | H | H | P | H | H | O |
| `wd-result-builder` | P | P | H | H | H | H | H | H | P | H | H | O |
| `wd-result-reader` | H | H | H | H | H | H | H | H | P | H | H | O |
| `wd-session-builder` | H | H | H | H | H | H | H | H | O | H | H | O |
| `wd-session-reader` | H | H | H | H | H | H | H | H | O | H | H | O |
| `wd-tool-builder` | H | H | H | H | H | H | H | H | O | H | H | O |
| `wd-tool-reader` | H | H | H | H | H | H | H | H | H | H | H | O |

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
| A-21 | 11 | 18 | 43 |
| A-22 | 55 | 14 | 3 |
| A-23 | 72 | 0 | 0 |
| A-25 | 0 | 0 | 72 |

- `builder-edit-agent` A-21 open (at 1440): 7 controls off 32 (Edit: What is it called, and 24; Edit: When does it start? 24; Edit: When does it finish? 24; Edit: What can it use? 24), 0 rows under 48
- `builder-edit-agent` A-25 open (at 1440): 2 off 6px (Close Agent 5 999; More detail 0), 1 pills (Close Agent 5 999/32)
- `builder-edit-check` A-21 open (at 1440): 6 controls off 32 (Edit: What did it test? 24; Edit: How was it tested? 24; Edit: What happened? 24; Edit: Where can it be seen? 24), 0 rows under 48
- `builder-edit-check` A-25 open (at 1440): 2 off 6px (Close Check 6 999; More detail 0), 1 pills (Close Check 6 999/32)
- `builder-edit-code` A-11 open (at 1440): left edges at 24, 62, 188
- `builder-edit-code` A-14 open (at 1440): 2 label not above (c1-title; _r_3_-code), 0 without a visible label (), fact key widths none
- `builder-edit-code` A-20 partly (at 1440): export const menu = [];
export
- `builder-edit-code` A-21 open (at 1440): 6 controls off 32 (LanguageTypeScript 51; File pathsrc/menu.ts 51; Generated withClaude Code ·  51; Remove Output of 2 24), 0 rows under 48
- `builder-edit-code` A-25 open (at 1440): 4 off 6px (Close src/menu.ts 999; LanguageTypeScript 0; File pathsrc/menu.ts 0; Generated withClaude Code ·  0), 1 pills (Close src/menu.ts 999/32)
- `builder-edit-dataset` A-11 partly (at 1440): left edges at 24, 132
- `builder-edit-dataset` A-14 open (at 1440): 1 label not above (_r_4_), 1 without a visible label (Add a detail), fact key widths none
- `builder-edit-dataset` A-21 open (at 1440): 10 controls off 32 (Open in the notepad 28; UseRetrieval 51; FormatCSV 51; Record count1,200 51), 0 rows under 48
- `builder-edit-dataset` A-22 partly (at 390): 1 controls under 44 (INPUT 358x36)
- `builder-edit-dataset` A-25 open (at 1440): 9 off 6px (Close Support tickets 999; Open in the notepad 999; UseRetrieval 0; FormatCSV 0), 2 pills (Close Support tickets 999/32; Open in the notepad 999/28)
- `builder-edit-decision` A-11 open (at 1440): left edges at 24, 39, 63, 147, 255
- `builder-edit-decision` A-14 open (at 1440): 3 label not above (_r_4_-key; _r_5_; _r_4_-ins), 3 without a visible label (Option 1; Option 2; Add a detail), fact key widths none
- `builder-edit-decision` A-21 open (at 1440): 20 controls off 32 (Open in the notepad 28; Move option 1 28; Move option 2 28; Add an option 24), 0 rows under 48
- `builder-edit-decision` A-22 open (at 390): 3 controls under 44 (INPUT 328x36; Move option 1 44x28; Move option 2 44x28)
- `builder-edit-decision` A-25 open (at 1440): 26 off 6px (Close Decision 7 999; Single choice 999; Multiple choice 999; Rating 999), 8 pills (Close Decision 7 999/32; Single choice 999/32; Multiple choice 999/32; Rating 999/32)
- `builder-edit-manual` A-21 open (at 1440): 5 controls off 32 (Edit: Who did it? 24; Edit: Where? 24; Edit: What was done? 24; Edit: What came of it? 24), 0 rows under 48
- `builder-edit-manual` A-25 open (at 1440): 2 off 6px (Close Manual step 4 999; More detail 0), 1 pills (Close Manual step 4 999/32)
- `builder-edit-prompt` A-11 partly (at 1440): left edges at 24, 132
- `builder-edit-prompt` A-14 open (at 1440): 1 label not above (_r_3_), 1 without a visible label (Title), fact key widths none
- `builder-edit-prompt` A-21 open (at 1440): 9 controls off 32 (Title 40; 1.2tickets.csvDataset 48; 1.3owner/support-botGitHub r 48; Change: Claude · Opus 5.5 24), 0 rows under 48
- `builder-edit-prompt` A-22 partly (at 390): 2 controls under 44 (Title 306x40; INPUT 358x36)
- `builder-edit-prompt` A-25 open (at 1440): 11 off 6px (No earlier step 999; Next step: 2 · Build the rou 999; Close 999; Rename prompt 999), 5 pills (No earlier step 999/32; Next step: 2 · Build the rou 999/32; Close 999/32; Rename prompt 999/32)
- `builder-edit-repo` A-11 partly (at 1440): left edges at 24, 188
- `builder-edit-repo` A-14 open (at 1440): 1 label not above (_r_3_-url), 1 without a visible label (Add a detail), fact key widths none
- `builder-edit-repo` A-21 open (at 1440): 9 controls off 32 (DescriptionThe editor 51; Third-party repositoryOwner  51; Pinned versionTag v2.10.0 51; Pathpackages/x 51), 0 rows under 48
- `builder-edit-repo` A-25 open (at 1440): 11 off 6px (Close name 999; Created in this build 999; Builder's existing repositor 999; Third-party repository 999), 4 pills (Close name 999/32; Created in this build 999/32; Builder's existing repositor 999/32; Third-party repository 999/32)
- `builder-edit-result` A-11 partly (at 1440): left edges at 24, 188
- `builder-edit-result` A-14 partly (at 1440): 1 label not above (r1-summary), 0 without a visible label (), fact key widths none
- `builder-edit-result` A-21 partly (at 1440): 2 controls off 32 (CaptionThe homepage, as ship 51; Use as cover: home.png 24), 0 rows under 48
- `builder-edit-result` A-25 open (at 1440): 2 off 6px (Close The finished homepage 999; CaptionThe homepage, as ship 0), 1 pills (Close The finished homepage 999/32)
- `builder-edit-retrieval` A-11 partly (at 1440): left edges at 24, 188
- `builder-edit-retrieval` A-14 open (at 1440): 1 label not above (_r_3_-corpus), 1 without a visible label (Add a detail), fact key widths none
- `builder-edit-retrieval` A-21 open (at 1440): 10 controls off 32 (Embedding modeltext-embeddin 51; Vector indexpgvector 51; NameSearch the categories 51; Items indexed6,000 51), 0 rows under 48
- `builder-edit-retrieval` A-25 open (at 1440): 9 off 6px (Close Search the categories 999; Embedding modeltext-embeddin 0; Vector indexpgvector 0; NameSearch the categories 0), 1 pills (Close Search the categories 999/32)
- `builder-edit-session` A-21 open (at 1440): 8 controls off 32 (Edit: Which harness? 24; Edit: Which model? 24; Edit: Where did it work? 24; Edit: What could it do witho 24), 0 rows under 48
- `builder-edit-session` A-25 open (at 1440): 2 off 6px (Close Session 2 999; More detail 0), 1 pills (Close Session 2 999/32)
- `builder-edit-system_prompt` A-11 open (at 1440): left edges at 24, 132, 188
- `builder-edit-system_prompt` A-14 open (at 1440): 2 label not above (_r_4_; _r_3_-name), 0 without a visible label (), fact key widths none
- `builder-edit-system_prompt` A-21 open (at 1440): 7 controls off 32 (Open in the notepad 28; Applies toAll prompts 51; Modelopus-5-5 51; Versionv2 51), 0 rows under 48
- `builder-edit-system_prompt` A-22 partly (at 390): 1 controls under 44 (INPUT 358x36)
- `builder-edit-system_prompt` A-25 open (at 1440): 6 off 6px (Close Brand voice 999; Open in the notepad 999; Applies toAll prompts 0; Modelopus-5-5 0), 2 pills (Close Brand voice 999/32; Open in the notepad 999/28)
- `builder-edit-team` A-21 open (at 1440): 6 controls off 32 (Edit: Which agents are in it 24; Edit: How do they work toget 24; Edit: Where do they work? 24; Edit: When does it start, an 24), 0 rows under 48
- `builder-edit-team` A-25 open (at 1440): 2 off 6px (Close Team 3 999; More detail 0), 1 pills (Close Team 3 999/32)
- `builder-edit-tool` A-21 open (at 1440): 6 controls off 32 (Edit: Which app? 24; Edit: How was it connected? 24; Edit: What did it do? 24; Edit: Whose account did it u 24), 0 rows under 48
- `builder-edit-tool` A-25 open (at 1440): 2 off 6px (Close Gmail 999; More detail 0), 1 pills (Close Gmail 999/32)
- `builder-new-agent-first` A-11 open (at 1440): left edges at 24, 132, 188
- `builder-new-agent-first` A-14 open (at 1440): 3 label not above (_r_3_-name; _r_3_-purpose; _r_8_), 0 without a visible label (), fact key widths none
- `builder-new-agent-first` A-21 partly (at 1440): 1 controls off 32 (Open in the notepad 28), 0 rows under 48
- `builder-new-agent-first` A-22 partly (at 390): 1 controls under 44 (INPUT 358x36)
- `builder-new-agent-first` A-25 open (at 1440): 4 off 6px (Close Add an agent 999; Single agent 12; Multi-agent team 12; Open in the notepad 999), 2 pills (Close Add an agent 999/32; Open in the notepad 999/28)
- `builder-new-agent-review` A-21 open (at 1440): 6 controls off 32 (Edit: What is it called, and 24; Edit: When does it start? 24; Edit: When does it finish? 24; Edit: What can it use? 24), 0 rows under 48
- `builder-new-agent-review` A-25 open (at 1440): 1 off 6px (Close Add an agent 999), 1 pills (Close Add an agent 999/32)
- `builder-new-check-first` A-11 partly (at 1440): left edges at 24, 132
- `builder-new-check-first` A-14 open (at 1440): 2 label not above (_r_9_; _r_d_), 0 without a visible label (), fact key widths none
- `builder-new-check-first` A-21 partly (at 1440): 2 controls off 32 (Open in the notepad 28; Open in the notepad 28), 0 rows under 48
- `builder-new-check-first` A-22 partly (at 390): 2 controls under 44 (INPUT 358x36; INPUT 358x36)
- `builder-new-check-first` A-25 open (at 1440): 3 off 6px (Close Add a check 999; Open in the notepad 999; Open in the notepad 999), 3 pills (Close Add a check 999/32; Open in the notepad 999/28; Open in the notepad 999/28)
- `builder-new-check-review` A-21 open (at 1440): 6 controls off 32 (Edit: What did it test? 24; Edit: How was it tested? 24; Edit: What happened? 24; Edit: Where can it be seen? 24), 0 rows under 48
- `builder-new-check-review` A-25 open (at 1440): 2 off 6px (Close Add a check 999; More detail 0), 1 pills (Close Add a check 999/32)
- `builder-new-code` A-11 partly (at 1440): left edges at 24, 62
- `builder-new-code` A-14 partly (at 1440): 1 label not above (_r_8_-code), 0 without a visible label (), fact key widths none
- `builder-new-code` A-21 open (at 1440): 3 controls off 32 (Language 40; File path 40; Generated with 40), 0 rows under 48
- `builder-new-code` A-25 open (at 1440): 4 off 6px (Close Add code 999; Language 0; File path 0; Generated with 0), 1 pills (Close Add code 999/32)
- `builder-new-dataset` A-11 partly (at 1440): left edges at 24, 132
- `builder-new-dataset` A-14 partly (at 1440): 1 label not above (_r_8_), 0 without a visible label (), fact key widths none
- `builder-new-dataset` A-21 open (at 1440): 7 controls off 32 (Open in the notepad 28; Use 40; Format 40; Record count 40), 0 rows under 48
- `builder-new-dataset` A-22 partly (at 390): 1 controls under 44 (INPUT 358x36)
- `builder-new-dataset` A-25 open (at 1440): 8 off 6px (Close Add a dataset 999; Open in the notepad 999; Use 0; Format 0), 2 pills (Close Add a dataset 999/32; Open in the notepad 999/28)
- `builder-new-decision` A-11 open (at 1440): left edges at 24, 39, 63, 147, 255
- `builder-new-decision` A-14 open (at 1440): 3 label not above (_r_b_-key; _r_c_; _r_b_-ins), 3 without a visible label (Option 1; Option 2; Add a detail), fact key widths none
- `builder-new-decision` A-21 open (at 1440): 20 controls off 32 (Open in the notepad 28; Move option 1 28; Move option 2 28; Add an option 24), 0 rows under 48
- `builder-new-decision` A-22 open (at 390): 3 controls under 44 (INPUT 328x36; Move option 1 44x28; Move option 2 44x28)
- `builder-new-decision` A-25 open (at 1440): 26 off 6px (Close Add a decision 999; Single choice 999; Multiple choice 999; Rating 999), 8 pills (Close Add a decision 999/32; Single choice 999/32; Multiple choice 999/32; Rating 999/32)
- `builder-new-manual-first` A-21 partly (at 1440): 2 controls off 32 (_r_5_-who 1; _r_5_-who 1), 0 rows under 48
- `builder-new-manual-first` A-22 partly (at 390): 2 controls under 44 (_r_0_-who 1x1; _r_0_-who 1x1)
- `builder-new-manual-first` A-25 open (at 1440): 3 off 6px (Close Add a manual step 999; _r_5_-who 0.5; _r_5_-who 0.5), 3 pills (Close Add a manual step 999/32; _r_5_-who 0.5/1; _r_5_-who 0.5/1)
- `builder-new-manual-review` A-21 open (at 1440): 4 controls off 32 (Edit: Who did it? 24; Edit: Where? 24; Edit: What was done? 24; Edit: What came of it? 24), 0 rows under 48
- `builder-new-manual-review` A-25 open (at 1440): 1 off 6px (Close Add a manual step 999), 1 pills (Close Add a manual step 999/32)
- `builder-new-prompt` A-14 partly (at 1440): 0 label not above (), 1 without a visible label (Title), fact key widths none
- `builder-new-prompt` A-17 open (at 1440): 8 styles: 13/400 rgb(140, 147, 142); 13/400 rgb(237, 239, 236); 17/500 rgb(237, 239, 236); 13/400 mono rgb(237, 239, 236); 15/400 rgb(237, 239, 236); 11.5/400 rgb(140, 147, 142); 11.5/400 rgb(237, 239, 236); 13/500 rgb(164, 170, 165)
- `builder-new-prompt` A-19 open (at 1440): 3 text under 12px (11.5px Uses; 11.5px Output of 2 · Prompt 2; 11.5px menu.pdf), 0 off weights 400 and 500 ()
- `builder-new-prompt` A-21 open (at 1440): 5 controls off 32 (Title 40; Model settingsSonnet 5.5 51; Started by an event 40; Web search, memory and proje 40), 0 rows under 48
- `builder-new-prompt` A-22 partly (at 390): 1 controls under 44 (Title 306x40)
- `builder-new-prompt` A-25 open (at 1440): 8 off 6px (Previous step: 2 · Prompt 2 999; Next step: 4 · Prompt 4 999; Close 999; Rename prompt 999), 4 pills (Previous step: 2 · Prompt 2 999/32; Next step: 4 · Prompt 4 999/32; Close 999/32; Rename prompt 999/32)
- `builder-new-repo` A-11 partly (at 1440): left edges at 24, 188
- `builder-new-repo` A-14 partly (at 1440): 1 label not above (_r_7_-url), 0 without a visible label (), fact key widths none
- `builder-new-repo` A-21 open (at 1440): 5 controls off 32 (Description 40; Pinned version 40; Path 40; Key files 40), 0 rows under 48
- `builder-new-repo` A-25 open (at 1440): 9 off 6px (Close Add a GitHub repositor 999; Created in this build 999; Builder's existing repositor 999; Third-party repository 999), 4 pills (Close Add a GitHub repositor 999/32; Created in this build 999/32; Builder's existing repositor 999/32; Third-party repository 999/32)
- `builder-new-result` A-21 partly (at 1440): 1 controls off 32 (Caption 40), 0 rows under 48
- `builder-new-result` A-25 open (at 1440): 2 off 6px (Close Add a result 999; Caption 0), 1 pills (Close Add a result 999/32)
- `builder-new-retrieval` A-11 partly (at 1440): left edges at 24, 188
- `builder-new-retrieval` A-14 open (at 1440): 1 label not above (_r_a_-corpus), 1 without a visible label (Add a detail), fact key widths none
- `builder-new-retrieval` A-21 open (at 1440): 8 controls off 32 (Embedding model 40; Vector index 40; Name 40; Items indexed 40), 0 rows under 48
- `builder-new-retrieval` A-25 open (at 1440): 9 off 6px (Close Add retrieval 999; Embedding model 0; Vector index 0; Name 0), 1 pills (Close Add retrieval 999/32)
- `builder-new-session-first` A-25 open (at 1440): 1 off 6px (Close Session 2 999), 1 pills (Close Session 2 999/32)
- `builder-new-session-review` A-21 open (at 1440): 8 controls off 32 (Edit: Which harness? 24; Edit: Which model? 24; Edit: Where did it work? 24; Edit: What could it do witho 24), 0 rows under 48
- `builder-new-session-review` A-25 open (at 1440): 2 off 6px (Close Session 2 999; More detail 0), 1 pills (Close Session 2 999/32)
- `builder-new-system-prompt` A-11 open (at 1440): left edges at 24, 132, 188
- `builder-new-system-prompt` A-14 open (at 1440): 2 label not above (_r_8_; _r_7_-name), 0 without a visible label (), fact key widths none
- `builder-new-system-prompt` A-21 open (at 1440): 5 controls off 32 (Open in the notepad 28; Applies toAll prompts 51; Model 40; Version 40), 0 rows under 48
- `builder-new-system-prompt` A-22 partly (at 390): 1 controls under 44 (INPUT 358x36)
- `builder-new-system-prompt` A-25 open (at 1440): 6 off 6px (Close Add a system prompt 999; Open in the notepad 999; Applies toAll prompts 0; Model 0), 2 pills (Close Add a system prompt 999/32; Open in the notepad 999/28)
- `builder-new-team-first` A-11 partly (at 1440): left edges at 24, 188
- `builder-new-team-first` A-14 partly (at 1440): 1 label not above (_r_3_-name), 0 without a visible label (), fact key widths none
- `builder-new-team-first` A-21 partly (at 1440): 1 controls off 32 (Add an agent 24), 0 rows under 48
- `builder-new-team-first` A-25 open (at 1440): 3 off 6px (Close Add a team 999; Single agent 12; Multi-agent team 12), 1 pills (Close Add a team 999/32)
- `builder-new-team-review` A-21 open (at 1440): 6 controls off 32 (Edit: Which agents are in it 24; Edit: How do they work toget 24; Edit: Where do they work? 24; Edit: When does it start, an 24), 0 rows under 48
- `builder-new-team-review` A-25 open (at 1440): 2 off 6px (Close Add a team 999; More detail 0), 1 pills (Close Add a team 999/32)
- `builder-new-tool-first` A-25 open (at 1440): 1 off 6px (Close Add a tool 999), 1 pills (Close Add a tool 999/32)
- `builder-new-tool-review` A-21 open (at 1440): 5 controls off 32 (Edit: Which app? 24; Edit: How was it connected? 24; Edit: What did it do? 24; Edit: Whose account did it u 24), 0 rows under 48
- `builder-new-tool-review` A-25 open (at 1440): 1 off 6px (Close Add a tool 999), 1 pills (Close Add a tool 999/32)
- `connected-wd-agent` A-19 open (at 1440): 0 text under 12px (), 1 off weights 400 and 500 (600 Copy as a starting point)
- `connected-wd-agent` A-25 open (at 1440): 4 off 6px (Previous step: 2 · Build the 999; Next step: 4 · Routing accur 999; Close 999; Copy as a starting point 16), 4 pills (Previous step: 2 · Build the 999/32; Next step: 4 · Routing accur 999/32; Close 999/32; Copy as a starting point 16/32)
- `connected-wd-file` A-21 partly (at 1440): 1 controls off 32 (1Plan the ticket routerPromp 48), 0 rows under 48
- `connected-wd-file` A-25 open (at 1440): 4 off 6px (Previous step: 1.3 · owner/s 999; Next step: 2 · Build the rou 999; Close 999; 1Plan the ticket routerPromp 0), 3 pills (Previous step: 1.3 · owner/s 999/32; Next step: 2 · Build the rou 999/32; Close 999/32)
- `part-agent` A-19 open (at 1440): 0 text under 12px (), 1 off weights 400 and 500 (600 Copy as a starting point)
- `part-agent` A-25 open (at 1440): 2 off 6px (Close 999; Copy as a starting point 16), 2 pills (Close 999/32; Copy as a starting point 16/32)
- `part-result` A-21 partly (at 1440): 1 controls off 32 (4Hero photoPrompt 48), 0 rows under 48
- `part-result` A-25 open (at 1440): 2 off 6px (Close 999; 4Hero photoPrompt 0), 1 pills (Close 999/32)
- `reader-check` A-25 open (at 1440): 3 off 6px (Previous step: 2.2 · Traceba 999; Next step: 4 · Hero photo 999; Close 999), 3 pills (Previous step: 2.2 · Traceba 999/32; Next step: 4 · Hero photo 999/32; Close 999/32)
- `reader-code` A-19 open (at 1440): 0 text under 12px (), 1 off weights 400 and 500 (600 Copy code)
- `reader-code` A-20 partly (at 1440): Traceback (most recent call la
- `reader-code` A-21 partly (at 1440): 1 controls off 32 (2Build the routerPrompt 48), 0 rows under 48
- `reader-code` A-25 open (at 1440): 5 off 6px (Previous step: 2 · Build the 999; Next step: 3 · Routing accur 999; Close 999; Copy code 16), 4 pills (Previous step: 2 · Build the 999/32; Next step: 3 · Routing accur 999/32; Close 999/32; Copy code 16/32)
- `reader-dataset` A-21 partly (at 1440): 1 controls off 32 (1Plan the ticket routerPromp 48), 0 rows under 48
- `reader-dataset` A-25 open (at 1440): 4 off 6px (Previous step: 1 · Plan the  999; Next step: 1.3 · owner/suppo 999; Close 999; 1Plan the ticket routerPromp 0), 3 pills (Previous step: 1 · Plan the  999/32; Next step: 1.3 · owner/suppo 999/32; Close 999/32)
- `reader-prompt` A-17 partly (at 1440): 7 styles: 13/400 rgb(140, 147, 142); 20/500 rgb(237, 239, 236); 17/500 rgb(237, 239, 236); 13/400 mono rgb(237, 239, 236); 15/400 rgb(237, 239, 236); 13/500 rgb(164, 170, 165); 13/400 rgb(164, 170, 165)
- `reader-prompt` A-21 open (at 1440): 3 controls off 32 (Open categories.png 72; 1.2tickets.csvDataset 48; 1.3owner/support-botGitHub r 48), 0 rows under 48
- `reader-prompt` A-25 open (at 1440): 6 off 6px (No earlier step 999; Next step: 2 · Build the rou 999; Close 999; Open categories.png 9), 3 pills (No earlier step 999/32; Next step: 2 · Build the rou 999/32; Close 999/32)
- `reader-repo` A-21 partly (at 1440): 1 controls off 32 (1Plan the ticket routerPromp 48), 0 rows under 48
- `reader-repo` A-25 open (at 1440): 4 off 6px (Previous step: 1.2 · tickets 999; Next step: 2 · Build the rou 999; Close 999; 1Plan the ticket routerPromp 0), 3 pills (Previous step: 1.2 · tickets 999/32; Next step: 2 · Build the rou 999/32; Close 999/32)
- `reader-session` A-21 partly (at 1440): 2 controls off 32 (2Build the routerPrompt 48; 3Routing accuracyCheck 48), 0 rows under 48
- `reader-session` A-25 open (at 1440): 5 off 6px (Previous step: Session 1 999; Next step: Session 3 999; Close 999; 2Build the routerPrompt 0), 3 pills (Previous step: Session 1 999/32; Next step: Session 3 999/32; Close 999/32)
- `wd-agent-builder` A-21 open (at 1440): 7 controls off 32 (Edit: What is it called, and 24; Edit: When does it start? 24; Edit: When does it finish? 24; Edit: What can it use? 24), 0 rows under 48
- `wd-agent-builder` A-25 open (at 1440): 4 off 6px (Previous step: 2 · Build the 999; Next step: 4 · Routing accur 999; Close Ticket router 999; More detail 0), 3 pills (Previous step: 2 · Build the 999/32; Next step: 4 · Routing accur 999/32; Close Ticket router 999/32)
- `wd-agent-reader` A-19 open (at 1440): 0 text under 12px (), 1 off weights 400 and 500 (600 Copy as a starting point)
- `wd-agent-reader` A-25 open (at 1440): 4 off 6px (Previous step: 2 · Build the 999; Next step: 4 · Routing accur 999; Close 999; Copy as a starting point 16), 4 pills (Previous step: 2 · Build the 999/32; Next step: 4 · Routing accur 999/32; Close 999/32; Copy as a starting point 16/32)
- `wd-check-builder` A-21 open (at 1440): 6 controls off 32 (Edit: What did it test? 24; Edit: How was it tested? 24; Edit: What happened? 24; Edit: Where can it be seen? 24), 0 rows under 48
- `wd-check-builder` A-25 open (at 1440): 4 off 6px (Previous step: 3 · Ticket ro 999; Next step: 5 · Write the tea 999; Close Routing accuracy 999; More detail 0), 3 pills (Previous step: 3 · Ticket ro 999/32; Next step: 5 · Write the tea 999/32; Close Routing accuracy 999/32)
- `wd-check-reader` A-25 open (at 1440): 3 off 6px (Previous step: 3 · Ticket ro 999; Next step: 5 · Write the tea 999; Close 999), 3 pills (Previous step: 3 · Ticket ro 999/32; Next step: 5 · Write the tea 999/32; Close 999/32)
- `wd-code-builder` A-11 open (at 1440): left edges at 24, 62, 188
- `wd-code-builder` A-14 open (at 1440): 2 label not above (w12-title; _r_6_-code), 0 without a visible label (), fact key widths none
- `wd-code-builder` A-20 partly (at 1440): export function route(subject:
- `wd-code-builder` A-21 open (at 1440): 6 controls off 32 (LanguageTypeScript 51; File pathrouter/route.ts 51; Generated withClaude Code 51; Add file name 24), 0 rows under 48
- `wd-code-builder` A-25 open (at 1440): 6 off 6px (Previous step: 6 · Review th 999; Next step: 8 · team 999; Close router/route.ts 999; LanguageTypeScript 0), 3 pills (Previous step: 6 · Review th 999/32; Next step: 8 · team 999/32; Close router/route.ts 999/32)
- `wd-code-reader` A-19 open (at 1440): 0 text under 12px (), 1 off weights 400 and 500 (600 Copy code)
- `wd-code-reader` A-20 partly (at 1440): export function route(subject:
- `wd-code-reader` A-25 open (at 1440): 4 off 6px (Previous step: 6 · Review th 999; Next step: 8 · team 999; Close 999; Copy code 16), 4 pills (Previous step: 6 · Review th 999/32; Next step: 8 · team 999/32; Close 999/32; Copy code 16/32)
- `wd-dataset-builder` A-11 partly (at 1440): left edges at 24, 132
- `wd-dataset-builder` A-14 partly (at 1440): 1 label not above (_r_9_), 0 without a visible label (), fact key widths none
- `wd-dataset-builder` A-21 open (at 1440): 7 controls off 32 (Open in the notepad 28; FormatCSV 51; Record count240 51; Columnsid, subject, body, te 51), 0 rows under 48
- `wd-dataset-builder` A-22 partly (at 390): 1 controls under 44 (INPUT 358x36)
- `wd-dataset-builder` A-25 open (at 1440): 10 off 6px (Previous step: 1 · Plan the  999; Next step: 1.3 · owner/suppo 999; Close tickets.csv 999; Open in the notepad 999), 4 pills (Previous step: 1 · Plan the  999/32; Next step: 1.3 · owner/suppo 999/32; Close tickets.csv 999/32; Open in the notepad 999/28)
- `wd-dataset-new` A-11 partly (at 1440): left edges at 24, 132
- `wd-dataset-new` A-14 partly (at 1440): 1 label not above (_r_7_), 0 without a visible label (), fact key widths none
- `wd-dataset-new` A-21 open (at 1440): 7 controls off 32 (Open in the notepad 28; Use 40; Format 40; Record count 40), 0 rows under 48
- `wd-dataset-new` A-22 partly (at 390): 1 controls under 44 (INPUT 358x36)
- `wd-dataset-new` A-25 open (at 1440): 8 off 6px (Close Add a dataset 999; Open in the notepad 999; Use 0; Format 0), 2 pills (Close Add a dataset 999/32; Open in the notepad 999/28)
- `wd-dataset-reader` A-21 partly (at 1440): 1 controls off 32 (1Plan the ticket routerPromp 48), 0 rows under 48
- `wd-dataset-reader` A-25 open (at 1440): 4 off 6px (Previous step: 1 · Plan the  999; Next step: 1.3 · owner/suppo 999; Close 999; 1Plan the ticket routerPromp 0), 3 pills (Previous step: 1 · Plan the  999/32; Next step: 1.3 · owner/suppo 999/32; Close 999/32)
- `wd-dataset2-builder` A-11 partly (at 1440): left edges at 24, 132
- `wd-dataset2-builder` A-14 open (at 1440): 1 label not above (_r_8_), 1 without a visible label (Add a detail), fact key widths none
- `wd-dataset2-builder` A-21 open (at 1440): 8 controls off 32 (Open in the notepad 28; UseRetrieval 51; FormatJSON 51; Record count312 51), 0 rows under 48
- `wd-dataset2-builder` A-22 partly (at 390): 1 controls under 44 (INPUT 358x36)
- `wd-dataset2-builder` A-25 open (at 1440): 11 off 6px (Previous step: 5 · Write the 999; Next step: 6 · Review the gu 999; Close help-articles.json 999; Open in the notepad 999), 4 pills (Previous step: 5 · Write the 999/32; Next step: 6 · Review the gu 999/32; Close help-articles.json 999/32; Open in the notepad 999/28)
- `wd-dataset2-reader` A-21 partly (at 1440): 1 controls off 32 (5Write the team guidePrompt 48), 0 rows under 48
- `wd-dataset2-reader` A-25 open (at 1440): 4 off 6px (Previous step: 5 · Write the 999; Next step: 6 · Review the gu 999; Close 999; 5Write the team guidePrompt 0), 3 pills (Previous step: 5 · Write the 999/32; Next step: 6 · Review the gu 999/32; Close 999/32)
- `wd-decision-builder` A-11 open (at 1440): left edges at 24, 39, 63, 147, 255
- `wd-decision-builder` A-14 open (at 1440): 3 label not above (_r_7_-key; _r_8_; _r_7_-ins), 4 without a visible label (Option 1; Option 2; Option 3), fact key widths none
- `wd-decision-builder` A-21 open (at 1440): 23 controls off 32 (Open in the notepad 28; Move option 1 28; Move option 2 28; Move option 3 28), 0 rows under 48
- `wd-decision-builder` A-22 open (at 390): 4 controls under 44 (INPUT 328x36; Move option 1 44x28; Move option 2 44x28; Move option 3 44x28)
- `wd-decision-builder` A-25 open (at 1440): 32 off 6px (Previous step: 7 · router/ro 999; Next step: 9 · Gmail 999; Close team 999; Single choice 999), 13 pills (Previous step: 7 · router/ro 999/32; Next step: 9 · Gmail 999/32; Close team 999/32; Single choice 999/32)
- `wd-decision-reader` A-19 open (at 1440): 0 text under 12px (), 1 off weights 400 and 500 (600 Copy as a request)
- `wd-decision-reader` A-25 open (at 1440): 4 off 6px (Previous step: 7 · router/ro 999; Next step: 9 · Gmail 999; Close 999; Copy as a request 16), 4 pills (Previous step: 7 · router/ro 999/32; Next step: 9 · Gmail 999/32; Close 999/32; Copy as a request 16/32)
- `wd-file-reader` A-21 partly (at 1440): 1 controls off 32 (1Plan the ticket routerPromp 48), 0 rows under 48
- `wd-file-reader` A-25 open (at 1440): 4 off 6px (Previous step: 1.3 · owner/s 999; Next step: 2 · Build the rou 999; Close 999; 1Plan the ticket routerPromp 0), 3 pills (Previous step: 1.3 · owner/s 999/32; Next step: 2 · Build the rou 999/32; Close 999/32)
- `wd-manual-builder` A-21 open (at 1440): 5 controls off 32 (Edit: Who did it? 24; Edit: Where? 24; Edit: What was done? 24; Edit: What came of it? 24), 0 rows under 48
- `wd-manual-builder` A-25 open (at 1440): 4 off 6px (Previous step: 5.2 · help-ar 999; Next step: 7 · router/route. 999; Close Review the guide 999; More detail 0), 3 pills (Previous step: 5.2 · help-ar 999/32; Next step: 7 · router/route. 999/32; Close Review the guide 999/32)
- `wd-manual-reader` A-25 open (at 1440): 3 off 6px (Previous step: 5.2 · help-ar 999; Next step: 7 · router/route. 999; Close 999), 3 pills (Previous step: 5.2 · help-ar 999/32; Next step: 7 · router/route. 999/32; Close 999/32)
- `wd-prompt-builder` A-11 partly (at 1440): left edges at 24, 132
- `wd-prompt-builder` A-14 open (at 1440): 1 label not above (_r_8_), 1 without a visible label (Title), fact key widths none
- `wd-prompt-builder` A-21 open (at 1440): 10 controls off 32 (Title 40; 1.2tickets.csvDataset 48; 1.3owner/support-botGitHub r 48; 1.4categories.pngFile 48), 0 rows under 48
- `wd-prompt-builder` A-22 partly (at 390): 2 controls under 44 (Title 306x40; INPUT 358x36)
- `wd-prompt-builder` A-25 open (at 1440): 12 off 6px (No earlier step 999; Next step: 2 · Build the rou 999; Close 999; Rename prompt 999), 5 pills (No earlier step 999/32; Next step: 2 · Build the rou 999/32; Close 999/32; Rename prompt 999/32)
- `wd-prompt-builder-long` A-11 partly (at 1440): left edges at 24, 132
- `wd-prompt-builder-long` A-14 open (at 1440): 1 label not above (_r_7_), 1 without a visible label (Title), fact key widths none
- `wd-prompt-builder-long` A-21 open (at 1440): 10 controls off 32 (Title 40; 1.2tickets.csvDataset 48; 1.3owner/support-botGitHub r 48; 1.4categories.pngFile 48), 0 rows under 48
- `wd-prompt-builder-long` A-22 partly (at 390): 2 controls under 44 (Title 306x40; INPUT 358x36)
- `wd-prompt-builder-long` A-25 open (at 1440): 12 off 6px (No earlier step 999; Next step: 2 · Build the rou 999; Close 999; Rename prompt 999), 5 pills (No earlier step 999/32; Next step: 2 · Build the rou 999/32; Close 999/32; Rename prompt 999/32)
- `wd-prompt-reader` A-17 partly (at 1440): 7 styles: 13/400 rgb(140, 147, 142); 20/500 rgb(237, 239, 236); 17/500 rgb(237, 239, 236); 13/400 mono rgb(237, 239, 236); 15/400 rgb(237, 239, 236); 13/500 rgb(164, 170, 165); 13/400 rgb(164, 170, 165)
- `wd-prompt-reader` A-21 open (at 1440): 3 controls off 32 (1.2tickets.csvDataset 48; 1.3owner/support-botGitHub r 48; 1.4categories.pngFile 48), 0 rows under 48
- `wd-prompt-reader` A-25 open (at 1440): 6 off 6px (No earlier step 999; Next step: 2 · Build the rou 999; Close 999; 1.2tickets.csvDataset 0), 3 pills (No earlier step 999/32; Next step: 2 · Build the rou 999/32; Close 999/32)
- `wd-prompt-reader-long` A-17 partly (at 1440): 7 styles: 13/400 rgb(140, 147, 142); 20/500 rgb(237, 239, 236); 17/500 rgb(237, 239, 236); 13/400 mono rgb(237, 239, 236); 15/400 rgb(237, 239, 236); 13/500 rgb(164, 170, 165); 13/400 rgb(164, 170, 165)
- `wd-prompt-reader-long` A-21 open (at 1440): 3 controls off 32 (1.2tickets.csvDataset 48; 1.3owner/support-botGitHub r 48; 1.4categories.pngFile 48), 0 rows under 48
- `wd-prompt-reader-long` A-25 open (at 1440): 6 off 6px (No earlier step 999; Next step: 2 · Build the rou 999; Close 999; 1.2tickets.csvDataset 0), 3 pills (No earlier step 999/32; Next step: 2 · Build the rou 999/32; Close 999/32)
- `wd-repo-builder` A-11 partly (at 1440): left edges at 24, 188
- `wd-repo-builder` A-14 open (at 1440): 1 label not above (_r_6_-url), 1 without a visible label (Add a detail), fact key widths none
- `wd-repo-builder` A-21 open (at 1440): 8 controls off 32 (DescriptionOur current suppo 51; Visibility 40; Generated with 40; Deployed URL 40), 0 rows under 48
- `wd-repo-builder` A-25 open (at 1440): 14 off 6px (Previous step: 1.2 · tickets 999; Next step: 1.4 · categories. 999; Close owner/support-bot 999; Created in this build 999), 6 pills (Previous step: 1.2 · tickets 999/32; Next step: 1.4 · categories. 999/32; Close owner/support-bot 999/32; Created in this build 999/32)
- `wd-repo-reader` A-21 partly (at 1440): 1 controls off 32 (1Plan the ticket routerPromp 48), 0 rows under 48
- `wd-repo-reader` A-25 open (at 1440): 4 off 6px (Previous step: 1.2 · tickets 999; Next step: 1.4 · categories. 999; Close 999; 1Plan the ticket routerPromp 0), 3 pills (Previous step: 1.2 · tickets 999/32; Next step: 1.4 · categories. 999/32; Close 999/32)
- `wd-result-builder` A-11 partly (at 1440): left edges at 24, 188
- `wd-result-builder` A-14 partly (at 1440): 1 label not above (r1-summary), 0 without a visible label (), fact key widths none
- `wd-result-builder` A-21 partly (at 1440): 1 controls off 32 (Caption 40), 0 rows under 48
- `wd-result-builder` A-25 open (at 1440): 2 off 6px (Close The ticket router, rou 999; Caption 0), 1 pills (Close The ticket router, rou 999/32)
- `wd-result-reader` A-21 partly (at 1440): 1 controls off 32 (2Build the routerPrompt 48), 0 rows under 48
- `wd-result-reader` A-25 open (at 1440): 2 off 6px (Close 999; 2Build the routerPrompt 0), 1 pills (Close 999/32)
- `wd-session-builder` A-21 open (at 1440): 8 controls off 32 (Edit: Which harness? 24; Edit: Which model? 24; Edit: Where did it work? 24; Edit: What could it do witho 24), 0 rows under 48
- `wd-session-builder` A-25 open (at 1440): 2 off 6px (Close Session 1 999; More detail 0), 1 pills (Close Session 1 999/32)
- `wd-session-reader` A-21 open (at 1440): 9 controls off 32 (1Plan the ticket routerPromp 48; 2Build the routerPrompt 48; 3Ticket routerAgent 48; 4Routing accuracyCheck 48), 0 rows under 48
- `wd-session-reader` A-25 open (at 1440): 12 off 6px (No earlier step 999; No later step 999; Close 999; 1Plan the ticket routerPromp 0), 3 pills (No earlier step 999/32; No later step 999/32; Close 999/32)
- `wd-tool-builder` A-21 open (at 1440): 6 controls off 32 (Edit: Which app? 24; Edit: How was it connected? 24; Edit: What did it do? 24; Edit: Whose account did it u 24), 0 rows under 48
- `wd-tool-builder` A-25 open (at 1440): 4 off 6px (Previous step: 8 · team 999; No later step 999; Close Gmail 999; More detail 0), 3 pills (Previous step: 8 · team 999/32; No later step 999/32; Close Gmail 999/32)
- `wd-tool-reader` A-25 open (at 1440): 3 off 6px (Previous step: 8 · team 999; No later step 999; Close 999), 3 pills (Previous step: 8 · team 999/32; No later step 999/32; Close 999/32)
