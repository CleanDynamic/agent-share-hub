# AG-05 before: how approvals are recorded

Read on 22 December 2026, after AG-04 (`4b87ccd9`). Work is on this session's branch, `claude/brave-volta-2q4z1g`: it may push nowhere else.

## Assumptions

- **`APPROVAL_MODES` and `APPROVALS_COPY`** are in `agentFields.ts`: full, risky, every, reviewer. An agent stores one as `payload.approval_mode`, a session as `sessions_meta[key].approval_mode`.
- **A harness's own name for a mode** comes from `HARNESS_MAP` (`harnessMap.ts`), through `approvalLabel`: "Asks before risky actions · acceptEdits". Its note comes from `approvalNotes`. Four harnesses have an entry: Claude Code, OpenClaw, Hermes Agent, Devin Desktop. `plan` and `dontAsk` have no place in it.
- **`facts.defaults.approval_mode`** in the tool registry is one of the same four, on three entries. It is a harness's default, not what an agent used. Not changed here.
- **`ApprovalForm` is not this question.** It is the window of an Approval step: a person (or a reviewer agent) approves something, and it is a Manual step. So "a person who approved is a Manual step" is already true. Not changed here.
- **Difference: the check has no reviewer model.** `CHECK_REVIEWERS` is Builder, User, Client, and `model_tested` is the model under test. Part 3 needs a fourth reviewer, A model, with `reviewer_model` beside it.
- **Difference: nothing records network access.** Part 4 wants a line from a stored answer. An agent's Sandbox field is where isolation is said, so network goes beside it, as `payload.network`.
- **Difference: nothing records how a limit was enforced.** The mode's source page says the harness applies it, so that one line says so. The others say nothing.
- **The panel shows no approvals today**, on an agent or a team.
- **Who else reads `approval_mode`:** classification (`autonomyFromApprovals`, `oversightFromApprovals`), the trust boundary, the setup prompt and folder, the architecture map, versions (`SETUP_KEYS`), Not shared (`STORED_UNDER`). They read the four.

## What is stored

`payload.own_mode: { harness, name }`, the mode as its harness names it. `approval_mode` is written beside it only where the mode's own docs plainly say one of the four, so the readers above keep working; a screen never shows that one when there is an `own_mode`. A payload with `approval_mode` alone is an old one: it keeps its label, "Recorded as: ...".

## The modes, read at their sources on 22 December 2026

| Harness | Source |
| --- | --- |
| Claude Code | code.claude.com/docs/en/permission-modes |
| Codex | developers.openai.com/codex/config-reference (`approval_policy`; `untrusted` is no longer supported) |
| Cursor | cursor.com/docs/agent/security/run-modes (the page now names the product Grok Build; the modes are the ones Cursor's settings show) |
| GitHub Copilot CLI | docs.github.com, CLI command reference (`/permissions`) |
| Devin Desktop, Devin Local | docs.devin.ai/desktop/devin-local/modes |
| Devin CLI | docs.devin.ai/cli/reference/permissions |
| Antigravity, Antigravity CLI | antigravity.google/docs/agent-settings |
| Gemini CLI | its configuration reference (`--approval-mode`) |

GitHub Copilot in an editor has no modes here: the page read is the CLI's.

## Plan

- Part 1: `src/lib/tools/modes.ts`, put on the registry's entries as `modes` -> verified by: `modes.test.ts`.
- Part 2: the approvals question in `AddAgentDialog.tsx`, `own_mode` through `agentFields.ts`, `tileEdits.ts`, `useComposePrompts.ts` and the pasted file -> verified by: `ownModes.ui.test.tsx`, `agentFiles.test.ts`.
- Part 3: a check's reviewer can be a model; the panel offers it for `reviewer` -> verified by: `ownModes.ui.test.tsx`.
- Part 4: `src/lib/build/accessLines.ts`, drawn by `AgentTeamDetails.tsx` -> verified by: `accessLines.test.ts`.
- Pictures: `e2e/agents/access.spec.ts`, beside `04`.
