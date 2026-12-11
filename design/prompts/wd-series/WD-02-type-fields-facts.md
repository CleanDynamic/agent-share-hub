# WD-02: Type, fields and facts

Read `design/prompts/wd-series/README.md` (Decisions 1 and 2) and `design/audits/wd/wd-01-before.md` first.

Pull request title: **WD-02 type, fields and facts in step windows**. Branch `wd-02-type-fields-facts`.

## Part 0

Plan file `design/audits/wd/wd-02-before.md`: run the text-style census the audit used (A-17, A-19) on every window and list each style found, its size, weight, colour and role, and the constant in `modalRecipes.tsx` it comes from (`LABEL`, `STRONG_LABEL`, `HINT`, `COUNT`, `GROUP_TITLE`, `NOTE`, `BODY_TEXT`, `REVIEW_ANSWER`, `REVIEW_NOTE`) or the inline style that sets it. Then list every control height and radius found (A-21, A-25).

## Part 1: text styles (Decision 1)

Six roles, no more, each one constant in `modalRecipes.tsx`:

| Role | Size | Weight | Colour |
| --- | --- | --- | --- |
| Window title | `textStep.title` 20 | 500 | `t.text` |
| Section head | `textStep.section` 17 | 500 | `t.text` |
| Body and field text | `textStep.body` 15 | 400 | `t.text` |
| Field label, fact key | `textStep.meta` 13 | 500 | `t.text2` |
| Meta, hint, count, status | `textStep.meta` 13 | 400 | `t.label` |
| Data (file names, ids, counts, code) | `textStep.meta` 13 or 12 in a table | 400, in `DM_MONO` | `t.text` |

Point every window's text at these. Weight 600 goes everywhere in a window. Mono only for file names, ids, counts and code (A-20). The phone keeps 16 in fields so iOS doesn't zoom.

## Part 2: controls (Decision 2)

- Every input, select, button and segmented choice in a window is `size.control` (32) high on desktop and `size.touch` (44) under 768. `fieldStyle`'s 40 becomes `size.control`. Icon buttons in rows are `size.controlSmall` (24) with a 44px hit area (A-22).
- Change `--r-control` from 18px to 6px in both theme blocks of `src/index.css` and in `RADIUS` (`src/lib/theme/radius.ts`), and correct radius.ts's comments to the values the file actually holds (Decision 2). Update `radius.test.ts` and `css-parity.test.ts`: the rule that steps upward "from chip to control, then field" no longer holds, so the test checks instead that no control step is half its control's height or more. No other radius token changes.
- Fields, text boxes, selects, chips that are choices, and buttons inside windows all use `r.control`. `areaStyle` and `fieldStyle` stop reading `r.area` and `r.field`. List every other consumer of `r-field` and `r-area` for WD-10; don't change them here.
- Because every button and input on the site reads `--r-control`, film the home page, Builds, the build page, the composer, OpenBuilds, Library and the settings pages at 1440 and 390 in both themes before and after, into `design/audits/wd/wd-02/site/`, and list anything that now looks wrong (a control whose shape depended on 18px, a focus ring that no longer fits). Fix those inside this prompt.
- Segmented choices (`ChoiceGrid` where it shows up to six short options) are a row of 32px buttons with the picked one marked by `aria-pressed`, a lighter fill and an edge, as `proposed/dataset-builder-edit.png` draws Source and Role.

## Part 3: labels and facts

- Every editable field has its label above it (A-14), with its one helper line under the field. A hint that repeats the label goes (A-15).
- Read-only facts are rows of key and value: one key width per window (128, or 96 where every key is short), the value at body size, a hairline between rows. Use this in reader windows and in builder windows for facts that open their own editor (a row with a chevron). `DetailRows` and `readerSections.tsx` draw them; one component for both.
- Two labels in one window never differ by a single word (A-16). List every pair you rename.

## Part 4: compare and check

Film every window at 1440 and 390 in both themes into `design/audits/wd/wd-02/`. Run A-11, A-14 to A-23 and A-25 on each (A-25 must hold: no control is a pill) and list holds, partly, open. Tests: the census helper as a unit test over the dev kit windows (no more than six styles, no weight 600); every control 32 high at 1440.
