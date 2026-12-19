# TR-07: Workflow

Branch `tr-07-workflow`. Pull request title: **TR-07 Workflow files: node list, graph and what to connect**.

Reference README Decision 8, the stored shape. Research `02-workflow.md`, with `04-tile-structure.md` deciding its home. Pictures `07-window-workflow.jpg`, `08-workflow-in-a-step.jpg`, `09-panel-workflow.jpg`.

## Part 1: reading a workflow file

A pure reader in `src/lib/build/` for n8n JSON first (Make, Zapier and ComfyUI follow the same shape later): nodes with name, type and credential name, edges as written in the file, and To use it rows (each credential becomes Connect; each id-like parameter that names the builder's own account, database, list or sheet becomes Replace). Credentials: names kept; values, tokens and authentication headers removed and counted, even where the platform says it excludes them.

## Part 2: the tile

Inside the step it came back with, or an input of the step that used it. Eyebrow "Workflow · n8n · 5 nodes", name, the first three nodes as a numbered list then "2 more nodes", footer "Connect Notion and Mailchimp", "Open workflow". Never an arrow strip: branches and loops would be lost.

## Part 3: the window

Inputs, Workflow with Node list first (a branch says where it goes: "if false, stops"), Graph second (only edges read from the file), Description third; To use it; Facts (format, step, credentials removed with counts, size, source). Footer: Download JSON. "Open in n8n" only when a supported destination exists; there is none yet.

## Part 4: the panel

The right-hand panel lists "1 workflow" beside the tools, linking to the piece ("Workflow · 7.1"), with a To use it line.

## Part 5: fixing what the reader missed

The builder can edit, add and remove To use it rows in the window (action, what, which node, a note). Rows the builder adds or changes are labelled "You said"; rows read from the file stay labelled with the file. A workflow from a platform the reader does not know is still a File with `workflow.platform` typed by the builder and To use it rows typed by hand.

## Part 6: tests

The newsletter fixture's workflow; an n8n file with an inline token and an Authorization header (both removed and counted); a branching workflow whose node list keeps the branch; a To use it row added by hand shows "You said".
