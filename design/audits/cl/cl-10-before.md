# CL-10: before

## What is there today

- **Model registry:** `src/lib/models/registry.ts`, `ModelVersion`: `id, name, lab, modality, status, isNew, aliases`, `openWeights?: true` (CA-05), and from RT `retired?`, `retiredOn?` (host and date), `redirectsTo?` (id, since, source). It has no size, precision, licence, context or endpoint.
- **Precision, where and format of a run:** not the registry's: `payload.modelRun` on a prompt, an agent or code (`src/lib/build/modelRun.ts`): `precision`, `where` (computer or server), `weights_format`, `parameters` (typed), `context_length` (as configured), `engine`, `host`.
- **The trained-model result:** `payload.kind = "trained-model"` (`TRAINED_MODEL` in `graph.ts`), `base_model`, `method` (one line); `trainedModelOf`, `trainedModelLine`.
- **How a step records its model:** `Step.model` and `Step.models` (`agentModelsOf`, RT-06), from `payload.settings.model`, `payload.model` or `payload.models`; `normaliseModel` gives the registry's version.
- **Checks:** `eval_run`: `tested`, `passing`, `reviewer` (AG-05), `scoring`, `test_set`, `metric`, `harness`. No benchmark, dataset revision or split.
- **`based_on`:** stored by CL-04 with `target` and `changed`; no reader draws it.
- **Imports:** ComfyUI, n8n and notebooks become a File with the file's text (credentials removed) in `payload.text`; `requirements.txt` and `package.json` are read by `parse-repo` for a repository.

## Assumptions

- The facts are kept beside the entries, in `src/lib/models/facts.ts` by model id, as one record each with its `source` and `checked`: one page per model says all of its facts.
- A maker's own page or repository is its documentation. A figure is kept only where that page states it. huggingface.co and the other makers' sites can't be reached from here, so the models documented only there stay unknown.
- Imported files are read where they already sit: the File's own text, when the classification is worked out. No reader or edge function changes, so nothing has to be deployed.

## Differences from the prompt

- Facts are worked out with scope `made_with` only. Nothing on a step says a reader needs that exact model, so no `to_rebuild` copy is made.
- There is no field in the composer to type a `training`, `compute` or `benchmark` record: the prompt gives the shape and no picture. `setExtras` takes them.
- All of the `technique` rows waiting in `ruleTests.test.ts` go live here (the file said CL-11 for most of them).

## Plan

- Part 1: `models/facts.ts`, size bands, weights access and architecture worked out, the four architecture filters -> verified by: `facts.test.ts`, `deriveMl.test.ts`
- Part 2: `training` on a step and its techniques -> verified by: `mlRecords.test.ts`, `deriveMl.test.ts`
- Part 3: `compute` on a step, Where it ran -> verified by: the same
- Part 4: `benchmark` on a Check, Based on in the reader's window -> verified by: `deriveMl.test.ts`, `answers.test.ts`
- Part 5: reading a File's text -> verified by: `mlFiles.test.ts`, `deriveMl.test.ts`
- Rule rows -> verified by: `ruleTests.test.ts`
