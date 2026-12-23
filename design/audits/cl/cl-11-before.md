# CL-11: before

## Old words still in use

| Where | Old word | On screen |
| --- | --- | --- |
| `src/components/classify/ClassificationBits.tsx` (`PROVENANCE_WORDS`) | Not stated, Stated by you, Derived | no: nothing draws it |
| `src/dev/fixtures/vision/library.ts` | Field (a filter chip) | the sample Library page |
| `scripts/format-files.mjs`, and `guide.md` it writes | What was built, Build method, Autonomy, Tools and stack | the published build format guide |
| `src/pages/site/builds/BuildsTableView.tsx` | Autonomy, filtered | a comment |
| `src/lib/classify/taxonomy.ts` | the old list names | a comment |
| `e2e/tier1/builds-filters.spec.ts` | Field, Tools and stack | a test of the table's head, wrong since CL-09 |
| `src/dev/fixtures/vision/old-classifications.ts` | every old name | no: the old builds' stored labels, kept as test data |
| `src/lib/build/cost.ts`, `compare.ts` | Cost to use | yes: a build's own running figures, not the classification. Kept |

## Assumptions

- The facet key words in addresses and stored builds (`field:`, `built:`, `autonomy:`) are internal names.
- "Dead code you did not create" means anything unused before CL-01.

## Differences from the prompt

- `classificationLines`, `DISPUTABLE_FACETS`, the autonomy scale filter section and the five-synonym test had already gone (CL-04, CL-07, CL-08, CL-03). Only a comment was left.
- The text blocks left in `taxonomy.ts` (`setting`, `role`, `modality`, `data`, `oversight`, `age`, `skill`, `cost`) are not replaced: they label old builds, and the register holds no parents or search terms for them.
- `TASK_FROM_DERIVED` keeps its `built` and `technique` rows; the two `ai-function` rows go, as nothing works those out.

## Plan

- Part 1: the words above -> verified by: `buildFormat.test.ts`, `builds-filters.spec.ts`, a search for each old word
- Part 2: `CardPreview.tsx`, `ClassificationLines`, `ProvenanceDot`, `PROVENANCE_WORDS`, `SETTING_MAX`, the two rows -> verified by: tsc, `suggest.test.ts`, `lookRules.test.ts`
- Part 3: the walk -> verified by: `e2e/classification/frames.spec.ts` at 1440, 1180, 900 and 390
- Part 4: the 13 rule rows left -> verified by: `ruleTests.test.ts`, `frozenIds.test.ts`
