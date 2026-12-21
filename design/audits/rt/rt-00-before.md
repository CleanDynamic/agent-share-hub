# RT-00 before

Read against main at `315dd15` (21 December 2026). The series was written against `a296b728a` (16 December 2026). LG-04 has merged (`cb0c543`), so RT may run.

Work is on the session branch `claude/busy-cannon-2uikgc`, not `rt-00-foundation`: this session may push only there. RT-00 and RT-01 share it, one commit per part.

## Assumptions

### Tool registry, `src/lib/tools/registry.ts`

- `lists`, `steps`, `kind`, `models`, `roles`, `status`, `source`, `checked`, `client`, `deploys`: **all present on `Tool`**, as the prompt says. `models` is a union keyed by `mode` (`fixed`, `any`, `tiers`, `hidden`, `none`). `status` is `"current" | "retired"`, with no date.
- `AI_TOOLS` and `APPS`: **present**, both filters of `TOOLS` by `lists`. Also `WORKSPACE_AI_TOOLS` (AI tools less runtime) and `RUNTIME_TOOLS`.
- `IN_BOTH` and `APP_ONLY`: **present**, private `Set`s. `IN_BOTH` = n8n, zapier, make, elevenlabs, notion, figma (six, as the README says). `APP_ONLY` = vercel, gmail. A private `listsOf(id)` reads them for `ENTRIES`.
- **Difference:** list membership is decided by which array an entry sits in, not only by the two sets: `ENTRIES` go through `listsOf`; `APP_ENTRIES` are `["app"]`; `RUNTIME_ENTRIES` are `["ai"]`; `PROVIDER_ENTRIES` are `[]` (in no picker). `steps` is set by hand on `ENTRIES`, and by the `app()` and `runtime()` helpers elsewhere (`["tool","manual"]`; `["agent"]` for runtime frameworks, else `[]`).
- **Difference:** a private `listsOf` already exists. RT-01's exported `listsOf(tool)` replaces it.
- `deploys` is set on providers and merged into a few tools through `ALSO_DEPLOYS` (Ollama, LM Studio, ElevenLabs, Slack, Stripe, Lovable, Notion, LangSmith, Gmail).

### The picker, `src/pages/site/compose/toolPickerModel.ts`

- `toolsForStep(step, list, runtime)`: **present**. Reads `APPS` or `AI_TOOLS` (runtime excluded unless asked) and filters with `fits`.
- `fits(step, list)`: **present**, private. A pickable tool fits when the list is `app`, or it is runtime, or `fitsStep(tool.id, step)` (in `modelRules.ts`, which reads `tool.steps`).
- `OTHER_LIST_COPY`: **present**, `isAiTool` and `isApp`. `otherListNotes` adds at most two note rows.
- `TYPED_TOOL_MAX`: **present**, 40.
- `Use "{query}"` row: **present**, `{ kind: "use", name }`, added when the typed name is 40 or under and `toolFor` finds no tool. `ToolPicker.tsx` saves it trimmed to 40.

### Picker call sites (step, list)

| Call site | Step | List | Other |
| --- | --- | --- | --- |
| `SessionHead.tsx:291` | session | ai | |
| `SessionDialog.tsx:397`, `:412` | session | ai | |
| `BuildList.tsx:2816` | prompt | ai | allowNone |
| `AgentSetupFields.tsx:205`, `:228` (Runs in) | agent | ai | runtime, code row |
| `AgentSetupFields.tsx:281`, `:318` (Tools it can use) | tool | app | |
| `AddToolDialog.tsx:230` (tool) | tool | app | |
| `AddToolDialog.tsx:319` (alternatives) | tool | app | |
| `AddResultDialog.tsx:377` (application) | tool | app | |
| `DecisionFields.tsx:375` (provider) | agent | ai | runtime |
| **Not in the prompt:** `AddCodeDialog.tsx:296`, `AddRepoDialog.tsx:339`, `detailsOptional.tsx:142` | code | ai | |
| **Not in the prompt:** `AddManualStepDialog.tsx:263` | manual | app | |
| **Not in the prompt:** `KitPhoneSheets.tsx:106` (dev page) | session | ai | |

### The graph, `src/lib/build/graph.ts`

- Prompt payload's `model`: **a string**, read by `stringOf(payload.model)` into `Step.model: string | null`. One model per prompt, as the README says.
- `AgentModel` (`{ model, role }`) and `agentModelsOf(payload)`: **present**. Only an agent carries `models`; the first is "main".
- `ToolConnection`: **present**, nine values: app, mcp, code, extension, api_key, automation, plugin, cli, manual. `ToolRunsAt` = web or local; `runs_at` is kept only when the connection is `mcp` (`toolConnectionOf`, `setToolConnection`).
- Integration payload: `service` (required), `connection`, `runs_at`, `scopes`, `notes`, `account`, plus `permissions`, `plan`, `setup`, `alternatives` (CA-15) and `tools_used`. `TOOL_TYPE` is `"integration"`.
- Nesting under a prompt: a node whose `parent_id` is the prompt (not an agent or a team) is "sent with" it (`Step.sentWith`, `Step.inside`). Since SW-02 a step is a group (`stepGroups.ts`); a tile inside it is Step n.2 and reads "Part of Step n" (`windowPlace.ts`, `PartWindow.tsx`). There is no `sent-with` string id; it is the `sentWith` field.
- `Use` and its kinds: **present**, `UseKind = "output" | "file" | "tool"`.
- `AGENT_TYPE` = `"agent_config"`; an agent's children keep their own meaning (not sent-with), numbered "3.1".

### Model roles

- `DEFAULT_ROLES` in `src/lib/tools/modelRules.ts`: **present**, `["main", "plans", "acts", "reviews", "other"]`. `modelRoles(tool)` returns a tool's own `roles` (Claude Code: main, plans, acts; Hermes Agent: five) or these.

### The model registry, `src/lib/models/registry.ts`

- `ModelVersion`: **present**, with `status` (`current | preview | legacy | retired`) and `aliases`. No date on retired. Sora 2 is `retired`.
- `ModelPicker` with `MODEL_TYPED_MAX`: **present** in `src/pages/site/compose/ModelPicker.tsx`, 40.

### Where logos are drawn

- `StepTile.tsx`: draws no mark itself. `tileRecipes.tsx` does (`ModelMark`/`markFor`, three references).
- `SessionHead.tsx`: draws marks (three references).
- `DetailsPanel.tsx`: draws `ToolMark` (from `refinedPieces.tsx`) in the head (24) and list rows (20). Its Model is a field of kind `model` in `detailsOptional.tsx` (`FULL_PROMPT_COPY.model`), not a named `model` section in `DetailsPanel.tsx` itself.
- `needIcon.tsx`: **as stated**: `markFor` first, else the MCP mark when `row.mcp`, never both.
- Build page: `BuildSteps.tsx`, `BuildView.tsx` and `PhoneBuild.tsx` draw no mark directly. Marks on the build page come through `components/build/` (`PartWindow`, `tileBodies`, `RuntimeChips`, `ClassificationSection`) and `MomentMap.tsx`.
- "What you need": `readerSteps.ts` builds `NeedRow`s; `needIcon.tsx` draws them.

### The connector

- `KNOWN_CLIENTS` in `supabase/functions/mcp/index.ts:442`: **present**, claude, claude-code, chatgpt, cursor, web, unknown. Anything else is stored as `unknown`.
- `import_sessions` CHECK (`import_sessions_client_check`, `20260917120000_import_sessions.sql:109`): **the same six values**. No later migration changes it. So four real harnesses, as the README says.

### Redaction

- `supabase/functions/_shared/redact/index.ts`: `redactSecrets(text)` replaces every span `_shared/secrets/kinds.ts` finds with `[REDACTED:<kind>]`, and reports kinds and counts, never values.
- `structured.ts` (MC-11): decodes JSON and JSON Lines, redacts each string value with its key beside it (a value whose key names a secret is caught), and writes the shape back.
- **Client twin:** `src/lib/secrets/scan.ts` reads the same `kinds.ts` and reports kinds with a masked preview. It scans; it does not rewrite text.
- **Difference:** neither drops a value by its position (a header value, an `env` value) when the value matches no pattern. RT-03's pasted config must drop `env` and `headers` values itself, and name them, before using these.

## Plan

- Part 0: this file -> verified by: reading it against the code (above).
- Part 1: four rows in CONNECTIVITY.md's "What is inside a step" table -> verified by: `git diff` touches only those rows.
- Part 2: `src/lib/build/realCases.ts` with `REAL_CASES` (20 cases or more) -> verified by: `src/lib/build/realCases.test.ts` (every case has a source; every product and model id it names resolves or is marked as not yet in the registry).
- Part 3: `e2e/routes/frames.spec.ts` from the reference, skipped unless `RT_FRAMES=1` -> verified by: `npx playwright test e2e/routes --list` and the skip guard read by eye; `npm test`, lint, typecheck.
