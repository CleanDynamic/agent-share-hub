# Classification: the reference

The target for the CL series (`design/prompts/cl-series/`), dusk theme:
- **`today` pictures:** main on 16 December 2026.
- **`proposed` pictures:** the same screens with the change drawn over them by `source/cl.js.txt` and `source/wd.js.txt`. None of it is in the code yet.

Where the pictures come from:
- **The window pictures:** the composer's Classification window on the inheritance tax build (`e2e/fixtures/map-visualiser`, `iht`).
- **The Builds pictures:** the kit pages `/dev/kit/pages/vision-builds-classification` and `vision-builds-table`, with their 120 sample builds. The real `/builds` page is empty with this fixture.

The build's own facts in the pictures are real:
- the results;
- Step 19's letter drafter;
- Step 22's review;
- the Microsoft 365 connection;
- the cost and its date.

Everything else is example content for the pictures. This includes the counts in the filters, the cards' rows, and the "36% charity rate" note.

## Pictures

| Picture | Shows |
| --- | --- |
| `01-today-editor.jpg` | The Classification sheet: preview "Gemini + Claude · Web app · Runs on AI · Some setup"; Field "Suggested: Tax", Task "Suggested: Code", Setting "Suggested: Charity"; Tools and stack; Data handled; Age suitability |
| `01-proposed-editor.jpg` | The window in the step windows' recipe: Card (the two lines), About it (Subject, Task, Used for), Results · 2 with Not results, Using it, To rebuild, Notices, Hidden · 4; "Saved · just now" and Done |
| `02-today-filters.jpg` | Filters, Classification group: Field, the Autonomy scale, Tools and stack |
| `02-proposed-filters.jpg` | One column: Find a filter, the groups as choices, then Result, Subject · 1, Tools · 1 (Any selected or All selected, Used for), To rebuild, Actions without approval · 1, AI when used, More · 12, and Add a column for each filter; "18 builds match" and Apply |
| `03-today-cards.jpg` | Builds › Classification: cards with "· Regulated area" and "Fully autonomous"; the key "Under each facet: from n tiles…" |
| `03-proposed-cards.jpg` | Cards as tiles: kind and builder, title, then label rows with where each came from as a small mark (You said, You marked, From n steps, Corrected); chips and key aligned with the grid |
| `04-proposed-reader.jpg` | A reader's window for Account research brief: one summary line, then About it, Made with, Using it, To rebuild, Notices as fact rows; "Not stated" in the quiet colour; "Labelled by @mira" and Suggest an edit |
| `05-today-table.jpg` | The table: What was built, Field, Cost to use |
| `05-proposed-table.jpg` | The same rows with Result, Subject, Paid service and the new value words |

In the proposed reader picture, unanswered rows read "Not stated". The series uses "Not recorded" (README Decision 5).

## Measures

The windows use the step windows' recipe (WD series, `modalRecipes.tsx`). Where a value here differs from a token, the token wins.

- **Window:**
  - 440 wide;
  - padding 24;
  - sections 32 apart;
  - the window's fill, radius 12;
  - the body scrolls only once the window reaches the screen's height less 48.
- **Header:**
  - the eyebrow at 13/20 `--label`;
  - previous, next and close as 32px squares, 8 apart;
  - the title at 20/28 500;
  - the place line at 13/20 `--label`, 4 below.
- **Section head:** 17/24 500, its fact as "· n" at 13 `--label`. One text action at the right: 13/20 500 `--text2`, underlined 3 below.
- **Field:** the label 13/20 500 `--text2` above, a note at the right in `--label`, 8 above the control.
- **Controls:** 32 tall, radius 6; chosen ones `--control-on` with the edge.
- **Hints:** 13/20 `--label`.
- **Fact row:**
  - key 128 wide, 13/20 500 `--text2`;
  - value 15/22 `--text`, or `--label` for a state;
  - a 16 chevron where it opens;
  - 12 above and below;
  - a 1px line above.
  - Where a value came from is a mark under it: 16 tall, 10px data face, `--label` edge.
- **Choice row:**
  - a 16 box;
  - the words 15/22;
  - the count in the data face 13 `--label`, right-aligned;
  - 8 above and below;
  - a 1px line above.
- **Result tag:** 20 tall, 12px data face in the accent, a 1px accent edge, radius 5.
- **Names row** (Hidden · n, More · n): the label 13/20 500 `--text2`, then names as text actions, 16 apart, wrapping.
- **Footer:**
  - 16 24 padding, `--window-foot`;
  - the status at 13 `--label` on the left;
  - one action at the right;
  - Apply is the primary button.
- **Card (Builds › Classification):**
  - 24 padding, radius 12, gaps between cards at least 24;
  - the eyebrow 13/20 `--label`;
  - the title 17/24 500;
  - label rows: label 104 wide, 13/20 500 `--text2`, the mark under it; value 15/22 with a 13/20 note.

## Register

`register/` is the merged list the series reads. CL-03 generates the app's module from it.

**`register.csv`** has 1,378 rows, one per value. Its columns:

| Column | Holds |
| --- | --- |
| `list` | the code's list key (`field`, `task`, `built`, `technique`, `method`, `autonomy`, `stack`), or a new list (`information`, `payment`, `sensitive-use`, `tool-role`, `based-on` and the rest) |
| `id` | the code's own id for every value that exists today; a readable slug for a new one (Decision 6) |
| `label` | the words on screen |
| `parent` | the parent's id |
| `search_terms` | the specialist term, the other audit's wording, the old label |
| `change` | kept 376, renamed 107, regrouped 139 (a tool under a new heading, same id), moved 5, split 8, added 742, left out 1 |
| `old_ids` | for a split: the old id it came from |
| `shown` | `first` 288 (the six filter groups and the top of each list), `more` 579, `specialist` 484 (the deep Field, techniques and ML lists), `detail` 23 (in the window only), `legacy` 3 (old builds only), `left out` 1 |
| `assigned` | `builder` (chosen by the builder, suggestions only) or `both` (worked out from steps, and correctable) |
| `rule` | the audit's rule for working it out, where it has one |
| `source` | `technical`, `general`, `both`, `code` or `registry` |
| `note` | why, where the merge changed something |

**`migration.csv`:** all 703 ids in the code today, and what each becomes:
- 622 keep their id and take the new label;
- the rest are splits, moves, legacy values or lists that are recomputed.

**`bridges.csv`:** 20 searches and how each resolves: exact terminology, related entry point, composite query, or disambiguation. Each has a warning that becomes its test.

**`rule-tests.csv`:** 74 cases. Each has a false positive, a miss, and the replacement rule. Every rule `derive.ts` has today is covered, plus the four gap questions.

**`facts.json`:** the audit's list of facts for models, compute, training, evaluation, projects and Based on. CL-10 keeps some and leaves out users, revenue, result status and scores.

**`merge.py.txt`:** how the register was made from the two audits and the code's own lists, with the seven decisions in its header. It reads the code's lists from a JSON export: run a one-off test that writes `JSON.stringify(TAXONOMY)` and `JSON.stringify(TOOLS)`.

## Research

`research/` holds the two Perplexity audits of 16 December 2026, as received:
- **The general audit:** `general-report.md`, `general-companion.md`, `general-values.csv` (875 rows) and `general-migration.csv` (698 rows). One expired signed download link was removed from its source list.
- **The technical audit:** `technical-report.md`, `technical-companion.md` and `technical-vocabulary.csv` (1,040 rows).

Neither audit saw the code. Both worked from the lists as written in a brief, so their ids are not the site's. The register binds every row to the code's ids.

## Source

- **`source/cl.js.txt`:** the overlay that renames words on the kit pages (cards and table).
- **`source/wd.js.txt`:** the overlay that draws the windows and cards in the step windows' recipe.
- **`source/frames.spec.ts.txt`:** the walk that takes every picture. CL-00 copies it to `e2e/classification/frames.spec.ts`. `CL_OVERLAY=0` takes the real screens without the overlays.
