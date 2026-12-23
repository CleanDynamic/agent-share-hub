# TR-07 plan

Follows TR-06 on the same branch.

## Assumptions

- The imports already read an n8n export (`_shared/intake/readers/n8n.ts`, from MC-12). The app reads a file added by hand with the same function, so the two cannot disagree; `src/lib/build/workflowFile.ts` is the app's way in.
- `payload.workflow` keeps its shape. One key is added to a To use it row, `by: "builder"`, for a row the builder added or changed.
- The Add menu's entry for a workflow is TR-10's.

## What a workflow was

| Place | What it did |
| --- | --- |
| `readers/n8n.ts` | Read nodes, edges, credentials and removed values; no Replace rows; one Connect row for each node, not each credential |
| `nodes.ts`, `draft.ts` | Stored a workflow's file as it was given |
| `BuildList.tsx` | A File tile: name and type |
| `PartWindow.tsx` | A File window: name, type and size |
| What you need | Listed among the files |
| The composer | Uploaded a workflow file as it was; its tile opened nothing |

## Plan

- Part 1: `readers/n8n-workflow.ts` and `readers/scrub.ts` out of the reader, Replace rows, `format/workflow.ts` (`workflowForStorage`) for every write, `workflowFile.ts` for an upload -> `workflowFacts.test.ts`, `moreReaders.test.ts`.
- Part 2: line, sample and foot of the tile -> the walk.
- Part 3: `WorkflowWindow.tsx`, `WorkflowGraph.tsx` -> `tr07.test.tsx`, the walk.
- Part 4: the "1 workflow" group -> `tr07.test.tsx`.
- Part 5: `EditFileDialog.tsx`, `setFile` -> `workflowFacts.test.ts`, the walk.
- Part 6: the tests above, pictures in `tr-07/`.

## Report

### Done

- Part 1: an n8n file gives its nodes, its edges, one Connect row for each credential and a Replace row for each id of the maker's own account, database, list or sheet. Credential names stay. Values, tokens and authentication headers are taken out and counted, from an import, a draft and a file uploaded in the composer.
- Part 2: the tile says "Workflow · n8n · 5 nodes", its first three nodes with their types, "2 more nodes" and "Connect Notion and Mailchimp".
- Part 3: the window has Inputs, Workflow (Node list, Graph, Description), To use it, Facts and Download JSON. A branch says where it goes, "if false, stops". The graph draws the file's own edges only.
- Part 4: "1 workflow" stands after the tools and before the files, goes to the piece, and says what to do to use it.
- Part 5: Edit on a file changes its name, its description and its To use it rows. A row the builder adds or changes says "You said"; the rest say "From the file". A file for a platform the reader does not know can be marked as a workflow, with its platform and rows typed.
- Part 6: `workflowFacts.test.ts`, `tr07.test.tsx`, the walk's TR-07 step, and pictures in `tr-07/` at 1440, 1180, 900 and 390 in both themes.

### Differences

- The pictures number the workflow 7.1. It is 9.1 on the page, because the build's two setup tiles are steps too.
- The panel's row shows n8n's logo, which the registry has, not the word.
- "1 auth header removed" names its node only when a To use it row says which one; the fixture's does not.
- Without a mix of rows, "Read from the file." is said once under the list, not on each row.
- The composer's file tiles now open the window a reader has.

### For Miles

- No migration.
- Make, Zapier and ComfyUI files added by hand are not read yet. ComfyUI's reader exists for imports.
- The Deno tests could not run here; the vitest files cover the same code.
