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

## MC-12: more readers

Synthetic, like the rest. The n8n fixture's two keys are not in the file: `src/test/moreReaders.test.ts` builds a
Slack token and a bearer value at run time and puts them where it says `__INLINE_TOKEN__` and `__AUTH_HEADER__`.
That test reads these fixtures (Deno is not needed).

| Fixture | Producer version | What it holds | Expected losses |
| --- | --- | --- | --- |
| `chatgpt-export-2026/` | ChatGPT account export, conversations split across numbered files (2026) | `conversations-000.json`: one conversation with a hidden system message, an attachment whose bytes are in the folder (`file-Att1-notes.md`) and one whose bytes are not, a code-interpreter call and its output, an edited prompt (the earlier wording is a branch) and a regenerated answer, an image part. `conversations-001.json`: a conversation with no `current_node` and no `children` arrays, two answers to one prompt | `attachment_bytes_not_supplied` 1, `tool_activity_not_carried` 2, `image_reference_only` 1 |
| `gemini-cli-0.64.0.jsonl` | Gemini CLI 0.64.0 session JSON Lines | the metadata line, a prompt with `displayContent`, a reply with `write_todos` and `run_shell_command` whose result arrives later by `$patch`, a reply writing one file and replacing text in another, a prompt and reply removed by `$rewindTo`, a model change, an info notice removed by `$patch.removeIds`, an `updates` patch and an `orderIds` patch, a `$set` with `summary` and `memoryScratchpad`, an unknown operation, one broken line | `unreadable_line` 1, `unknown_record_type` 1, `thinking_not_carried` 1, `derived_text_not_carried` 2 |
| `notebook-colab-error.ipynb` | Colab download, nbformat 4.0 | a markdown cell, a cell with a stream output, a cell with a result and an image output, a cell that ran out of order with a `NameError` and an ANSI-coloured traceback, an empty cell | `image_output_not_carried` 1, `note_cell_not_carried` 1 |
| `n8n-1.x-send-issue.json` | n8n 1.x workflow export (the file records no n8n version) | the newsletter's five-node Send workflow: two credentials by name and id, an If node with an empty false branch, an HTTP node with an Authorization header and a token inside its JSON body, pinned data | `pinned_data_not_carried` 1, `secrets_removed` 2, `producing_step_not_recorded` 1 |
| `n8n-1.x-branching.json` | n8n 1.x workflow export | a Switch with three outputs, an If with both, an AI model connected by `ai_languageModel`, nodes listed in an order that is not the graph's | `producing_step_not_recorded` 1 |
| `comfyui-0.3.40-basket.png` | ComfyUI 0.3.40 output PNG | a 1×1 image with `prompt` (API form) and `workflow` (UI form) `tEXt` chunks: a checkpoint loader naming a model file, two text-encode prompts, a sampler, a decoder, a node from a package that is not ComfyUI's own, and a save node | `producing_step_not_recorded` 1 |

## RT-10: what each harness exports

In `rt-10/`. Synthetic, like the rest, and all the same small job (a stock list page for a bakery, then an issue on
GitHub), so the readers can be compared. `src/test/exportReaders.test.ts` reads them and holds each one's expected steps,
tools, models, subagents and losses. Where each shape was read from is in the reader's own `provenance`.

| Fixture | What it is |
| --- | --- |
| `gemini-cli-share-0.74.1.json`, `.md` | Gemini CLI's `/chat share`, in both forms |
| `opencode-1.19.6.json` | OpenCode 1.x's session export, with a subagent and a change of model |
| `opencode-2.6.7.json` | OpenCode 2's export, with flat messages, a subagent whose result comes back later and a tool called from `execute`; it decodes with `SessionTransfer.Data` in `@opencode/schema` 2.6.7 |
| `amp-thread.json`, `.md` | An Amp thread; the shape is not published |
| `goose-session.json` | Goose's session export |
| `goose-session-inference.json` | The same, where messages say which model was asked for and which answered, with a turn context and a compaction summary |
| `kiro-1.0/` | The files of Kiro IDE's ZIP; the names are documented and the keys are not |
| `devin-cli-atif-1.8.json` | Devin CLI's `--export`, in the ATIF format, with an embedded subagent |
| `copilot-cli-1.0.34.jsonl` | Copilot CLI's events, with a subagent, a change of model and a message autopilot sent itself |
| `aider-0.86.1.md` | Aider's chat history |
| `claude-code-export-2.1.txt` | Claude Code's `/export` text |
| `n8n-execution.json` | One n8n run with its data |

## LP-08: loops, subagents and worktrees

In `lp-08/`. Synthetic, like the rest: every word, path and id is invented. `src/test/loopReaders.test.ts` reads them.

| Fixture | What it is |
| --- | --- |
| `claude-code-loop/` | Claude Code 2.1.353. `session.jsonl`: a to-do list, then two subagents started together; one's result names it, the other is named only by a progress record, and its log runs on into the next step. A Stop hook that sends the agent round twice. `.claude/settings.json`: the hook, never run. `worktrees.txt`: what `git worktree list --porcelain` prints, with the session's folder second |
| `codex-child/` | Codex 0.163.0. `session.jsonl`: a plan, then `spawn_agent`. `threads/child.jsonl`: the thread it started, whose log begins with its parent's header and history, word for word, before its own turn |
