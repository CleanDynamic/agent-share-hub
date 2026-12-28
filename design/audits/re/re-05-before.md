# RE-05 before: the plugin

Read on main at `1becaa3f`, 28 December 2026. RE-05, RE-06 and RE-07 are on one branch, the session's.

## Assumptions

| Assumed | Checked | Found |
| --- | --- | --- |
| The script has no subprocess, no network and reads only named folders | `openbuilds-local.mjs`, `src/test/openbuildsPlugin.test.ts` | Yes, and the test reads its source for each. `units` keeps to it |
| It writes only a bundle | the same | Yes, through a staging folder. `units` has to remember its last list to say what changed, so it writes one file beside the bundles, in the computer's temporary folder, the same way |
| A pass can be asked for by subject | `openbuilds_next_pass` | No. It hands out the next one, and never the same one twice |
| A unit takes a size | `RecordFindingsInput` | No. Key, area, kind, name, sha256, state, reason. A page printed for the tool holds only those |
| A folder can be listed by its `.gitignore` without git | | Yes, for the files the folder holds. A file that is ignored but was added to git anyway is left out, and the plugin's README says so |

## What each tool's documentation says about agents (read 28 December 2026)

| | Claude Code | Codex | Gemini CLI | Cursor |
| --- | --- | --- | --- | --- |
| Read from | `code.claude.com/docs/en/sub-agents`, `plugins-reference`, `permissions`, whole | `developers.openai.com` is blocked here. Search summaries of `/codex/subagents` and `/plugins/build`, and the help of `codex` 0.180.0 | `geminicli.com` is blocked here. The same documentation inside the npm package `@google/gemini-cli` 0.74.1 | `cursor.com` is blocked here. Search summaries only |
| A plugin ships agents | Yes. `agents/`, or the files named by the manifest's `agents`, which replaces the folder | No such part found | Yes. `agents/*.md` at the extension's root, "a preview feature" | A summary says yes. Page not read |
| Fields | `name`, `description` needed. `tools`, `disallowedTools`, `maxTurns`, `omitClaudeMd` and others. `hooks`, `mcpServers`, `permissionMode` are ignored in a plugin | The builder's own: `.codex/agents/*.toml` with `name`, `description`, `developer_instructions` | `name`, `description` needed. `tools` (a list), `max_turns` (30), `timeout_mins` (10) and others. **An unknown field is refused** (the package's own check) | Not relied on |
| Started | By Claude, by asking, or `@agent-openbuilds:<name>` | By asking for them | By the main agent, or `@<name>` | Not relied on |
| At once | 64, or 32 with 4 GB or less | A setting, `agents.max_concurrent_threads_per_session`. The default isn't given | Not stated | Not stated |
| Connector's tools | `mcp__<server>__<tool>` | The session's | `mcp_<server>_<tool>` | One forum post says a read-only agent has none |

So: one definition for Claude Code, one for Gemini CLI, none for Codex or Cursor. They can't share a folder: Gemini CLI reads `agents/` and refuses Claude Code's fields, so Claude Code's is in `claude-agents/`, named in its manifest.

**One definition, started several times, not nine.** A pass already says its subject, and `openbuilds_next_pass` gives each caller a different one. An agent for "How it looks" would be handed "Its data".

## Plan

- Part 1: `units` in the script -> verified by: `src/test/openbuildsUnits.test.ts`, on the three samples and a folder made for it
- Part 2: `claude-agents/openbuilds-reader.md`, `agents/openbuilds-reader.md` -> verified by: a test holding their fields to the table above; `claude plugin validate`
- Part 3 and 4: `SKILL.md`, the three commands, the plugin's README -> verified by: `openbuildsPlugin.test.ts`
- Part 5: with each part
