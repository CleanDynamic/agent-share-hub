# MC-12 before: more readers

Branch `claude/dreamy-goldberg-7f0gsu` (the session's branch stands in for `mc-12-more-readers`). Written against main at `71fbba0` (MC-11 merged on top of the prompts' `0d1c38e1f`).

## Assumptions

| The prompt says | Found |
| --- | --- |
| Readers for ChatGPT exports, Gemini CLI, notebooks, n8n and ComfyUI are new | Yes. `INTAKE_READERS` is `lovable, claude, claude-code, codex, transcript`. Any of these files lands today as a transcript |
| "Each returns `source_only` with what it filled" | `source_only` today means "a source-code download"; both `finish_import` paths turn it into a failure (`ERR_UNPARSEABLE`) whatever the envelope holds. A notebook, n8n or ComfyUI send would be refused. The Lovable reader's `source_only` envelope is empty |
| A File with `workflow` (the tile rule's stored shape) | There is no `file` node type. The site's File is `document` (`FILE_TYPE` in `src/lib/build/graph.ts`); registry fields `title` (required), `url`, `summary`. A file's contents are read from `payload.text` where a file carries them (`setupWindow.ts`) |
| Each code cell is a code prompt step | A code prompt is a `code` node at the top of a session with no `made_by` (`codeRole.ts`). A proposal's nodes carry no `parent_id`, so a cell's `code` node is a code prompt as it stands. A proposal cannot nest a node under a node, so a cell's saved outputs and errors sit in its own payload |
| Archives | A reader is given text and, since MC-11, a bundle. Bundle entries arrive as text (`openbuilds-bundle` v1); bytes exist only where a bundle is built in code. A ZIP is never unpacked on the server |
| ComfyUI PNG | A PNG reaches a reader only as a bundle entry's bytes (built in code) or as text that went through UTF-8 (lengths broken, ASCII chunk text intact). The send path carries no bytes |
| Gemini CLI JSON Lines operations | Read from the pinned source, `gemini-cli` v0.64.0 `chatRecordingTypes.ts` and `chatRecordingService.ts` (`processLine`): message records by `id` (a later record with the same id replaces it in place), `$set` (metadata; a `messages` array is a full checkpoint that resets), `$patch` (`id`/`content`/`toolCalls` results, `updates[]`, `removeIds[]`, `orderIds[]` moved to the end in that order), `$rewindTo` (removes that message and everything after; an unknown id clears all), a first metadata line `{ sessionId, projectHash, … }`, and the older single JSON record |
| Clients `chatgpt`, `gemini-cli` | `chatgpt` is one of the six `KNOWN_CLIENTS`; `gemini-cli` is not (MC-11's question). The Sources hub names the tool from the reader (`READER_TOOL` in `mcp/sources.ts`) |

### Baseline

- Deno is not installed here, so the readers are tested with vitest from `src/test/`, as MC-11 did.

## Plan

- Part 1: `readers/chatgpt.ts`: conversations found by content across every bundle entry (numbered files included); the path walked back by `parent` from `current_node` and reversed, pointers checked for absence, cycles and depth; other leaves kept as `branches` for review; attachments as items, with a hash only when the bundle holds their bytes; tool activity counted apart from prose; no cost, effort or tokens -> verified by: `src/test/moreReaders.test.ts` (an export with an edit and a regeneration, split across two files).
- Part 2: `readers/gemini-cli.ts`: the reducer, in source order, with `$set`, `$patch` (updates, removals, order), `$rewindTo` as a branch; `summary` and `memoryScratchpad` never prompts; the operation history kept apart (`source_history`); tool calls placed by the tile rule through `pieces.ts` -> verified by: the same test (a rewind, a patch, a removal, a reorder).
- Part 3: `readers/notebook.ts` (Jupyter and Colab: a `code` node per code cell, its outputs and errors in it, cell order only); `readers/workflow.ts` with `readers/n8n.ts` and `readers/comfyui.ts` (a `document` node with `payload.workflow`, credential values, tokens and authentication headers removed and counted, To use it rows read from the file, Producing step not recorded when sent alone; ComfyUI from JSON or from a PNG's `workflow` and `prompt` chunks, its prompts kept as text). Each returns `source_only` with what it filled. `finish_import` keeps a `source_only` result that filled something and still refuses one that filled nothing -> verified by: the same test, and `src/test/sessionReaders.test.ts` (the reader list).
- Part 4: fixtures for each (ChatGPT with edits, Gemini rewind, notebook with an error output, n8n with an inline token and an Authorization header, a branching n8n workflow, a ComfyUI PNG), listed in `readers/fixtures/README.md` -> verified by: `src/test/moreReaders.test.ts`.
