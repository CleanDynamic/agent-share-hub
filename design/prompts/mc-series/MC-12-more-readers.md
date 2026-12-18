# MC-12: more readers

Branch `mc-12-more-readers`. Pull request title: **MC-12 ChatGPT exports, Gemini CLI, notebooks, n8n and ComfyUI**.

Research 02, sections 3, 5 and 9.3 to 9.4.

## Part 1: ChatGPT export

Detect by archive contents, not filename; conversations may be split across numbered files. Walk `parent` links back from `current_node`, then reverse; never rely on `children`. Other branches are offered in review. Attachments are references until their bytes are present. Cost, effort and tokens are not in this source.

## Part 2: Gemini CLI

A reducer, not a list read: apply `$set`, `$patch`, removals, order changes and `$rewindTo` in order. A rewind is a branch. `summary` and `memoryScratchpad` are derived text, never the original prompt. Keep the event history separate from the rebuilt conversation.

## Part 3: sources that are not conversations

- Jupyter and Colab `.ipynb`: each code cell is a code prompt step; its saved outputs and errors sit inside it; no chronology beyond cell order is invented.
- n8n workflow JSON: a File with `workflow` (the tile rule's stored shape): nodes, credential names, edges as written, and To use it rows. Credential values, tokens and authentication headers are removed and counted even when n8n says it excludes them. Sent on its own, it sits on the session with Producing step not recorded until the builder places it.
- ComfyUI: the `workflow` and `prompt` text chunks in a PNG, or the JSON, become a File with `workflow` in the same way, with its prompts kept as text.

Each returns `source_only` with what it filled, never a made-up session.

## Part 4: tests

Fixtures for each, including a ChatGPT export with edits, a Gemini rewind, a notebook with an error output, an n8n workflow with an inline token and an Authorization header, a branching n8n workflow whose node list keeps the branch, and a ComfyUI PNG.
