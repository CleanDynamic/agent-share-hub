# RE-03 before: the five tools

Read on the branch at `17892211` (RE-02 committed), 28 December 2026.

## Assumptions

| Assumed | Checked | Found |
| --- | --- | --- |
| Tools share one permission check, one failure logger and one shape of reply | `guard`, `logFailure`, `ok` and `fail` in `index.ts` | Yes. A tool that fails in a named way logs a code, never text |
| The draft functions store gaps | `create_composed_draft`, `update_composed_draft` | Only when the draft is created. An update leaves `composed_drafts.gaps` alone, so gaps from a breakdown need their own write |
| A stored draft can be compared with a breakdown | `build_nodes.source_ref` | Yes: each composed node keeps its document key, so the draft can be put back into the document's shape |
| The database says which passes are taken | `lend_breakdown_passes` | Yes. It takes the candidates in order and skips what is lent, so the order can be a pure rule |
| Text for a pass exists | the format's files | No. It is added as `passes.json`, published beside the guide. RE-04 writes the method it names |
| The build format reply has room for it | `FORMAT_RESULT_MAX_CHARS` | No: 241,282 of 250,000 characters. The method is its own part, not in "all" |

## Changes to RE-02's migration

It isn't applied, so it is edited, not followed by another.

- `join_breakdown_draft` takes `_gaps`. It marks the ones it writes, so a later store replaces them and leaves the document's own.
- `record_findings` returns `yours`. The line for the builder after a pass needs a second read, and that isn't made for a tool whose reads are logged.

## Plan

- Part 1: passes, their words and the five tools -> verified by: `passes.test.ts`, `mcp/breakdown.test.ts`
- Part 2: `breakdown_id` and `leave_open` on `create_draft` and `update_draft`, and the gaps -> verified by: `gaps.test.ts`, `mcp/breakdown.test.ts`, `re02-breakdowns.sql`
- Part 3: a new chat, another tool, four callers at once -> verified by: `mcp/breakdown.test.ts`, and in Postgres `re02-breakdowns.sql` and `re02-races.sh`
- Part 4: the size of a pass and the line for the builder -> verified by: `passes.test.ts`, `mcp/breakdown.test.ts`
- Part 5: refusals, annotations, bounds, hostile text, no content in logs -> verified by: `mcp/breakdown.test.ts`, `index.test.ts`, `connectorTools.test.ts`
