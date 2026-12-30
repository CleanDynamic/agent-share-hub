# The OpenBuilds plugin for coding tools (MC-10, RE-05)

Takes a finished project apart so a build can be written that makes it again: every file listed by a script, read by agents working side by side. Or finds a builder's past coding sessions on their computer, removes secrets there, and sends only the sessions they pick to OpenBuilds.ai through the OpenBuilds connector their tool already has. It never posts: the builder presses Post in their browser.

It is the second of the connector's two packages (`.claude/skills/buildgallery-extractor/SKILL.md`, decision 7). The listed connector never asks an AI to search its own chat history; reading local session logs is this plugin's job.

## What is in it

| Path | What it is | For |
| --- | --- | --- |
| `skills/openbuilds/SKILL.md` | What to do: make a build from something finished; make someone else's; or find the sessions, let the builder pick, bundle, ask, send raw, composed or both. How a project is read, and how a build is made, are on the server, `from-output.md` and `make-a-build.md` | Claude Code, Codex, Gemini CLI, Cursor |
| `skills/openbuilds/scripts/openbuilds-local.mjs` | `list`, `bundle` and `units`. Node 18 or later, no dependencies | All four |
| `claude-agents/openbuilds-reader.md` | The agent that reads, one pass at a time. Named in the manifest, because Gemini CLI reads `agents/` and refuses Claude Code's fields | Claude Code; Codex is given its text |
| `agents/openbuilds-reader.md` | The same agent | Gemini CLI |
| `claude-agents/openbuilds-newcomer.md`, `agents/openbuilds-newcomer.md` | The agent that reads a finished build without having seen the project, and says where it would have to guess. It can read a file and nothing else | Claude Code; Gemini CLI. Codex and Cursor are given its text in a new session |
| `commands/openbuilds.md` | `/openbuilds make`, `use`, `share`, `find`, `compose` | Claude Code |
| `commands/openbuilds.toml` | The same command | Gemini CLI |
| `cursor/openbuilds.md` | The same command, as plain Markdown | Cursor (unverified, below) |
| `.claude-plugin/plugin.json` | The manifest | Claude Code |
| `.codex-plugin/plugin.json` | The manifest; Codex has no commands any more (custom prompts are deprecated), so the skill is the command | Codex |
| `gemini-extension.json` | The manifest | Gemini CLI |
| `build.mjs` | Copies the server's secret scanner into the script | Building |

## Installing

The repository is its own marketplace (RE-10): `.claude-plugin/marketplace.json` for Claude Code and `.agents/plugins/marketplace.json` for Codex, both named `openbuilds`. `--sparse` fetches only the marketplace and this folder: 4 MB for Claude Code and 12 MB for Codex, where the whole repository is about 1 GB.

- **Claude Code** (installed with 2.1.358, 29 December 2026):

  ```
  claude plugin marketplace add CleanDynamic/agent-share-hub --sparse .claude-plugin integrations/openbuilds-plugin
  claude plugin install openbuilds@openbuilds
  ```

  `/plugin install openbuilds --marketplace CleanDynamic/agent-share-hub` does it in one step, and fetches the whole repository. From a checkout: `claude --plugin-dir ./integrations/openbuilds-plugin` for one session.
- **Codex** (installed with codex-cli 0.180.0, 29 December 2026):

  ```
  codex plugin marketplace add CleanDynamic/agent-share-hub --sparse .agents/plugins --sparse integrations/openbuilds-plugin
  codex plugin add openbuilds@openbuilds
  ```

- **Gemini CLI**: an extension's manifest has to be at the root of what is installed, so this repository's address doesn't work. From a checkout: `gemini extensions install ./integrations/openbuilds-plugin`. Its documentation carries "Gemini CLI was replaced by Antigravity CLI on June 18th, 2026".
- **Cursor**: its own pages still can't be read from here, and are now under the name Grok Build. Nothing about installing there is confirmed. Copy `skills/openbuilds/` and `cursor/openbuilds.md` where your version keeps skills and commands. The script does not read Cursor's own storage: use its export of a chat and send it raw.

The plugin needs the OpenBuilds connector added to the same tool (openbuilds.ai/connect), under the name `openbuilds`, as Connect's own command adds it: the reading agents are allowed three of its tools by name. Claude Code's agent also knows it as `claude_ai_OpenBuilds`, a connector added on claude.ai. Under another name the agents can't reach it, and the passes are done one after another. The script never reads or reuses the tool's own sign-in.

## Where each tool keeps sessions

| Tool | Folder | Status |
| --- | --- | --- |
| Claude Code | `~/.claude/projects/<project>/<session>.jsonl`, with `<session>/subagents/`, `<session>/tool-results/` and `~/.claude/file-history/<session>/`; the root moves with `CLAUDE_CONFIG_DIR` | Documented; the record shape is observed and "may change between versions" |
| Codex | `$CODEX_HOME/sessions/YYYY/MM/DD/rollout-*.jsonl` (`CODEX_HOME` defaults to `~/.codex`) | `CODEX_HOME` holding sessions is documented; the `sessions/` layout is observed |
| Gemini CLI | `~/.gemini/tmp/<project_hash>/chats/`, JSON or JSONL | The folder is documented; the format is observed |
| Cursor | Not read | Not documented |

## The script

```
node openbuilds-local.mjs list   [--harness claude-code|codex|gemini-cli|all] [--project <text>] [--limit <n>] [--json]
node openbuilds-local.mjs bundle <harness> <session-id> [--out <folder>] [--with-file-history] [--repo <folder> --include <file>...] [--json]
node openbuilds-local.mjs units  --repo <folder> [--page <n>] [--changed] [--json]
```

`list` shows each session's tool, project, date, length and first prompt (secrets removed, cut to 80 characters). It never shows a session's content.

`bundle` reads the one session named and its own companion files, removes secrets from each, and writes, by default to `<temp>/openbuilds/<harness>-<session-id>/`:

- `manifest.json`: `format: "openbuilds-bundle"`, `version: 1`, the session's id, project and dates, the values for `openbuilds_begin_import` (`client`, `source_kind: "session_log"`, `fingerprint`, `declared_coverage`), the secrets removed as counts by kind, every entry with its role, size, media type and SHA-256, anything left out and why, and the sends;
- `entries/`: the session log and its companions, secrets removed;
- `sends/<n>/<nnnn>.txt`: what a raw send carries, cut into chunks of at most `CHUNK_SIZE_CHARS`, in sends of at most `MAX_TOTAL_CHARS` (`supabase/functions/mcp/constants.ts`), each send one import. `carries` says which: `bundle` (MC-11), one `openbuilds-bundle` document holding the log and its companions, when they fit one import and number at most `MAX_BUNDLE_ENTRIES`; else `session_log`, the log alone, cut at line ends.

Since MC-11 the server unpacks a bundle document (`supabase/functions/_shared/intake/bundle.ts`), bounded, and its Claude Code and Codex readers read the log with its companions. When the bundle is too big for one import, the log goes alone and the companions go with a composed draft through `openbuilds_upload_files`.

`units` lists everything there is to read in one folder, for a breakdown:

- every file, less what its `.gitignore` files name, dependencies, what a build made, and version history; each with a key made from its path, a suggested area, its size and its SHA-256;
- the parts of a file that are read on their own, without running anything: n8n and ComfyUI nodes, notebook cells, MCP servers and hooks by name. An agent, skill, command, instruction or prompt file is marked as one;
- what was left out, counted by why and named, so nothing is skipped in silence. Files that hold keys (`.env` and the like) are counted and never opened. An example of one (`.env.example`) is read;
- keys written in the other files, by kind and count;
- past sessions that ran in the folder, for the builder to pick from.

`--page <n>` prints what `openbuilds_record_findings` takes, up to 100 units at a time. Run again, it says what is new, changed and gone since the last list, which it remembers as names and hashes in `<temp>/openbuilds/`, readable by this person alone.

It stops at 5,000 units (what a breakdown holds), 50,000 files and 24 folders deep, and says so. A file over 20 MiB is listed and not opened. Only `.gitignore` files inside the folder are read, so one above it, or a file added to git in spite of being ignored, isn't known about.

### Removing secrets

The scanner is the server's own (`supabase/functions/_shared/secrets/kinds.ts` and `_shared/redact/index.ts`), copied into the script by `build.mjs` between two marker lines. After changing either file, run:

```
node integrations/openbuilds-plugin/build.mjs
```

`src/test/openbuildsPlugin.test.ts` fails when the copy is out of date, and runs every shared case through both.

JSONL lines and JSON files are decoded first and redacted value by value, each value read with its key, so structure and ids survive (research 02, 12.2). Anything else is redacted as text. A last scan over everything about to be written stops the bundle if a secret is still found. Binary files and files over 20 MiB are listed as left out, never bundled unchecked.

### What it never does

- Reads outside the tool's session folder and folders named with `--repo`, or follows a path written in a log. Links are resolved and refused when they lead out.
- Bundles a session that was not named, or another session's files.
- Runs anything: no subprocess, no network, no evaluation. It sends nothing.
- Writes anywhere but the bundle folder and the remembered list beside it, or inside a tool's session folder.
- Opens a file that holds keys, or lists a folder that holds the builder's whole home.
- Writes a bundle when redaction fails. The bundle is written beside its folder and moved into place, so a failure leaves nothing.
