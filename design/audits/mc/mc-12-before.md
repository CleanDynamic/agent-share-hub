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

## After the work

### Done

- **ChatGPT export** (`readers/chatgpt.ts`): conversations found by content in every bundle entry, so numbered files are read whatever they are called. The session is the path walked back from `current_node` by `parent` and reversed; `children` is never read. A missing pointer, a cycle or a path past 10,000 stops the walk, counted. Every leaf off the path is a branch (`envelope.branches`): an edit, a regeneration, or, where no `current_node` is marked, an alternative beside the latest leaf, which is read and marked inferred. A null message is structure; hidden and system messages are not prompts; tool activity is counted, never read as prose; an image part is a reference, never "[object Object]". Attachments are items of their message, with a hash only when the bundle holds their bytes. No cost, effort or tokens.
- **Gemini CLI** (`readers/gemini-cli.ts`): `reduceGeminiSession` applies the file's operations as gemini-cli v0.64.0's own loader does (read from the pinned source): messages by id, `$set` (a `messages` array is a checkpoint), `$patch` (`id`, `updates`, `removeIds`, `orderIds`), `$rewindTo` (an id it does not hold clears everything). What a rewind removed is a branch from the last turn still standing. Every operation is listed in `envelope.source_history` (line, name, ids; no text), apart from the conversation it leaves. `summary` and `memoryScratchpad` are never prompts. The prompt is `displayContent` where the record keeps it apart from the model-facing `content`. Tool calls go inside their step by the tile rule (`run_shell_command` a command with its exit code from the result, `write_file` and `replace` code, `write_todos` a plan); a model change is a session event; tokens are never added up. The earlier single-record file is its own profile.
- **Notebooks** (`readers/notebook.ts`): Jupyter and Colab, nbformat 4 and 3. Each code cell is a `code` node at the top of the session, which the site draws as a code prompt; its stream, result, display and error outputs sit in its own `outputs`, tracebacks without colour codes. Cell order only: `execution_count` is kept as written, never used to reorder. Markdown cells and image outputs are counted, not carried.
- **n8n** (`readers/n8n.ts`) and **ComfyUI** (`readers/comfyui.ts`): one File (`document`) per workflow with the tile rule's `workflow` (platform, nodes in file order with credential names, edges as written, To use it rows, importable), the cleaned file in `payload.text` for Download JSON, and on the session (index 0), said as "Producing step not recorded". n8n: an If's outputs are "true" and "false", other multi-output nodes "output n", a non-`main` connection its own type; credential ids and pinned data dropped. ComfyUI: read from a PNG's `workflow` and `prompt` chunks (from its bytes, or from its text when it went through UTF-8), or from either JSON form; its prompts kept as text under `payload.prompts`; model files named by loaders are To use it "supply" rows, a node from a package other than `comfy-core` an "install" row.
- **Secrets in workflows** (`readers/source-pieces.ts`, `scrubCredentials`): a value is removed by its key's name, by a header or query pair's name, and by the secret patterns, on decoded values, keys and shape kept; markers the send's own redaction left are counted too. Counts by kind go in `completeness.secrets_removed`; each value removed by name is a To use it "supply" row.
- **`source_only` with what it filled.** The three readers above return `source_only` with their pieces. `finish_import` (both paths) now refuses `source_only` only when the reader filled nothing (`filledSource`), so a source-code download is still the wrong file, and keeps the rest, marking the proposal `read_as: "source_only"` (`readAs`).
- **Registered** in order: Lovable, Claude.ai, ChatGPT, Claude Code, Codex, Gemini CLI, notebook, n8n, ComfyUI, transcript. The Sources hub names ChatGPT, Gemini CLI, n8n and ComfyUI from the reader (`READER_TOOL`).
- **Fixtures** listed in `readers/fixtures/README.md` with producer version and expected losses; the n8n token and header are built at run time.

### Differences from the prompt

- Branch `claude/dreamy-goldberg-7f0gsu`, not `mc-12-more-readers`.
- **"Archive contents."** The server never unpacks a ZIP. The ChatGPT reader looks at every entry of the bundle it is given, by content; a builder's ZIP is unpacked before it is sent (the plugin, or the client).
- **A File is `document`.** The registry has no `file` type; the site's File is `document` (`FILE_TYPE`). Its contents go in `payload.text`, the key a file's contents are read from today (`setupWindow.ts`); the bytes are not stored as media by a reader.
- **A cell's outputs are in its payload, not nodes inside it.** A proposal cannot nest one node under another, so "sit inside it" is `payload.outputs` on the cell's code node.
- **Branches and history are new, optional envelope fields** (`branches`, `source_history`). Nothing on the page offers branches in review yet; the data is there for it.
- **The ComfyUI PNG.** A send carries text, so a PNG reaches the reader either as a bundle entry's bytes (built in code) or as text, from which the chunks' JSON is read when their lengths are broken. A compressed (`zTXt`, compressed `iTXt`) chunk is counted, not read.
- **Notebook tool name.** The Sources hub cannot tell Jupyter from Colab by the reader's id, so a notebook takes the send's client name, as before.
- **Tests are vitest** (`src/test/moreReaders.test.ts`), not Deno: Deno is not installed here. The Deno suites were updated where they name the reader list (`claude.test.ts`) but not run.

### Questions

- A notebook with no code cells, or a ComfyUI PNG whose chunks are all compressed, is `source_only` with nothing filled, so `finish_import` answers with the source-code-download wording. Should it get its own wording ("This notebook has no code cells")?
- Should the review page offer `envelope.branches` (ChatGPT edits and regenerations, Gemini rewinds) now, or wait for a later prompt?
- `gemini-cli` is still not a `KNOWN_CLIENTS` value (MC-11's question): a send from Gemini CLI names its tool from the reader only.
- Should the bundle document carry bytes (base64) for an image entry, so a PNG sent through the connector is read from its bytes rather than its text?

### Dead code seen

- None.

### Migrations written

- None.

### Checks run

- `npx vitest run src/test/moreReaders.test.ts`: 32 passed (each reader on its fixtures, routing, the reducer's rules, branches, secrets, `filledSource` and `readAs`, the fixtures listed and key-free).
- `npx vitest run src/test/sessionReaders.test.ts src/test/intake.test.ts`: passed (the reader list updated).
- `npx vitest run` (whole suite): 23 failed, 15,111 passed. The same 23 fail on main at `71fbba0` (run on a worktree of main): copy rules, compose UI, gallery, sitemap, UX-10 migration and others, none touched here.
- `tsc --strict --noUnusedLocals --noUnusedParameters` over `_shared/intake` (every reader) and `mcp/sources.ts`: clean.
- `eslint` on every new file: clean (three errors remain in `mcp/sources.ts` on lines this change did not touch).
- Not run: the Deno suites (`deno` is not installed here), including `mcp/index.test.ts`, which covers the two `finish_import` paths this changes.

### Pictures

- None: MC-12 changes no page.
