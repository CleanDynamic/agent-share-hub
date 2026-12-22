# RT-06 before

Read against RT-05 on the session branch `claude/adoring-gauss-001u64` (not `rt-06-models-and-subagents`: this session may push only there).

## Assumptions

- **How agents store models.** `payload.models: [{ model, role }]`, read by `agentModelsOf` (rows with no model skipped, a missing role read as `main`), checked by `setupPayload` (4 rows at most, the first is `main` and equals `payload.model`), and stored only when there is more than one. `Step.models` is set only then. Present, unchanged here.
- **How a nested node is placed and numbered.** A child row with `parent_id` and a `position`, made by `placeChildNode`. `readStep` numbers what a step holds from n.2 in position order, because n.1 is the step's own instruction. An agent node instead reads its instructions and prompts as `children`.
- **A prompt has two places for its own model:** `payload.settings.model`, else the older `payload.model`. Neither is set when the prompt reads its session's.
- **An agent node can be nested under a prompt today.** `nestRefusal` allows it, `isSentWithNode` includes it, and no new `node_types` row is needed.
- **What the imports read.** `readers/claude-code.ts` opens `subagents/agent-<id>.jsonl` and places that work in the step that started it. It records a model change as a `session_events` row, by turn. Kiro is not read. Nothing in the app calls these readers yet: only their tests do.

## Decision

**A: the agent node, nested, with `payload.subagent: true`.** No migration.

## Decisions taken without asking

- **A prompt's `models` holds its main model only when the prompt names its own.** A prompt that reads its session's model stores the other models alone, so the main one still follows the session. `modelsOnStep` puts the model the step ran on first.
- **A subagent's model is read into the step's list, not copied onto the step.** A copy would go stale when the subagent changes.
- **`subagent: true` means something only while the node is inside a step.** Taken out to the top level, or put in a team, it is an ordinary agent.
- **A subagent has no instruction row, so what it holds starts at n.1** (6.3.1).
- **A subagent need not name a model:** it then reads the model of the step that started it.
- **A teammate is not a subagent.** Nothing here writes one; AG-01's `teammate_session` has the name free.
- **The model switch has no control in this prompt**, because the prompt asks for none: it is stored, applied and shown.

## Plan

- Part 0: this file -> verified by: reading.
- Part 1: `stepModels.ts` (roles, labels, the stored shape and its cleaner); `Step.models` on prompts; the Models list in the prompt window -> verified by: `stepModels.test.ts`, `PromptModelsField.test.tsx`.
- Part 2: `addSubagent`, reading, numbering and nesting; the session's facts line; the menu row, the window's "Add a subagent" and its dialog -> verified by: `subagents.test.ts`, `AddSubagentDialog.test.tsx`.
- Part 3: `model_changes` on the session, applied by `effectiveSettings`, every model in the session's head -> verified by: `modelChanges.test.ts`.
- Part 4: the Claude Code reader proposes a subagent node per transcript -> verified by: `sessionReaders.test.ts`. Model switches by node id are left for RT-10.
