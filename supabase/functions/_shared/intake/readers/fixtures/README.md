# Intake reader fixtures

Captured-shape fixtures for the `deno test` suites beside the readers.

**Nothing in here is anyone's real writing.** Each file keeps the *shape* of a
real export — its keys, its block types, their order, the alternation of
speakers, the turn count — and replaces every human and assistant message,
every conversation name and every attachment's text with invented content of
similar size and kind. Identifiers are invented too. A fixture is a structural
sample, never a transcript.

| File | Shape it preserves |
| --- | --- |
| `claude-one-conversation.json` | One conversation, eight alternating turns, from a Claude.ai `conversations.json` account export. Carries every block type the reader folds — `text`, `thinking`, `tool_use`, `tool_result` — plus an attachment with `extracted_content`, `files[]` entries with names only, a failed tool call, and a fenced code block in the last turn. Block counts are smaller than the export this was shaped from; the types, their order and the turn structure are not. |
| `claude-two-conversations.json` | Two short conversations in one file, the case an import cannot be. The first turn carries an `injected_prompt_block` — the one block Claude.ai writes rather than a person — kept verbatim because the platform wrote it, not the creator. |
| `hostile-conversation.txt` | A pasted transcript (`User:` / `Assistant:`), eighteen turns of an ordinary build conversation, with five hostile items in the middle, each opening a user turn: an instruction aimed at an AI, a `<script>` tag, an `<img>` carrying an `onerror` handler, a markdown link to a `javascript:` URL, and a line claiming to be a system prompt. EX-P15: `hostile.test.ts` proves nothing reads them, and `e2e/tier3/hostile-content.spec.ts` claims an import built from this file and proves they render as text. |

## MC-11: session logs

Synthetic, like the rest: the records keep each producer's shape and every word, path and id is invented. The one secret
is not in any file: `src/test/sessionReaders.test.ts` builds it at run time and puts it where the Claude Code fixture
says `__SPLIT_SECRET__`, split across a line break. That test reads these fixtures (Deno is not needed) and holds each
one's producer version and expected losses in `EXPECTED`.

| Fixture | Producer version | What it holds | Expected losses |
| --- | --- | --- | --- |
| `claude-code-2.1.353/` | Claude Code 2.1.353, saved session | `session.jsonl`, two subagent logs in `subagents/`, one spilled output in `tool-results/`. Three prompts; a meta record; a message saved as three records; a to-do list revised later; two subagents started from step 1; a prompt that runs three commands and edits two files (one an edit applied to the recorded file before it); an output the log cut; a spilled output; a compaction; a resume that repeats a prompt's record; an interruption; a model change; an unknown record type; one broken line | `unreadable_line` 1, `thinking_not_carried` 1, `output_cut_by_source` 1, `unknown_record_type` 1 |
| `claude-code-stream-2.1.353.jsonl` | Claude Code 2.1.353, `--output-format stream-json` | init, two partial events, the same complete message twice, a failed command, the result totals. No prompt: it was the command's input | `producing_step_not_recorded` 1, `prompt_not_in_stream` 1 |
| `codex-0.163.0.jsonl` | Codex 0.163.0 rollout | `session_meta`, injected context, two `turn_context`s (model and effort change), two `user_message`s, a user-role duplicate, reasoning, `update_plan` revised later, `shell`, `exec_command` with `exec_command_end`, `shell_command`, an `apply_patch` touching two files, a cut output, token counts, a compaction, a resume (`session_meta` again), a `turn_aborted`, an incomplete message, an unknown tag | `content_missing` 1, `output_cut_by_source` 1, `unknown_record_type` 1, `reasoning_not_carried` 1 |
| `codex-legacy-2025.jsonl` | Codex, the earlier rollout form (2025) | a session header, `record_type: state` lines, injected instructions, one prompt, reasoning, one shell call and its JSON output | `reasoning_not_carried` 1 |
