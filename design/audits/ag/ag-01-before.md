# AG-01 before: how an agent's setup and its uses are stored

Read on 22 December 2026, on the branch AG-00 left.

## How it is stored today

- **Setup.** One `agent_config` node. Instructions are `payload.system_prompt`; models `model`, `models`, `modelRun`, `model_routing`; tools `tools` (tool node ids) and `tool_permissions`; access `approval_mode`, `reviewer_model`, `sandbox`, `limits`; behaviour `starts`, `finishes`, `at_once` (and the older `runs`). Written by `setAgentSetup`, `setInstructions`, `setAgentNotes`, `setModelRun`, `setRuntimeFields` and `setExtras` (`src/lib/build/graph.ts`), each a separate write. Nothing keeps what was there before.
- **One Save.** The agent's window queues its writes (`WriteBuffer`) and Save runs them as one step of the history.
- **"Add as an agent"** makes the same node through `addAgent`, with the prompt's words as `system_prompt`.
- **How a step uses an agent.** Two ways: an input on the step (`payload.uses`, `{ kind: "output", node_id }`), or nesting (a prompt whose `parent_id` is the agent). A check names what it tested in `payload.tests`.
- **"Built in this session"** is worked out by `builtBySession` (`src/lib/build/placement.ts`) from `payload.made_by` on top-level agents, teams, retrievals and decisions. Nothing stores the list.
- **Subagent.** RT-06: a nested `agent_config` with `subagent: true`.

## Assumptions

- A version is made once per Save, after the save's own writes, by comparing the setup before with the setup after. A name, a colour or a cost makes none.
- "The step that changed it" is asked, never guessed: "Changed in", under More detail in the agent's window. Without an answer the version says "Step not recorded", and no session lists the change.
- With no `agent_version` stored a use reads as the current version (the prompt). So that a step does not silently move to v2, the save that raises the version writes the old number on every use that had none.
- A team has no versions: the prompt gives them to an agent's node. A subagent is one run, so it has none either.
- An old setup is part of a posted build's data. Keys and tokens are taken out of it as it is kept, and each kept version can be removed in the agent's window.
- A copy starts at v1: earlier versions are the original's history (`forkRules.ts`).
- "Built in Session 2" beside a piece's name becomes "Made in Session 2", so one screen does not use both words.

## Plan

1. `src/lib/build/agentVersions.ts` (pure), `keepAgentVersion` in `graph.ts`, called last by the agent window's Save.
2. `madeInSession` in `placement.ts` adds the changes to what `builtBySession` finds; `BuiltPieces.tsx` draws "name · v1, made in Step 2".
3. `sent`, `teammate_session` and `internals` on the subagent's node, in its fields, its tile and the teammate session's head.
4. The version in the tile's eyebrow (above one), in the panel's head line, and the earlier versions under "More detail".

## After review (22 December)

A kept setup is public with a posted build, and redaction only catches keys and tokens, so only versions that matter are kept.

- **Kept only if** a step used the version (an input that names the agent, a prompt inside it, a check of it) or the builder filled in "Changed in". Otherwise the save replaces the setup and the number stays.
- **On a posted build,** a save that keeps one says "Readers can still see v1", with Remove beside it.
- **A step that used an earlier version says so:** "v1", or "v1, not kept" once it was removed or fell past the ten.
