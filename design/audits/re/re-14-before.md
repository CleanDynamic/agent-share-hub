# RE-14 Part 0: before start_making, next_step and record_step

29 December 2026. The server has 32 tools: three for whoami and the format, six for sending, four for drafts, five for a breakdown, five for the hub, five for posted work, four for posts and the inbox. These make 35.

## Assumptions

| Assumed | Checked | Found |
| --- | --- | --- |
| A step is lent as a pass is | `lend_breakdown_passes`, `making_step_copies` | No. A breakdown has many agents and no order. A making has one person and an order, so the database keeps where they are and there is nothing to lend. Steps that ran side by side are asked for together |
| Recording twice changes nothing | `record_making_step`, RE-12 | Yes, in the database, as `record_findings` |
| Results in pages have one implementation | `published.ts` | Yes: `makePageCursor`, `readPageCursor`, `bindingOf` and `cutPage`. These tools use them |
| The database refuses a step past a Check | `making_step_copies` | Yes, `BGCHK`, for a connected tool |
| What a build needs, asks for and runs can be told without giving its steps | `making_state` | Only the setup. Variables, tools used in a step, commands, gaps and the next Check are inside the steps, and reading those is reaching them. A new read, `making_outline` |
| Names in braces are variables | `text.ts`, `VARIABLE` | Not in code: `import { useState }` reads as one. Only a prompt, instructions, a manual step or a Check asks for one, or a piece that lists its own |
| `start_breakdown` and `start_making` are told apart by a connected AI | No account here to connect one | Not tried: under For Miles. Each description says in its first sentence whose build it is about, and names the other |

## Changes to RE-12's migration

It isn't applied, so it is edited, not followed by another: `making_outline(_id)`, and a piece the builder marked as a gap says so in its copy.

## Plan

- Part 1: `mcp/making.ts` (words, refusals, what a reply holds) and the three tools in `index.ts` -> verified by: `mcp/making.test.ts`, `re12-makings.sql`
- Part 2: `make-a-build.md`, `make_build`, the server's sentence and `/openbuilds use` -> verified by: `buildFormat.test.ts`, `index.test.ts`, `openbuildsPlugin.test.ts`
- Part 3: finding one by name, smaller pages, no folder -> verified by: `mcp/making.test.ts`
- Part 4: `invoice-tool` made by recorded calls through the real server and the real SQL -> verified by: `supabase/tests/local/re14-record.ts`, replayed by `mcp/making.test.ts`
