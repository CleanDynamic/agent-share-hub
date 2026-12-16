# CL-10: ML facts

Branch `cl-10-ml-facts`. Pull request title: **CL-10 models, training, compute and Based on**.

Decisions 1, 3 and 11. These facts serve people who train, adapt, evaluate or serve models. Everyone else never sees them unless a build answers them.

`register/facts.json` is the audit's list of facts. This prompt keeps the ones below and leaves out:
- users, revenue and launch date;
- reproduction result status;
- evaluation scores shown to readers.

## Part 0

Plan file. Record:
- the model registry (`src/lib/models/` or wherever RT left it): its fields for size, precision, licence, weights, endpoint;
- the trained-model result (`TRAINED_MODEL`, `base_model`, `method`);
- how a step records its model;
- any registry fields RT added for status and dates.

## Part 1: model facts from the registry

Add optional fields to model entries, each with `source` and `checked`:
- `total_parameters`, `active_parameters` (mixture of experts), `context_tokens`;
- `weights` (downloadable, hosted only);
- `licence` (an SPDX expression or the licence's name);
- `architecture` (backbone, generative process, sequence structure, parameter organisation; see the register's lists).

Fill them only from the model's own documentation, with the date. Unknown stays unknown, never "no".

These facts are worked out for a build from the models its steps used (scope `made_with`) or need (`to_rebuild`). They are never typed in again by the builder.

**Model size bands** are display only, worked out from `total_parameters`: under 1B, 1B to 3B, 3B to 10B, 10B to 30B, 30B to 100B, over 100B. The register's `compute` and architecture lists are filters under More's "For ML builds".

## Part 2: training on a step

A step that trains or adapts a model can hold a `training` record. Each field is optional and holds a register value or the builder's words:

| Field | Holds |
| --- | --- |
| `lifecycle` | a lifecycle value |
| `objective` | supervised fine-tuning, preference optimisation, reward optimisation |
| `update` | full parameters, parameter-efficient |
| `adapter` | LoRA or another |
| `base_precision` | full, 8-bit, 4-bit |
| `algorithm` | DPO, PPO, GRPO or another |
| `teacher` | for distillation |
| `distributed` | the strategy |

- **Techniques are worked out from the record:** LoRA training, QLoRA training (LoRA with a 4-bit base), Direct preference optimisation, and so on.
- **Loading an adapter is never training one.** A ComfyUI workflow that loads a LoRA gives LoRA application.

## Part 3: compute

A step or the route a reader takes can hold a `compute` record:
- stage (training, evaluation, inference);
- device family and model;
- count;
- memory per device;
- where it ran;
- provider;
- whether it is what was used or the minimum needed.

The compute filter reads device family:
- Apple silicon is not proof the GPU was used;
- a local app calling a hosted model is hosted.

## Part 4: evaluation and Based on

- **An evaluation step can name:** the benchmark and its version, the dataset revision and split, the metric, and who judged (a person or a model, from AG's Check). Its numbers stay in the step's own output, in the builder's words. No score is lifted into a label, a filter or a card.
- **`based_on`** (CL-04) names the target (a paper, model card or benchmark, as a link) and what the builder changed. A reader sees "Based on: <target>" with the builder's line, never whether it matched.

## Part 5: imports

When an import carries a model config, a model card, a `requirements.txt`, a `package.json`, a notebook or a ComfyUI or n8n export, read only the facts above from it, as text:
- dependencies give tools with `relation: mentioned` until a step shows them used;
- a disabled node in a workflow is not used;
- a notebook's kernel is not proof it ran.

Never run, install or unpickle anything (House rules).

Turn on the remaining `technique` rows of `ruleTests.test.ts`.

## Checks

- **Unit tests:**
  - QLoRA needs a 4-bit base and LoRA training;
  - loading a LoRA gives LoRA application;
  - a quantised model file alone gives no Quantised inference without a step that used it;
  - a model with unknown size shows no band;
  - no score reaches `facets`.
- `npm test`, lint, typecheck.
