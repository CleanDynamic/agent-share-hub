# RE-01: the format

Branch `re-01-format`. Pull request title: **RE-01 builds made from the output, in openbuilds-build v1**.

Additive: every document that passes today gives the same result after. The version stays 1.

## Part 0: plan

List every place that names the five value sources (`schema.json`, `check.ts`, `draft.ts`, `composedDraft.ts`, `ComposedPanel.tsx`, output schemas in `mcp/index.ts`, `guide.md`) and what a sixth does there today. List each tile's fields (`fields_*`) against the README's "How the tiles are used". Where a kind of detail has no field, say so; use the nearest that exists, and don't invent one.

## Part 1: the schema

- `approach`: `as_it_happened` (the default) or `from_output`.
- `Source` gains `written_from_output`: "Written by you from the finished output, for someone to use".
- A step and a piece gain optional `details`: the breakdown's detail ids they hold.
- A step gains optional `worked_from`: up to 50 `SourceRef`s, for when there is no breakdown.

`written_from_output` is allowed on a step's `text` and fields, on what an agent, system prompt or decision is told **when the project held no such text**, and on a Check's cases. An agent's real instructions are `read_from_file` and copied exactly. A `written_from_output` value has no `source_ref`, because that means "copied from here".

## Part 2: the checker

For any document: errors `written_from_output_misplaced` and `written_with_source_ref`.

For `from_output`:

- error `no_output`: no result, or an empty summary;
- error `piece_without_step`: anything in `sessions[].pieces`;
- error `code_without_prompt`: a prompt step holding code and no text;
- error `unlabelled_variable`: a `{name}` in a prompt that its `variables` don't explain;
- gap `prompt_holds_code`: a prompt repeating five or more consecutive non-blank lines of a code piece in the document;
- gap `no_response`: a step that doesn't say what the reader has after it;
- gap `agent_incomplete`: an agent with no model, instructions or tools;
- gap `no_check`: a part of the build with no Check in it;
- gap `check_without_result`: a Check that doesn't say what the builder saw. Someone making it needs that to compare with. Use the Check's own fields (`passing`, `cases`, `evidence`); add none.

`counts` gains `written_prompts` and `quoted_prompts`. `rebuilt` doesn't change. No message repeats the document's text. There is no rule on the number of steps: a small automation may take four, a full product a hundred.

## Part 3: the draft's rows

`details`, `worked_from` and `approach` go in `rows.values`, by step key. `create_composed_draft` stores that whole in `composed_drafts."values"`, which only the builder can read; confirm it. **Never in a node's payload or `source_ref`: a posted build's nodes are public.** Steps written from the output don't join `rebuilt` or `ai_written`.

## Part 4: the example an AI will copy

`examples/from-output.json`: the invoice tool from RE-00 as a complete build that holds **every** planted detail. Parts, sessions, prompts at the depth of the README's second example, the reading agent with its exact instructions and settings, the column dataset with an invented sample, a decision, a connection, variables, a Check in each part, a link between steps, one thing kept back and one gap. `judge-breakdown.ts` must find every exact detail and nothing that shouldn't be there.

This file teaches depth better than any instruction. Write every prompt so that sending it would work. Register it where the other examples are, run `node scripts/format-files.mjs`, and keep the total within `FORMAT_RESULT_MAX_CHARS`; if it doesn't fit, serve it only when asked for by `part`.

## Part 5: tests

Each code fires once on a document that breaks its rule, and never on the example. The older examples are unchanged. `draftOf` puts no path and no detail id in any node.
