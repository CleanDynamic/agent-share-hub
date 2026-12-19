# MC-10 before: the plugin for coding tools

Branch `claude/elegant-archimedes-ucpspm` (the session's branch stands in for `mc-10-plugin`). Written against main at `3fc4713` (MC-09 merged on top of the prompts' `0d1c38e1f`).

## Assumptions

| The prompt says | Found |
| --- | --- |
| The plugin goes in `integrations/openbuilds-plugin/` | No `integrations/` folder exists. New |
| A copy of `_shared/redact`, copied at build time, checked equal by a test | `_shared/redact/index.ts` imports `_shared/secrets/kinds.ts` (FX-03), so the copy is both files. Both are erasable TypeScript: Node 22's `stripTypeScriptTypes` (`node:module`) turns them into plain JavaScript with no dependency. `build.mjs` writes them, with the two constants the chunking needs (`CHUNK_SIZE_CHARS`, `MAX_TOTAL_CHARS` from `mcp/constants.ts`), between two marker lines inside `openbuilds-local.mjs`, so the plugin ships one script. A test regenerates the block and compares, and runs every case of `_shared/secrets/cases.ts` through the copy and the server's `redactSecrets` |
| Send with `openbuilds_upload_files` and `begin_import` (`source_kind: "session_log"`) | `begin_import` takes `source_kind` (`SOURCE_KINDS` in `mcp/provenance.ts`), `fingerprint` and `client` (`KNOWN_CLIENTS`: `claude`, `claude-code`, `chatgpt`, `cursor`, `web`, `unknown`; Codex and Gemini CLI are stored as `unknown` until MC-11). `upload_files` takes a `draft_id`: it attaches files to a composed draft (MC-06), not to an import. So a raw send carries the session log through `begin_import`, `append_chunk` and `finish_import`; companion files travel with `upload_files` only when a composed draft exists. MC-11's bundles carry them with a raw send |
| The server reads a bundle | Not until MC-11. Today `finish_import` reads one string, so the main log is what a raw send carries, pre-chunked by the script at line boundaries under `CHUNK_SIZE_CHARS`, in parts under `MAX_TOTAL_CHARS`. No reader recognises a Claude Code, Codex or Gemini CLI log yet; the import lands as a transcript until MC-11 and MC-12 |
| Secrets removed "on decoded values, never by regex over serialized JSON" (research 02, 12.2) | The script parses each JSONL line and each JSON file, redacts string values (each read with its key, so `"password": "…"` is caught), and re-serialises. Lines that do not parse are redacted as text. A last scan over every written entry stops the bundle if anything is still found |
| `/connect` shows the install command MC-10 confirms (`PLUGIN_INSTALL_COMMAND = "claude plugin install openbuilds"`) | Not confirmed. The documented form is `claude plugin install <plugin>@<marketplace>` after `claude plugin marketplace add <source>`, or `claude plugin install <plugin> --marketplace <source>`. Which marketplace the plugin is published in is Miles's decision; the line stays as it is and is a question below |

### The harnesses, read 19 December 2026

| | Claude Code | Codex | Gemini CLI | Cursor |
| --- | --- | --- | --- | --- |
| Pages | code.claude.com/docs/en/plugins, plugins-reference, plugin-marketplaces, skills, claude-directory, sessions | developers.openai.com/plugins/build/plugins, plugins/deploy/submission, plugins/build/skills; learn.chatgpt.com/docs/build-skills, custom-prompts, codex/config-file/environment-variables | geminicli.com/docs/extensions/, extensions/reference/, writing-extensions/, cli/custom-commands/, cli/skills/, cli/creating-skills/, cli/session-management/, cli/checkpointing/ | cursor.com/docs/plugins, agent/chat/commands, context/skills, context/rules: every one answered 308 to docs.grok.com. Not followed: not plainly Cursor's documentation. **Nothing read** |
| Package layout | `.claude-plugin/plugin.json`; `skills/<name>/SKILL.md`; `commands/*.md` at the root | `.codex-plugin/plugin.json` (the compatibility manifest) with `skills: "./skills/"`; `skills/<name>/SKILL.md`, `scripts/` beside it | `gemini-extension.json` at the root; `commands/*.toml`; `skills/<name>/SKILL.md` | Unverified |
| Manifest fields used | `name` (the only required), `version`, `description`, `author.name`, `homepage`, `license`, `keywords` | `name`, `version`, `description`, `author.name` (required for Codex), `skills`. `interface` is also required for Codex; its fields were read only as a summary, so it is left out and listed below | `name`, `version`, `description`, `contextFileName` not used | — |
| A command | `commands/openbuilds.md`, frontmatter `description`, `argument-hint`; `$ARGUMENTS`; runs as `/openbuilds` (a plugin skill runs as `/openbuilds:openbuilds`) | Custom prompts are deprecated; "use skills". The skill is the command | `commands/openbuilds.toml`, `description` and `prompt`, `{{args}}`; runs as `/openbuilds` | Unverified |
| A skill | `SKILL.md`, frontmatter `name`, `description` | `SKILL.md`, frontmatter `name`, `description` (required) | `SKILL.md`, frontmatter `name`, `description` | Unverified |
| Running the script | `${CLAUDE_PLUGIN_ROOT}` in command bodies; `${CLAUDE_SKILL_DIR}` in skill bodies | Not stated for skills ("reference supporting files from SKILL.md") | `${extensionPath}` is stated for the manifest and hooks only | — |
| Install | `claude plugin marketplace add <source>`, then `claude plugin install openbuilds@<marketplace>`; or `/plugin install …` in a session | `codex plugin marketplace add <owner/repo or path>`; installing is "use the ChatGPT desktop app"; no CLI install command stated | `gemini extensions install <GitHub URL or local path>` | — |
| Sessions on disk | `~/.claude/projects/<cwd, non-alphanumerics as ->/<session-id>.jsonl`; root moves with `CLAUDE_CONFIG_DIR`; companions `<session>/subagents/`, `<session>/tool-results/`, `~/.claude/file-history/<session>/`; kept `cleanupPeriodDays` (30). **Documented**, entry format "internal and may change"; record shape **observed** on this machine (Claude Code 2.1.353) | `CODEX_HOME` (default `~/.codex`) is documented as holding sessions; `sessions/YYYY/MM/DD/rollout-*.jsonl` is **observed** (research 02, Codex source), not on any page read | `~/.gemini/tmp/<project_hash>/chats/` **documented**; the file format (JSON, or JSONL with `$set`, `$patch`, `$rewindTo`) is **observed** (research 02, 9.4, Gemini CLI source v0.64.0). Every page carries "Gemini CLI was replaced by Antigravity CLI on June 18th, 2026" | Not documented. "Export chat" to Markdown is research 02's account (observed), not confirmed this time |

### Baseline

- vitest: 19 tests already fail on main (listed under Checks run). Deno is not installed in this container, so the Deno suites under `supabase/functions/` are not run here; nothing in them changes.

## Plan

- Part 1: the package: `integrations/openbuilds-plugin/` with the three manifests, the `openbuilds` skill, `/openbuilds` (`share`, `find`, `compose`) for Claude Code and Gemini CLI, `openbuilds-local.mjs` (`list`, `bundle`) and `build.mjs` that copies the scanner in -> verified by: `src/test/openbuildsPlugin.test.ts` (the copy is current; `claude plugin validate`, where installed).
- Part 2: what it never does: reads confined to the harness's session folder and folders the builder names; bundles only the picked session and its own companions; no subprocess, network or evaluation in the script; writes only to the bundle folder; nothing written when redaction fails -> verified by: the same test file.
- Part 3: per harness: Claude Code (log, `subagents/`, `tool-results/`, file history on request), Codex (rollout), Gemini CLI (JSON and JSONL sessions); Cursor gets the skill and command with its export, marked unverified -> verified by: fixture homes for the three readers.
- Part 4: tests: synthetic fixtures with fake secrets split across lines, built at run time; list, bundle, redact; the copy matches the server on every shared case; no bundle entry outside the chosen session -> verified by: vitest.

## After the work

### Done

- `integrations/openbuilds-plugin/`, one package for three harnesses: `.claude-plugin/plugin.json`, `.codex-plugin/plugin.json` and `gemini-extension.json`, all named `openbuilds` at 1.0.0. `claude plugin validate` passes.
- One skill, `skills/openbuilds/SKILL.md`: `openbuilds_whoami`, then `openbuilds_get_build_format` first; find the sessions for the work the builder names; let them pick; bundle; tell them the secrets removed as counts; ask; send raw, composed or both as they say; quote prompts from the logs, mark `rebuilt` ones, list gaps, screenshots where the harness can run the result. Its never list is Part 2's.
- `/openbuilds share | find | compose`: `commands/openbuilds.md` (Claude Code, `$ARGUMENTS`, `${CLAUDE_PLUGIN_ROOT}`), `commands/openbuilds.toml` (Gemini CLI, `{{args}}`), `cursor/openbuilds.md`. Codex has no commands (custom prompts are deprecated); the skill is its command.
- `openbuilds-local.mjs`, Node 18+, no dependencies: `list` (tool, project, first prompt with secrets removed, date, length; never content) and `bundle` (the named session, its own companions, secrets removed, a manifest with the `begin_import` values and each entry's size, media type and SHA-256, and the log cut into the connector's chunks and sends).
- `build.mjs` copies `_shared/secrets/kinds.ts`, `_shared/redact/index.ts` and three constants into the script, with Node's own type stripper. `--check` reports a stale copy.
- Redaction on decoded values: JSONL by line and JSON whole, each value read with its key, JSON inside a string (Codex's function-call arguments) decoded too and re-encoded only when something was removed. A last scan, decoded the same way and including keys, stops the bundle if anything is left. Binary files and files over 20 MiB are listed as left out.
- Confinement: reads only the harness's session folder (and Claude Code's `file-history/<session>/`, only with `--with-file-history`) and files named with `--include` inside folders named with `--repo`; links are resolved and refused when they lead out; a path written in a log is never followed. The bundle is written to a staging folder and moved into place; it may not land inside a harness's folder.
- Tested against this container's own Claude Code session (2.1.353): 16 files, the log and 15 subagent files, one database URL removed, six sends. Nothing sent.

### Differences from the prompt

- Branch `claude/elegant-archimedes-ucpspm`, not `mc-10-plugin`.
- "Sent with `upload_files` and `begin_import`": `upload_files` attaches files to a composed draft (it needs a `draft_id`), so the skill sends the session log raw through `begin_import`, `append_chunk` and `finish_import`, and the companions with `upload_files` only when it composes a draft. MC-11 lets a raw send carry the bundle.
- The script ships its scanner inside itself, between marker lines, rather than as a separate copied file, so the plugin is one script as the prompt says. The copy includes `_shared/secrets/kinds.ts`, which `_shared/redact` imports (FX-03).
- `client` is `unknown` for Codex and Gemini CLI: `KNOWN_CLIENTS` has neither. MC-11 can add them.
- File history is left out unless the builder asks (`--with-file-history`), because it holds whole files (research 03, section 4: ask separately before sending file contents).
- Cursor: its documentation could not be read (every page answered 308 to docs.grok.com, not followed). It gets the skill and the command as plain Markdown, marked unverified, and the script does not read its storage.
- The Codex manifest leaves out `interface`, which Codex requires for listing; its fields were read only as a summary. No licence is named in any manifest: that is the owner's choice.
- No walk frame: MC-10 changes no page.

### Questions

- **The install line on /connect.** `PLUGIN_INSTALL_COMMAND` is `claude plugin install openbuilds`. Claude Code's documented forms are `claude plugin install openbuilds@<marketplace>` after `claude plugin marketplace add <source>`, or `claude plugin install openbuilds --marketplace <source>`. Left unchanged until Miles chooses where the plugin is published; the line should then name that marketplace.
- **Where to publish, and what each asks for:**
  - Claude Code: a marketplace repository with `.claude-plugin/marketplace.json` (`name`, `owner.name`, `plugins[]` with `name` and `source`); a square PNG icon, 512 to 2048 px (the validator's one warning); listing in Anthropic's directory goes through its developer portal, which runs a safety scan and policy review.
  - Codex: a marketplace at `.agents/plugins/marketplace.json` (or `.claude-plugin/marketplace.json`), each entry with `policy.installation`, `policy.authentication` and `category`; for OpenAI's directory, the manifest's `interface` (display name, short and long description, developer name, category, capabilities, website, support, privacy and terms URLs, icon and logo). Plugins with hooks cannot be submitted; this one has none.
  - Gemini CLI: installable from the GitHub URL as it is. Its documentation says it was replaced by Antigravity CLI on 18 June 2026; whether to carry an Antigravity version is open.
  - Cursor: unknown until its documentation can be read.
- Gemini CLI expects an extension's name to match its folder; here the folder is `openbuilds-plugin` and the name `openbuilds`. An install copies it under its name; if Miles wants them equal in the repository, the folder can be renamed.

### Dead code seen

- None.

### Migrations written

- None.

### Checks run

- `src/test/openbuildsPlugin.test.ts`: 85 passed (the copy is current; constants equal; every shared case through the copy and the server, equal; list, filters and roots; bundles for each harness; confinement; redaction failure; the script's imports; the package).
- `node integrations/openbuilds-plugin/build.mjs --check`: current.
- `claude plugin validate ./integrations/openbuilds-plugin`: passed, one warning (no icon).
- `eslint` on the new files: clean. `tsc -p tsconfig.app.json --noEmit`: clean.
- Full vitest: 19 tests fail in 13 files (storage list, read RPCs, notification prefs, copy rules, type size, window shell, feed budgets, reader sessions, Sandbox Add, gallery, UX-10 migration, sitemap, words out). The same 19 fail on main at `3fc4713` when those files are run alone; none touches this work. In the full run five more timed out under load and passed alone.
- Deno is not installed here; no Deno file changed.

### Pictures

- None: MC-10 changes no page.
