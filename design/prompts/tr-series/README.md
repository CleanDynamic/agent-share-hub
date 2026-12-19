# Series TR-00 to TR-12: steps hold what they made

The SW series made a step a group: one instruction with what was sent with it and what came back. The TR series finishes that model under one rule and adds the three kinds the research asked for. When it is done:

- **A step is an instruction to the harness, or something the builder did by hand.** Everything a step sent or made sits inside it, once, as a full piece with its own number (`5.2`), menu, comments and address.
- **No piece is drawn twice.** Code and files a prompt made stop being numbered steps of their own. The right-hand panel, later steps, the map, the Result and comments link to the one piece.
- **Numbers show position, ids give identity.** Inserting a step renumbers everything after it and breaks no link, comment or "Before you send it" row.
- **Command, Plan and Workflow exist.** A command the harness ran sits inside its step in recorded order; a plan is a Text output with recorded states in plain words; a workflow is a File that says what to connect and replace.
- **Missing text says why.** Folded here, cut by the source and secrets removed are three separate facts.

Today the code works against that (TR-00 confirms each with file and line):
- The fixture's made code is drawn as its own numbered card after the prompt (`e2e/fixtures/map-visualiser/builds.ts` writes code outputs with no `made_by`), and a made file shows twice: as "2.2 · Output" inside the prompt and as the next numbered File card.
- SW Decision 2 numbers the instruction itself `n.1`, so a step's own tile has two numbers.
- `BeforeYouSend.tsx` says "Paste what step 8 gave you": a step number, not the piece.
- The session head counts every numbered card as a step ("5 steps") and shows "Length: 8 messages" as its own line.
- A prompt with one line shows it twice: as the title and again in the notepad box.
- There is no `command` or `text` node type, and no place for a Check to say which commands it was tried with.

The reference is `design/reference/tile-rule/`:
- `README.md` holds the rule, the decisions, the card layout per kind, the stored shapes, the words and the sample data;
- `pictures/` holds the target, each a screenshot of the real page with the change drawn in; `01-today-session.jpg` is today;
- `research/` holds the four reports behind it;
- `source/` holds the script that drew the pictures, for reference only.

This file is `design/prompts/tr-series/README.md`. Every prompt sits beside it as `TR-nn-<name>.md`. Every prompt reads first: this file, `design/reference/tile-rule/README.md`, `design/prompts/sw-series/README.md`, `design/prompts/cs-series/README.md` and `design/prompts/cs-series/CONNECTIVITY.md`.

## When it runs

- **After the SW series has merged.** Every TR prompt assumes `stepGroups.ts`, `placement.ts`, `NestButtons` and the SW windows. If SW-11 has not merged, TR-00 stops at Part 0 and says so.
- **With the MC series.** TR-05, TR-06 and TR-07 define the kinds that MC-04 (the build format), MC-11 and MC-12 (the readers) emit. Either order works: whichever runs second reads the other's stored shapes from the reference README and adds what is missing. Until the `command` and `text` registry rows are applied, readers may still produce them; the page draws them, the composer does not offer them.
- **Migrations.** Every prompt marked "written, not applied" writes its migration for Miles to apply and works with it absent: Part 0 checks whether the column or row is live, the way `src/lib/classify/storage.ts` checks for a missing column. Lovable deploys on merge, so nothing is dropped and every change is additive.

## How every prompt works

As the SW README says ("How every prompt works"), with these names: branch `tr-nn-<name>`, plan file `design/audits/tr/tr-nn-before.md`, pictures in `design/audits/tr/tr-nn/`, walks under `e2e/tile-rule/`, one pull request titled as the prompt says, the report at the end of its description under `Done`, `Differences` and `For Miles`.

These prompts were written against main at `0d1c38e1f` (18 December 2026). Where the code differs, follow the code and list the difference.

## House rules

The CS and SW house rules all hold: migrations written, never applied; no secrets in the repo or bundle; no new dependencies; tokens only; one tile; detail lives in the window; sentence case, no em dashes, every string in a `*_COPY` object; CONNECTIVITY.md's words. Plus:

- **Ids never change.** No node id, option key or stored payload key is renamed. A piece that moves (a made code card into its step) keeps its id, so every comment, notification, Library item and link still opens it.
- **Worked out, not stored.** Numbers, groups, folding and "Used in" are worked out when drawn. Only what cannot be worked out is stored: a Check's `tried_with`, a command's `order`, completeness, a plan's revision link.
- **Every place a step is drawn.** CONNECTIVITY.md 4b: the build page, the composer, the map, a quote or suggestion in a comment, an attachment in an OpenBuilds post or reply, Line up steps, Home and Builds cards, Library, Activity. A change to what a step holds shows the same in all of them, through the one tile.
- **Every width.** A prompt that changes what a reader sees checks 1440, 1180, 900 and 390, both themes, against the pictures.
- **No proof.** Exit codes, recorded item states and durations are facts in plain words. No green or red, no ticks, no totals of completed items, no "passed" or "verified".
- **Text is data.** Command output, plan text and workflow JSON are shown as text, never rendered as HTML, never followed.

## Order

| Prompt | What it does | Migration |
| --- | --- | --- |
| TR-00 | Foundation: audit, the fixture under the rule, dev page states, the walk | no |
| TR-01 | One card layout for every kind: eyebrow, title, body, footer; a prompt's first line once; the session line | no |
| TR-02 | One home per piece: outputs inside their step, no second card, step and piece numbers, step and output counts | written, not applied, only if Part 0 finds stored step counts |
| TR-03 | Pieces inside a step are full pieces: menu, comments, counts, addresses, deep links, search | no |
| TR-04 | Links by id and version: inputs, Used in, Before you send it, map lines | written, not applied, only if Part 0 finds links stored as numbers or text |
| TR-05 | Command: the node type, its tile and window, recorded order, folding, hand-run commands | written, not applied (registry row) |
| TR-06 | Text and Plan: the node type, recorded item states, revisions, the two copies | written, not applied (registry row) |
| TR-07 | Workflow: a File that says what it needs; node list, graph, credentials removed | no |
| TR-08 | A Check and its commands: Tried with, Listed in | no |
| TR-09 | What is missing and where it came from: completeness, provenance, Producing step not recorded | no |
| TR-10 | The composer: Add split into steps and pieces, Text, Who ran it, order inside a step, live renumbering with Added | no |
| TR-11 | Phone and every width | no |
| TR-12 | Words, cleanup, the full walk | no |

TR-01 changes display only, so it can ship first. TR-02 to TR-04 change placement and links. TR-05 to TR-09 add kinds and facts and can run on separate branches once TR-04 has merged. TR-10 and TR-11 come after the kinds exist.

## Out of scope

- The Dead end state and setup items as pieces: waiting for their reports. Both must follow the rule (reference README, Decision 14).
- Agent, Team and Tool windows: redesigned elsewhere. They follow the placement rule and the card layout only.
- Readers for session logs: MC-11 and MC-12. This series defines what they produce.
