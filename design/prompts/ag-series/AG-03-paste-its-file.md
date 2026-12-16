# AG-03: paste its file

Branch `ag-03-agent-files`. Pull request title: **AG-03 read agent files, answer what's left**.

Match `02-proposed-pasted-file.jpg`. Follow the series README's "Read, never run" rule.

## Part 0

Plan file. Record how SW-09's Describe it puts found answers into the controls, and reuse that path.

## Part 1: the readers

One reader per format, in `src/lib/agents/agentFiles.ts`. Each returns the answers it found, each marked "From the file":

| File | Reads |
| --- | --- |
| Claude Code `.claude/agents/*.md` | YAML frontmatter (`name`, `description`, `model`, `tools`, `skills`, `hooks`, `mcpServers` and the others its docs list) and the body as instructions |
| Codex `.codex/agents/*.toml` | name, instructions, model, effort and tools |
| Cursor `.cursor/agents/*.md` | frontmatter and body |
| GitHub Copilot custom agent profiles (`*.agent.md`) | name, description, model, tools, target |
| Devin `agents/<name>.md` or `agents/<name>/AGENT.md` | frontmatter and body |

- The harness is set from the format.
- Model aliases (`haiku`, `sonnet`) map through the model registry's aliases, marked "From the file".
- Tools named in the file are matched to RT's registry or kept as custom entries. A harness's own tools are marked "Built in" (AG-06's list).
- Skills, hooks and MCP servers named in the file are listed as names only.
- Anything the reader doesn't know is kept as text in the record's source, never dropped silently.
- An `AGENTS.md` or `CLAUDE.md` is not an agent file. Say so, and offer to attach it as a file instead.

## Part 2: the screen

- "Paste its file" shows:
  - a text area;
  - a file drop;
  - "Read from the file" rows (Name, Model with its mark, Tools with "built in", Instructions as a word count);
  - then "n left to answer" with the questions the path still needs.
- Next goes to the first unanswered question.
- The redaction runs on the pasted text before anything is stored or shown.

## Part 3: kept with the agent

- Store the pasted file's text on the agent's setup as its source, with the format.
- It shows in the panel's Setup section as "Source: <path or format>". The full text sits under More detail.
- Copy instructions and Copy setup copy from it.

## Checks

- **Unit tests:** one trimmed fixture per format, each with a frontmatter field the reader doesn't know, a model alias, a hook and an MCP server. None of them run.
- A test that a hook command, a `!` shell substitution in a skill reference, and an MCP `command` are never executed or fetched: stub `fetch` and `child_process` and assert they are untouched.
- **Playwright:** take `02` beside the reference.
