# AG-03 before: how found answers reach the controls

Read on 22 December 2026, after AG-01 and AG-02 (`fcfcf03`).

## Describe it (SW-09), the path reused

- `ProgressionWindow` takes `describe={{ kind, text, onText, apply }}`. `apply(found)` puts each found value into the dialog's own controls (`applyFound` in `AddAgentDialog.tsx`) and returns the ids of the questions it answered.
- The window then shows what was found, and "Still to answer". Next puts the open questions in `queue` and walks only those, then the review. Nothing is stored until Save.
- Reused here: the file's answers go into the same controls, and the same `queue` walks what is left. A screen's own primary can now name the questions it leads to.
- `ProgressionScreen.back`, `primary` and `uncounted` (RT-03's pasted config) already make a screen opened from inside another.

## Assumptions

- **No YAML or TOML reader is installed,** and no dependency may be added. The readers parse the parts these files use: scalars, quoted and block text, lists, and the names inside maps and tables. A line they can't read is listed as kept, never dropped.
- **Formats, read at their source on 22 December 2026:** Claude Code (code.claude.com/docs/en/sub-agents), Codex (learn.chatgpt.com/docs/agent-configuration/subagents), GitHub Copilot (docs.github.com, custom agents configuration), Devin (docs.devin.ai/cli/subagents). **Cursor's page could not be read:** it now redirects to another vendor's host. Its keys (`readonly`, `is_background`) are from the audit and general knowledge.
- **The registry had no moving aliases** (`haiku`, `sonnet`). They go in the registry as a list of their own, read only here, so an old import that says "sonnet" is not relabelled.
- **A paste has no path.** Its format is worked out from its own fields. When they don't settle it, the screen asks. The source then says the format, never a guessed path. A dropped file gives its name.
- **"2 left to answer" in the picture is "What starts it?" and "What did it produce?".** Neither is asked by "An agent I made". No agent file can answer them, so a pasted file asks them after that path's own five. The count is worked out from that list.
- **An agent's tools become Tool tiles.** A harness's own tools must not, so they are stored apart, in `built_in_tools`.
- **AG-06's list of built-in tools does not exist yet.** The names these formats use are in `builtInTools.ts`, with their sources, for AG-06 to move to the registry.
- **A kept file is public with a posted build,** so the screen says readers can see it.

## Plan

- Part 1: `src/lib/agents/agentFiles.ts` and `agentFileRedact.ts` -> verified by: `agentFiles.test.ts`, one fixture per format, `fetch` and `child_process` stubbed.
- Part 2: the paste screen in `AddAgentDialog.tsx` -> verified by: `AddAgentPaste.test.tsx`.
- Part 3: `agent_file` and `built_in_tools` on the node, and the panel's Source -> verified by: `agentFileStore.test.ts`.
- Pictures: `e2e/agents/paste.spec.ts`, beside `02`.
