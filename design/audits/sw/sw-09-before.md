# SW-09 before: Describe it

Branch: `claude/dreamy-curie-vnl6xs` (the branch this environment requires, not `sw-09-describe-it`). SW-08 (#585) has merged
into main (`9b903ad`).

## Assumptions (checked at `9b903ad`)

- **Flag.** The site has no flag mechanism: the only `VITE_` reads are the Supabase address and key, Turnstile and Sentry. So
  `VITE_DESCRIBE_IT`, off unless it is exactly `on`, read in one function (`describeItOn` in `src/lib/build/describeIt.ts`).
- **`resolveModel`, `missingKeyMessage`** (`supabase/functions/generate-build-layers/model.ts`): the first of `LOVABLE_API_KEY`,
  `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` that is set, unless `BUILD_LAYERS_PROVIDER` names one; `BUILD_LAYERS_MODEL` overrides the
  model. Both read those two names directly. They move to `supabase/functions/_shared/model/index.ts` with the provider and model
  names as a parameter (`{ provider, model }` env names, defaulting to the build layers' two), so `describe-step` reads
  `DESCRIBE_STEP_PROVIDER` and `DESCRIBE_STEP_MODEL` and `generate-build-layers` reads exactly what it read before. Its
  `missingKeyMessage` ends on a sentence about explanation layers: that sentence becomes a parameter too, unchanged for it.
  `extractJson` and `ModelError` move with them (describe-step needs both); `generate-build-layers/model.ts` re-exports them, so
  its callers and `src/test/layers.test.ts` read the same names. The provider calls (`postJson`, Anthropic, chat completions) move
  to the shared module as `callModel(resolved, system, user)`; build layers keep their own prompts and `normaliseSteps`.
- **`redactSecrets`** (`supabase/functions/_shared/redact/index.ts`): text in, `{ text, findings }` out, values replaced by a
  marker. Runs first in describe-step.
- **`removeKeys`** (`src/lib/build/decisionImport.ts`): the browser's key removal, with `KEY_REMOVED_LINE`. It removes
  `Authorization`, Bearer, `api_key=` and `sk-` style keys; it does not remove a GitHub token (`ghp_`), which is what the Post
  scan is for.
- **The step's note.** Every node has a `note` column (`build_nodes.note`), read by `NodeTree`, by the build page's copy text and
  by `scanTreeForSecrets` (`secretScan.ts`, field `note`). No progression writes it today; nothing in the composer edits it. A
  session is not a node and keeps no note anywhere. So: a step's description is written to its node's `note` after the add
  (`setNodeNote`, new, in `graph.ts`, through `writeStep` inside the add's one Undo). A session's goes to
  `sessions_meta[key].note` (a new optional key of `SessionExtras`, read by `extrasOf`, refused over its maximum by
  `extrasRefusal`); `scanBuildForSecrets` already reads all of `making`, so it is scanned. No migration.
- **Auth and limit.** Every signed-in function reads the caller from the verified token (`_shared/caller.ts`, `getCaller`) with
  `verify_jwt = true`. The only durable limit is per address (`limitByIp`, `edge_rate_limit_hit`). A per-builder limit uses the
  same store with the bucket made from the caller's id (`limitByKey`, new beside `limitByIp`), 20 an hour.
- **Option keys** live in client modules the function cannot import (Lovable bundles only the function's folder and `_shared/`;
  `edgeBundles.test.ts`). So `describe-step/keys.ts` holds the keys and option lists of each kind, and a client test proves each
  list equals the client's constant (`APPROVAL_MODES`, `TOOL_CONNECTIONS`, `ENVIRONMENTS`, `ISOLATIONS`, `SESSION_EFFORTS`,
  `TOOL_ACCESSES`, `TOOL_ACCOUNTS`, `AGENT_STARTS`, `AGENT_FINISHES`, `AGENT_PATTERNS`, `WORKSPACE_KINDS`, `ON_FINISHES`,
  `WHO_BY`, `OUTCOMES`, `CHECK_METHODS`, the manual step's places) and each maximum equals the field's own.
- **Model and harness.** Which models a harness offers is the client's registry (`modelRules.ts`, `pairCheck`), which the function
  cannot read. The function returns a named model as text; the client drops one its harness does not offer (`pairCheck`
  `not-offered`, `tool-runs-no-model`, `tool-hides-model`), so it is never shown.
- **Progressions.** `ProgressionWindow` (SW-06) draws every one; `PROGRESSION_COPY.fromDescription` ("From your description") is
  already there, unused. `held` is true on an edit (and for a session that holds answers or came from an import), so "added" is
  `!held`.

## The keys each kind is asked for

| Kind | Key (question) |
| --- | --- |
| session | `harness` (harness, required), `model`, `effort` (model), `environment`, `isolation` (where), `approval_mode` (approvals), `goal` (goal) |
| tool | `service` (app, required), `connection`, `runs_at` (connection), `scopes`, `permissions` (did), `account` (account), `plan` (needs) |
| agent | `name`, `purpose` (name, required when adding), `starts` (starts), `finishes` (finishes), `harness`, `model` (uses, required), `approval` (approvals), `output` (produced) |
| team | `name` (agents, required: two agents, never from a description), `pattern` (together), `workspace` (where), `starts`, `finishes` (when), `on_finish` (finish) |
| manual | `who`, `who_name` (who), `where`, `app`, `url` (where, required), `lines` (what, required), `outcome`, `outcome_detail` (came) |
| check | `tested`, `passing` (tests, required), `method` (how), `passed`, `total`, `on_fail` (happened, required), `model_tested` (model) |

## Plan

- Part 0: this file -> verified by: read against the code above.
- Part 1: `_shared/model/` (resolve, call, `extractJson`), `generate-build-layers` imports it; `describe-step/` (`index.ts`,
  `core.ts`, `keys.ts`, README), `limitByKey`, config entry -> verified by: `src/test/describeStep.test.ts` (fake model: full,
  partial, key in it, model the harness does not have, not JSON; limit; no key 503) and `src/test/layers.test.ts` unchanged,
  `edgeBundles.test.ts` scanning `describe-step/`.
- Part 2: `describeIt.ts` (flag, call, `removeKeys`, client check of found answers), `ProgressionWindow` Describe it and What
  was found screens, each progression's `describe` (apply found answers, note), the note written on add -> verified by:
  `describeIt.test.tsx`.
- Part 3: readers: nothing new on the build page; the note shows where a node's note shows -> verified by: a test that the
  reader window has no Describe it text.
- Part 4: phone at 390, both themes, keyboard open -> verified by: pictures.
- Part 5: dev page `?window=session&describe=fake`, pictures at 1440 and 390 in both themes in `design/audits/sw/sw-09/`;
  `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`.
