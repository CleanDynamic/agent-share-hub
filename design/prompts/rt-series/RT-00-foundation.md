# RT-00: foundation

Branch `rt-00-foundation`. Pull request title: **RT-00 routes foundation**.

Nothing visible changes. This prompt checks every fact the series rests on, adds the words, writes the list of real cases the series must make possible, and sets up the walk.

## Part 0

Write the plan file. Under `Assumptions`, check and record each of these:

- **Tool registry, `src/lib/tools/registry.ts`:**
  - the fields `lists`, `steps`, `kind`, `models`, `roles`, `status`, `source`, `checked`, `client`, `deploys`;
  - `AI_TOOLS` and `APPS`;
  - `IN_BOTH` and `APP_ONLY`, or what decides list membership now.
- **The picker, `src/pages/site/compose/toolPickerModel.ts`:**
  - `toolsForStep`, `fits`, `OTHER_LIST_COPY`, `TYPED_TOOL_MAX`;
  - the `Use "{query}"` row.
- **Every picker call site and the step and list it passes:**
  - `SessionHead` and `SessionDialog` (session);
  - `BuildList` (prompt);
  - `AgentSetupFields` (agent; tools with `list="app"`);
  - `AddToolDialog` (tool, app);
  - `AddResultDialog` (tool, app);
  - `DecisionFields`.
- **The graph, `src/lib/build/graph.ts`:**
  - the prompt payload's `model`;
  - `AgentModel` and `agentModelsOf`;
  - `ToolConnection`, `runs_at`, and the integration payload (`service`, `connection`, `scopes`, `account`);
  - how a node is nested under a prompt (the "Part of Step n" card, `sent-with`);
  - `Use` and its kinds.
- **Model roles:** `DEFAULT_ROLES` in `src/lib/tools/modelRules.ts`.
- **The model registry, `src/lib/models/registry.ts`:** `ModelVersion` (`status`, `aliases`), and `ModelPicker` with `MODEL_TYPED_MAX`.
- **Where logos are drawn:**
  - `StepTile` and `tileRecipes`;
  - `SessionHead`;
  - `DetailsPanel` (its `model` section);
  - `needIcon.tsx` (a logo or the MCP mark, never both);
  - the build page (`BuildSteps`, `BuildView`, `PhoneBuild`);
  - "What you need".
- **The connector:** `KNOWN_CLIENTS` in `supabase/functions/mcp/index.ts`, and the `import_sessions` CHECK in `supabase/migrations/20260917120000_import_sessions.sql`.
- **Redaction:** what `supabase/functions/_shared/redact/` removes, and whether the client has a twin.

Under `Plan`, one line per part.

## Part 1: the words

Add the four rows from the series README's "Words this series adds" to the terms table in `design/prompts/cs-series/CONNECTIVITY.md`, under the step's terms. Change nothing else there.

## Part 2: the real cases

Write `src/lib/build/realCases.ts`. It exports `REAL_CASES`: one entry per setup the editor must be able to record. Each entry has:
- a short name;
- the products and models it uses;
- the jobs it uses;
- the source, from `design/reference/routes/research/combinations.csv` or the series README.

Include at least these:

1. Higgsfield over MCP (remote) in Claude Code, running Seedance 2.5.
2. Opus 5.5 planning in Claude Code with two Haiku 5.5 subagents.
3. A planner and an executor in one Antigravity conversation.
4. A model switch mid-thread in Amp.
5. Seedance reached through Krea; a model through fal from n8n.
6. The same Claude model served by Anthropic, Bedrock and Vertex through OpenRouter.
7. Codex using a local model in LM Studio or Ollama.
8. Copilot with your own key.
9. Claude Code calling Codex through OpenAI's Codex plugin.
10. Goose using Claude Code as its provider.
11. Conductor running Codex.
12. A Midjourney session; a Suno session; a ComfyUI workflow with a checkpoint, an encoder, a LoRA and an upscaler.
13. A media file through Midjourney, Kling and CapCut by hand.
14. A Lovable app hosted on Lovable; a Lovable app deployed to Netlify.
15. Supabase and Stripe wired into Bolt.
16. An MCP server the registry doesn't list (Blender MCP, local).
17. A LoRA built on FLUX.2 [klein] 9B, run in ComfyUI.
18. ChatGPT working in its cloud browser.
19. A retired model on an old build (Sora 2).
20. A requested model that ran as another (Gemini 4 Argon to Gemini 4 Carbon).

Add one test that every case has a source. RT-11 turns each case into a test that builds it in the editor.

## Part 3: the walk

- Copy `design/reference/routes/source/frames.spec.ts.txt` to `e2e/routes/frames.spec.ts`. Point its overlay and output paths at the reference folder.
- Mark it `test.skip` unless `RT_FRAMES=1`, so CI never runs it.
- Each later prompt adds a walk under `e2e/routes/` that takes its real pictures.

## Checks

- `npm test`, lint, typecheck.
- The plan file lists any assumption that was wrong. Later prompts read it.
