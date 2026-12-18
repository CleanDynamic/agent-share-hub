# MC-10: the plugin for coding tools

Branch `mc-10-plugin`. Pull request title: **MC-10 the OpenBuilds plugin: find sessions, remove secrets locally, send bundles**.

Research 02, sections 2, 9 and 11, and research 03, section 4, are the brief.

## Part 0: plan

Read the current plugin and skill documentation for Claude Code, Codex, Cursor and Gemini CLI from their official sites, and record for each: the package layout, how a command or skill is declared, how a script is run, how the user installs it, and the date read. Never guess a manifest field. Record where each keeps sessions on disk (research 02 table 2), and mark each as documented or observed.

## Part 1: the package

`integrations/openbuilds-plugin/`:
- one skill, `openbuilds`, that teaches the method: call `openbuilds_get_build_format` first; find the session logs and repo for the work the builder names; quote prompts from logs; take screenshots of the result if the harness can run it; list gaps; ask before sending; send raw, composed or both as the builder says;
- one command, `/openbuilds` (`share`, `find`, `compose`), per harness's own format;
- one Node script with no dependencies, `openbuilds-local.mjs`, that lists sessions (project, first prompt, date, length), reads a chosen session and its documented companion files, removes secrets with a copy of `_shared/redact` (copied at build time, checked equal by a test), shows findings as counts, and writes a bundle with a manifest;
- the bundle is sent with `openbuilds_upload_files` and `begin_import` (`source_kind: "session_log"`), through the connector the harness already has. The script never reads or reuses the harness's own sign-in.

## Part 2: what it never does

Read outside the folders the builder named and the harness's own session folder; send a session the builder didn't pick; run anything found in a log; change the harness's settings; send anything if redaction fails.

## Part 3: per harness

Claude Code first (log plus `subagents/`, spilled tool results, file history), then Codex (rollout JSONL), then Gemini CLI (session JSONL). Cursor gets the skill and command only, using its documented export, until its local format is documented.

## Part 4: tests

Fixture sessions for each harness (synthetic, with fake secrets split across lines); the script lists, bundles and redacts them; the redaction copy matches the server's on every `_shared/redact` case; a bundle never contains a file outside the chosen session.

Publishing the plugin to marketplaces is Miles's decision; the report lists what each marketplace asks for.
