# CL-05: results that count

Branch `cl-05-results`. Pull request title: **CL-05 the builder marks which results count**.

Decision 8. Match the Results section of `01-proposed-editor.jpg`.

## Part 0

Plan file. Record:
- **The Result tile's payload:** `resultFactsOf`, `RESULT_KINDS`, `ResultDetail`, `TRAINED_MODEL`.
- **How a build lists its results today:** the List's results and `ListResult`.
- **Every reader of `built`:** derive, the card lines, `shapeFromBuilt`.

## Part 1: two new result fields

A result node's payload gains two optional fields:
- `counts`: `true` (one of the build's results), `false` (made along the way), or absent (not yet answered);
- `main`: `true` on at most one result in the build.

Old builds have neither and read as today.

When a build has results and none is answered:
- every result that is the last output of its session suggests `counts: true`;
- a picture whose caption or name says it shows the build ("screenshot", "shows") suggests `counts: false`.

These are suggestions only. The builder confirms them in the window (CL-07).

## Part 2: the result's kind

Each counted result has a kind from the register's `built` list. It is suggested from what the tile holds and confirmed by the builder:

| The tile holds | Suggests |
| --- | --- |
| An `.html` file or a link the builder marks as an app | Web app |
| An image, video or audio file | Image or image collection, Video, Audio |
| A `.csv` or table | Spreadsheet or Dataset |
| A `.ipynb` | Notebook |
| A trained model (`TRAINED_MODEL`) | Trained model. Model adapter when its method is LoRA or another adapter; Quantised model or Merged model when the builder says so |
| A workflow export (n8n, Make, Zapier, ComfyUI) | Automation workflow or Media workflow |
| An agent's saved setup (AG) | AI agent or Assistant configuration |
| Several agents that work together in the delivered result (AG teams marked as the result) | Multi-agent system |
| An MCP server's config or code, local or remote | MCP server. A repository is never needed |

A result never counts just because it exists. A screenshot that illustrates a report is not an image result.

## Part 3: derive from counted results

`derive.ts` gives the What was built (Result) list:
- from results with `counts: true`, by their kind, with `scope: result`;
- results with `counts` absent give suggestions, never values;
- results with `counts: false` give nothing.

The main result is the first value, and the card line reads it first.

Turn on the `built` rows of `ruleTests.test.ts` that CL-02 left as `it.todo`.

## Checks

- **Unit tests:**
  - a screenshot with `counts: false` gives no Image;
  - a remote MCP server with no repository gives MCP server;
  - coding subagents that made a report give Document or report, not Multi-agent system;
  - only one `main`;
  - old builds read as before.
- `npm test`, lint, typecheck.
