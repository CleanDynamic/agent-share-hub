# The tile rule: steps hold what they made

The reference for the TR series (`design/prompts/tr-series/`). It holds the rule, the decisions, the words, the stored shapes, the card layout per kind, and the pictures the prompts compare against.

- `pictures/`: the two fixture builds redrawn under the rule on the real pages (build page, windows, composer, phone). `01-today-session.jpg` is the page as it renders today; every other picture is the target. Each picture is a screenshot of the real page with the redrawn parts injected by `source/redraw.js.txt`, so spacing, tokens and type are the site's own.
- `research/`: four Perplexity reports, 18 December 2026, in the order they were run: Command, Workflow, Plan, and the tile structure report that settled the rule. Where an earlier report says Command or Workflow is its own step, the structure report replaces it.
- `source/`: the script and Playwright spec that drew the pictures. Reference only, never imported.

## The rule

Asked of every piece, in this order. The first yes decides where it goes.

| Question | Where it goes |
| --- | --- |
| 1. Was it sent to the harness? | A step: Prompt or code prompt |
| 2. Did the builder do it by hand? | A step: Manual step, Check, Approval, or a command the builder ran |
| 3. Was it sent or made during a step? | Inside that step: code, files, commands, plans, workflows, datasets, repositories |
| 4. Is it used again later? | A link to the same piece and version, never a copy |
| 5. Was it in place before the session began? | The session's setup |
| 6. Is it what the whole build made? | The Result points at it. No extra step |

Size, importance, being reused, or having a big window never make a piece a step.

## Decisions

1. **The SW series already groups.** `src/lib/build/stepGroups.ts` and `src/lib/build/placement.ts` (SW-02, SW-05) work out which group each node belongs to from stored nodes. This series finishes that model; it does not replace it. No node id changes. Nesting uses what is stored today (`parent_id`, `payload.made_by`, a prompt's attachments); TR-00 records exactly which.
2. **Numbers.** A step is `n`. The pieces inside it are `n.1`, `n.2`, … in display order: what was sent with it, then what came back, in recorded order. Subagents are part of what came back: when every subagent and output of a step has an `order`, they are numbered together by it; when any of them has none, the subagents come before the outputs, as before (LP series, `src/lib/build/insideOrder.ts`). This replaces SW Decision 2, where the instruction itself was `n.1`; under this series the instruction is the step and has no second number. Inputs that link to earlier pieces are not numbered again: they show the number of the piece they point at.
3. **One home.** A piece has one full tile: inside the step that sent or made it. The right-hand panel, a later step's inputs, the map, the Result, comments and Library all show a reference that opens the same piece, with the same comment count. No second card.
4. **Counts.** A build's and a session's step count counts steps only (rule 1 and 2). Outputs are counted separately: "3 steps · 7 outputs". The CLI fixture goes from 30 steps to 17. Every place a step count shows (build cards, profiles, Builds table, classification, the session head) reads one function.
5. **Identity is the id, position is the number.** Comments, suggestions, notifications, Library items, inputs, "Before you send it", Check links and post attachments store node ids (and a version where one exists, `src/lib/build/codeVersions.ts`). Numbers are worked out when drawn. Inserting a step renumbers everything after it and breaks nothing. Words people typed ("see step 5") are left as written.
6. **Command is a new node type, `command`.** A command the harness ran sits inside the step that asked for it, in the order the session recorded. When the source gives no order: "Order not recorded", never an order made up to look tidy. A command the builder ran by hand is a Manual step with `payload.command`, drawn with the Command look.
7. **Text is a new node type, `text`, and Plan is its first variant** (`payload.variant: "plan"`). Not a File: an inline plan never lists under Files. Plans arrive from imports, and a builder can also make one by hand: Add step › Inside Step › Text, paste it, tick "This is a plan". There is no separate blank Plan form. States typed by hand are labelled "You said".
8. **Workflow is a File with `payload.workflow`.** It keeps the File's storage and download, and is drawn with the Workflow look. It sits inside the step it came back with. Received from elsewhere, it is an input of the step that used it.
9. **Check and its commands.** Stored once, on the Check: `payload.tried_with: [node id]`. The command's "Listed in" is worked out from it. Several Checks may list one command. The words are "Tried with" and "Listed in", never "Proves" or "Passed". A Check's own cases read "Met 14 of 14" (TR-08).
10. **Two or more commands in a row fold** under "n commands". Display only: each keeps its number, menu and address. Opening a link to one, or a search hit inside one, opens the group.
11. **Missing text is three facts, stored apart.** Folded here (view state, Show all brings it back), cut by the source (never captured), secrets removed (taken out on import). Stored per piece in `payload.completeness`. Folding is never stored.
12. **Every kind can be made by hand.** Import is never the only way in. Text (and so Plan), Command, Workflow's To use it rows, a Check's commands and "cut by the source" each have a hand path in the composer (TR-06, TR-07, TR-08, TR-09, TR-10). Hand-made values are labelled "You said".
13. **Where a value came from.** Imported values keep their source (`source_ref`, the MC series' `source` values); a builder's later edit is recorded beside it, not over it. "From the session log, 4 Nov" is quiet text, never a badge.
14. **No proof.** Exit codes, recorded item states and durations are facts in plain words. No green or red, no ticks, no totals of completed items, no "passed".
15. **Dead end and setup items** wait for their own reports. Both must follow the rule: Dead end as a note on existing pieces, setup at session level. Neither becomes a step.

## The card, for every kind

| Part | Holds |
| --- | --- |
| Number | Position only. Never stored. |
| Eyebrow | The kind and at most two short facts ("Code · TypeScript · 61 lines", "Workflow · n8n · 5 nodes") |
| Title | The piece's name or the instruction's subject. A prompt with no title uses its first line |
| Body | A short sample of the content, never the title again: up to two more prompt lines, three code lines, three nodes, two plan items, two output lines for a command that has something to read |
| Footer | One line: the relation, what reuse needs, or the recorded circumstance ("Used in 5 and 7", "Connect Notion and Mailchimp", "Exit code 1 · 1.8 s · 31 lines"), then one Open link. On a phone the whole piece opens its window, so no link is drawn |
| Menu | The seven items, on every piece inside a step too |

A piece inside a step does not repeat "Made by Step 5": its place says it. The window's place line says it once ("Typed config for an open-source CLI · Step 5").

| Kind | Eyebrow | Title | Body | Footer | Window sections | Copy |
| --- | --- | --- | --- | --- | --- | --- |
| Prompt (step) | Prompt; model when it differs from the session | First line or title | Next two lines | Variables, when there are any | Inputs, Prompt, Variables, Outputs, Facts, More details | Prompt; with its inputs |
| Code prompt (step) | Code prompt · language | First meaningful line | Three code lines | Variables or context needed | Inputs, Code prompt, Variables, Outputs, Facts, More details | Code; with its inputs |
| Manual step | Manual step | What the builder did | Two lines | Where, or what is needed first | Inputs, What the builder did, Outputs, Facts, More details | Instructions |
| Manual step with a command | Command · shell, when recorded | The command, in mono | The builder's note | Ran by hand · exit code · time | Inputs, Command, Output, Outputs, Facts, More details | Command; output |
| Check | Check | What was checked | Pass criteria | Tried with 5.4 and 5.5 | Inputs, Check, How it was tried, Outputs, Facts, More details | Check |
| Approval | Manual step · Approval | What was approved | The recorded words | What it covered | Inputs, Approval, Outputs, Facts, More details | Recorded words |
| Command (inside) | Command · harness | The command, in mono | Two output lines, only when there is something to read | Exit code · time · lines | Inputs, Command, Output, Facts, More details | Command; output; record |
| Code (inside) | Code · language · lines | File name | Three lines | Used in, or changes against the earlier version | Inputs, Changes (only with a trusted earlier version), Resulting code, Facts, More details | Resulting code; patch |
| File (inside) | File · format · size | File name | A preview, or nothing | What reuse needs | Inputs, Preview, Facts, More details | Download |
| Text (inside) | Text | Its heading | Two lines | Revision of n.n | Inputs, Text, Revisions, Facts, More details | Text |
| Plan (inside) | Plan · Proposed approach, or Plan · Recorded task list | Its heading | Two items | Items · revised in n.n | Inputs, Plan, Recorded item states, Revisions, Facts, More details | As recorded; as a fresh checklist |
| Workflow (inside) | Workflow · platform · nodes | Its name | Three nodes as a numbered list, then "2 more nodes" | What to connect | Inputs, Workflow (Node list, Graph, Description), To use it, Facts, More details | Download JSON; setup |

Agent, Team, Tool, Dataset, Repository, Decision and Retrieval keep their current windows; they follow the eyebrow, title, body and footer rule and the placement rule only.

## Stored shapes

All additive. Old builds read as before. Keys are read through the existing payload readers, never by new ad hoc parsing.

```
subagent payload {
  order?: number,                   // position in the step as recorded, shared with the outputs; absent = not recorded (Decision 2)
}

command payload {
  made_by: node id,                 // the step that asked for it; absent for a hand-run command (Manual step)
  order: number | null,             // position in the step as recorded; null = Order not recorded
  order_by?: "builder",             // the builder set the order; on any piece a step brought back (TR-10)
  command: string,
  shell?: string, where?: string,   // "project root", a folder label; never an absolute home path
  requested_by: "harness" | "builder", harness?: string,
  end?: { kind: "exit", code: number } | { kind: "interrupted" } | { kind: "not_recorded" },
  duration_ms?: number,
  output?: { text: string, lines: number },
  completeness?: Completeness
}

text payload {
  made_by: node id, order: number | null,
  variant: null | "plan",
  heading?: string, text: string,   // plain text or Markdown, shown as text, never as HTML
  plan?: {
    kind: "proposed_approach" | "task_list",
    items: [{ text: string, recorded_state?: string }],   // the source's own words: "completed", "pending"
    states_from?: string, states_at?: string,              // "Claude Code's to-do list", "end of Session 3"
    states_by?: "builder",                                 // typed by hand: "You said" (TR-06)
    revision_of?: node id
  },
  completeness?: Completeness
}

file payload, adds {
  workflow?: {
    platform: "n8n" | "make" | "zapier" | "comfyui" | string,
    nodes: [{ key, name, type, credential?: string }],     // credential NAME only
    edges?: [{ from, to, label? }],                         // only when read from the file, never guessed
    to_use: [{ action: "connect" | "replace" | "install" | "supply" | "access", what: string, where?: node key, note?: string, by?: "builder" }],
    importable: boolean
  }
}

check payload, adds { tried_with?: [node id] }

any piece payload, adds {
  as_imported?: { [key]: string | null },  // what an import said before the builder changed it, less any secret; null = not kept (TR-09)
  unplaced?: true                          // code or a file whose producing step was not recorded (TR-09)
}

Completeness { cut_by_source?: { lines?: number, bytes?: number }, secrets_removed?: [{ kind, count }], unknown?: boolean }
```

The node type registry (`20260823130000_node_type_registry_seed.sql` and later) gains `command` and `text`. The `command` row was applied on 23 December 2026 (`drizzle/migrations/0107_tr05_command_type.sql`); `text` (`20270113120000_tr06_text_type.sql`) is written, not applied. Until a row is live, the code reads its kind from fixtures and imports and draws it, and the composer does not offer it.

## Words

Added to `design/prompts/cs-series/CONNECTIVITY.md` in TR-12, and used from TR-01 on.

| Word | Means |
| --- | --- |
| Command | A command run in a terminal, and what it printed |
| Text | Text that came back from a step and is not a file |
| Plan | A Text holding a proposed approach or a recorded task list |
| Workflow | A File holding an automation's nodes and what it needs to run |
| Piece number | `5.2`: the second piece inside Step 5 |
| Inside Step n | Where a piece sits |
| Before Step n | When a reader pastes, attaches or connects something ("Before you send it") |
| Came back from | The step a piece came back from, where it is shown apart from that step |
| Used in | Later steps that take this piece as an input |
| Tried with / Listed in | A Check's commands / the Checks that list a command |
| Order not recorded | The source gave no order inside the step |
| Order set by the builder | The builder put the step's pieces in this order (TR-10) |
| Producing step not recorded | The source gave no step for a piece; it has no number until the builder places it |
| Folded here / Cut by the source / Secrets removed | The three kinds of missing text |
| Recorded item states | A plan's states, in the source's own words |

Out: Made by (inside a step), Output as an eyebrow on its own, Proves, Passed, Verified, Completed (as a total).

## Sample data the pictures show

- **CLI fixture, Session 3 · Claude Code · The schema.** Step 4 Prompt "Write the schema from the audit", inputs 2.1 config-by-command.md and 3.1 config-issues.md; 4.1 Plan "One typed schema, then the commands" (4 items, revised in 5.1); 4.2 Code src/config/schema.ts. Step 5 Prompt "Add the migration from v1 files", input 4.2; 5.1 Plan revision; 5.2 Code src/config/migrate.ts; 3 commands: 5.3 `npx tsc --noEmit` (exit code 0, 3.2 s), 5.4 `npx vitest run test/migrate.test.ts` (exit code 1, 1.8 s, 31 lines), 5.5 the same (exit code 0, 1.7 s). Step 6 Check "Every v1 fixture loads", tried with 5.4 and 5.5. Build: 9 sessions, 17 steps.
- **Newsletter fixture, Session 7 · n8n · Send.** Step 7 Prompt "Send the approved issue with its cover", inputs 3.1 issue-142.md and 5.1 cover-142.png; 7.1 Workflow "Send the issue", n8n, 5 nodes (Every Monday 07:00, Get the approved page, Approved?, Create campaign, Send campaign); to use it: connect Notion and Mailchimp, replace the database and audience IDs. Build: 7 sessions, 7 steps. On the page the build reads 9 steps, because its RSS feed Tool and House style System prompt are stored as steps, so these are 9 and 9.1 there.
- **Composer.** A step added before Step 5 ("Read the v1 fixtures before migrating", marked Added); the old Step 5 becomes 6, and a comment posted on 5.4 sits on 6.4.
