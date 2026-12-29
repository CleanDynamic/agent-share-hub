# RE-07 Part 0: before the read-through and the copy

28 December 2026. Instructions and passes only: no tool, no migration.

## A clean start, by harness

Read on 28 December 2026. Claude Code from its documentation. Codex, Gemini CLI and Cursor: their documentation sites are blocked from this session, so from the packages npm publishes and their own `--help`, and from search summaries where it says so.

| | Claude Code | Codex | Gemini CLI | Cursor |
| --- | --- | --- | --- | --- |
| **An agent with a clean context** | A subagent that isn't a fork starts without the conversation. A fork has all of it, and Claude can start one by itself, so it is ruled out by name | Subagents exist. Whether one starts clean was not found | A subagent has its own history (package's own documents) | Subagents exist (search summary). What they see was not found |
| **What it can still see** | `CLAUDE.md`, unless `omitClaudeMd: true`, and a snapshot of git's status | Not found | What its `tools` reach | Not found |
| **Its folder** | The conversation's own. It can't be given another: `isolation: worktree` is a copy of the same repository | Its parent's | Its parent's | Not found |
| **Its permissions** | Its prompts appear in the main session. `permissionMode` is ignored in a plugin's agent | Its parent's sandbox and approvals (search summary) | Its `tools` | Not found |
| **A new session in a folder** | `claude`, started in it | `codex -C <folder>` | `gemini`, started in it | Open the folder in a new window |
| **What holds it to the folder** | The file tools ask before they read or write outside it. A shell command it is allowed to run can read elsewhere | Its default sandbox stops writing elsewhere, not reading | The file tools work only inside it. A shell command can read elsewhere | Not found |

So:

- **The read-through** needs an agent that sees the build and nothing else. Claude Code and Gemini CLI can start one: the plugin gives each `openbuilds-newcomer`, which has one tool, reading a file. Anywhere else, a new session or chat the builder opens.
- **The copy** needs an empty folder of its own, which none of them can give a subagent. A new session the builder opens in that folder does it, in every harness. None of the four stops it reading elsewhere, so the builder is always told.

Commands the skill may name: `claude`, `codex -C <folder>`, `gemini`. No flag that skips a prompt (`--dangerously-skip-permissions`, `--yolo`, `danger-full-access`) and no `codex exec`, which has nobody to ask.

## Assumptions

- `breakdown_passes.stage` takes only the names RE-02 gave it, and this prompt has no migration. So passes 8 and 9 are in `passes.json` and in the method, and `openbuilds_next_pass` names them once nothing is open; they are not lent, and nothing about them is stored. That is also what Part 4 asks for.
- The read-through runs on the stored draft or the finished document, after the writing. What it finds is recorded as details. A new detail has no place, so it is open, and `openbuilds_next_pass` hands out the plan and the writing again: the loop is the one that is there.
- "Done by default" is by the instructions: the server can't see whether an agent was started.
- A reader sees no details, sources, gaps or units, so neither does the newcomer. The writing AI writes the steps and pieces to a file without them.
- `from-output.md` is held to 24,000 characters, what a chat app takes in one piece, and RE-06 had taken it 496 over. So passes 8 and 9 and the last look are a file of their own, `after-writing.md`, asked for as part `after` of `openbuilds_get_build_format`: a part, not a tool.
- The trial's build is the format's example, `examples/from-output.json`, which is the `invoice-tool` build.

## Plan

- Part 1: `after-writing.md` "The read-through", `passes.json` `read_through`, the two `openbuilds-newcomer` agents, the skill -> verified by: the plugin's tests, `passes.test.ts`, `index.test.ts`
- Part 2: "The copy", `passes.json` `copy`, the skill with one line for each harness -> verified by: a test that the skill names only commands listed above, and no flag that skips a prompt
- Part 3: "Comparing the two" -> verified by: `buildFormat.test.ts`, and the trial follows it
- Part 4: "The last look" says what is told and what isn't written -> verified by: a test that the schema has no field for a copy, and that the method says so
- Part 5: ten planted details taken out of the build, read by a newcomer and made by a fresh agent -> verified by: `design/audits/re/tries/2026-12-28-invoice-tool-read-through-and-copy.md`
