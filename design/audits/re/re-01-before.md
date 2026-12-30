# RE-01 before: the format

On the same branch as RE-00, written against main at `e8918dd9`.

## Assumptions

### Every place that names the five sources, and what a sixth does there today

| Place | Today | A sixth value |
| --- | --- | --- |
| `_shared/format/schema.json`, `$defs.Source` | An enum of five | Refused by the schema |
| `_shared/format/check.ts:26`, `VALUE_SOURCES` | Counts by source, and the rules about `source_ref` | Not counted; a schema error |
| `_shared/format/draft.ts:411-412` | `rebuilt` and `ai_written` are matched by name | Stored as the value's origin, in neither list. Right as it is |
| `src/lib/build/composedDraft.ts:17`, `VALUE_SOURCES` | Reads `counts.by_source` for the panel | Left out of the panel's counts, so they stop adding up |
| `src/pages/site/compose/ComposedPanel.tsx:32-40` | The words, a switch over all five | Doesn't compile until it has a case |
| `mcp/index.ts:1031`, `by_source` | A record of any name to a number | Passes |
| `_shared/format/guide.md` | A table of five | Unknown to the AI |
| `composed_drafts.counts` in the database | JSON, stored as sent | Passes |

### The tiles' fields against the README's "How the tiles are used"

Every row has a field. These don't fit exactly, and nothing is invented for them:

| What a project has | Nearest field |
| --- | --- |
| An agent's settings (temperature, longest answer) | `modelRun`, as text. A value is a string, a number or a boolean, never an object |
| How an agent's turn ends, its page limit | `limits`, a list |
| Colours, spacing and sizes | The prompt's own words. A long list can be a `dataset` or `code` |
| A column's type and rule | The names in `dataset.structure`, a list, and the rules in `dataset.description` |
| What happens when a decision isn't sure | `decision.lowConfidence` |
| What a manual step or a Check leaves the reader with | None. Only a prompt has `response`, so `no_response` is about prompts |
| A key needed before starting, by name | Setup has no kind for one. A `tool` piece's `setup`, or a prompt variable |
| An agent in a session's setup | `setup` of kind `agent` has `content` and no model or tools, and the composer doesn't store it. An agent a build makes is a piece |

Lists of plain text also reach the composer in a shape it only partly reads: a prompt's `variables` need a name and a description (`tileExtras.ts`, `variablesOf`), a Check's `cases` need whether each passed, and a decision's `questions` need their own shape. Plain lines are stored whole in the last two and not drawn as rows. Part 3 splits a variable's line into its two halves for a `from_output` document. The other two are left as they are.

### What is stored where, and who can read it

- `create_composed_draft` stores `rows.values` whole in `composed_drafts."values"` (`20261227120000_mc06_composed_drafts.sql`). Only its owner can read that table. **Confirmed.**
- It puts each node's own `values` in that node's `source_ref`, and `build_nodes` can be read by anyone once a build is posted. A value's `source_ref` (`entry`, a path) is in there today. So a posted build made as it happened already carries its sources' paths in its rows, though no page shows them. **Decided, 28 December 2026: neither kind may.** New drafts keep the paths on `composed_drafts`, by key. `20270115120500_re01_private_source_paths.sql` moves the ones already stored, for Miles to apply.

### Size

`get_build_format` with every part is 241,282 characters today, of `FORMAT_RESULT_MAX_CHARS` 250,000. A third example doesn't fit, so it is served only when asked for by `part`, and as a resource.

## Plan

- Part 1: `approach`, `written_from_output`, `details`, `worked_from` in `schema.json`, `guide.md` -> verified by: `check.test.ts`, `buildFormat.test.ts`.
- Part 2: the codes and two counts in `check.ts` -> verified by: one test for each code.
- Part 3: `values.approach` and `values.by_key` in `draft.ts` -> verified by: `draft.test.ts` finds no path and no detail id in any node.
- Part 4: `examples/from-output.json`, `part: "from_output"`, a seventh resource -> verified by: `judge-breakdown.ts` in `reFromOutput.test.ts`, and the size test.
- Part 5: older examples unchanged, against the counts recorded before the change.

Choices the prompt leaves open:

- `written_from_output_misplaced` also fires anywhere in a document that isn't `from_output`: the contract allows such a prompt only in the second way.
- `unlabelled_variable` reads prompts, not code prompts: `{name}` in code is code.
- `agent_incomplete` is about `agent` pieces. One gap for each, whichever of the three is missing.
- `no_check` is one gap for each part, or one for the whole document when it has no parts.
