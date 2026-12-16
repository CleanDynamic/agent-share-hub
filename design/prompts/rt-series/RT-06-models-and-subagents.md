# RT-06: more than one model, subagents and model switches

Branch `rt-06-models-and-subagents`. Pull request title: **RT-06 model roles and subagents on steps**.

Decision 6. Match the subagent cards in `06-proposed-step.jpg` and `09-proposed-build-page.jpg`.

## Part 0

Plan file. Record:
- how agents store `models` with roles (`agentModelsOf`, `setupPayload`);
- how a nested node is placed under a prompt and numbered ("6.2");
- whether an agent node (`AGENT_TYPE`) can be nested under a prompt without a new `node_types` row.

Decide from what you find, and record which way you went:
- **A:** the agent node nested, with `subagent: true`;
- **B:** a new node type, with its migration written and not applied.

## Part 1: model roles on prompts

- A prompt can store `models: AgentModel[]` like an agent. The first is always `main`.
- Roles come from `DEFAULT_ROLES`, plus `subagent` and the workflow roles `generator`, `encoder`, `adapter` and `upscaler`. Add each with a label in one copy object.
- `model` stays and always equals the main model, so every reader of `model` keeps working.
- The edit window's Model row becomes a list when there is more than one: model, then role.

## Part 2: subagents

- A subagent is a node nested under the step, per Part 0's decision. It has:
  - its own model;
  - a title;
  - what it returned (a line);
  - the number of messages in its own conversation;
  - optionally its own route.
- It is numbered after the step's other nested parts (6.3, 6.4).
- On the step it is drawn as the existing nested card (RT-08 draws the words).
- The step's own models list includes each subagent's model with the role `subagent`, written once per model. The session line reads "Opus 5.5 (claude-opus-5-5) and Haiku 5.5 for 2 subagents".
- Add Subagent to the step's options menu and to the edit window ("Add a subagent").

## Part 2b: what a delegation can be

- A call to Claude Code's `Agent` tool (older name `Task`) can start one of three things, depending on the harness's settings:
  - a subagent;
  - a fork with the conversation so far;
  - an agent-teams teammate.
- Subagents and forks are nested steps here.
- A teammate is its own session. Leave room for AG-01's `teammate_session` link: never flatten a teammate's transcript into the step.
- Subagents can start subagents. Number them one level deeper (6.3.1) and set no fixed limit on depth.

## Part 3: model switches

- A session can record that its model changed from a step onwards: `model_changes: [{ from_node_id, model }]` on the session.
- Steps after the change read the new model unless they set their own.
- The session head shows each model used. This is the only event this prompt adds: see the series README's scope rule.

## Part 4: imports

- Where an import has subagent transcripts (Claude Code's `agent-<id>.jsonl`, Kiro's `sub-executions/`), each becomes a subagent node under the step that started it.
- Where an import records a model change, write it as a model switch.
- If the importer does not read these today, leave a note for RT-10 and do nothing more.

## Checks

- **Unit tests:**
  - a prompt with three models round-trips;
  - `model` equals main;
  - subagents number after nested parts;
  - a model switch applies to later steps only.
- No pictures until RT-08.
