# Series SW-00 to SW-11: steps as groups, and step windows that ask less

The CS series made one connected site: one step tile everywhere, the composer's List on the build page, and every step opening the same window, read-only for readers. The SW series changes what a step is and how its window asks for detail, inside that same look.

1. **A step is a group.** A step is one instruction sent to the session's harness, grouped with the tiles sent with it (a dataset, a repository, a file, an image, pasted code) and the tiles that came back from it (its outputs). Every tile stays its own tile with its own window. Today each of those tiles is a step of its own, which says the builder pressed Enter once per tile.
2. **The session holds what every step shares.** Harness, model, effort, where it worked, isolation, approvals, setup, date, cost and goal are set once in the session window. A step shows them as one line, "From Session 2", with Change.
3. **Six windows become progressions.** Session, Tool, Agent, Team, Manual step and Check ask one question per screen, with an optional description first that fills the answers it finds. The other ten windows stay lists that open on one main input, with the rest folded to one line each.

This file is `design/prompts/sw-series/README.md`. Every prompt of the series sits beside it as `SW-nn-<name>.md`. To run one, tell a session its file, for example "Run `design/prompts/sw-series/SW-00-foundation.md`". Every prompt reads this file, `design/prompts/cs-series/README.md` and `design/prompts/cs-series/CONNECTIVITY.md` first.

## The series follows the CS series

- **Run SW-00 only after CS-16 has merged.** Every SW prompt assumes the CS end state: the one tile with the notepad layer (CS-01), the build page drawing `BuildList` read-only (CS-02), step and session windows on the build page with every detail as sections (CS-04), the piece menu (CS-05), addresses (CS-06), comments, Use this and rebuilds carrying pieces (CS-07 to CS-09), OpenBuilds posts (CS-10), the site pages (CS-13) and the words (CS-15). If a CS prompt it relies on has not merged, stop at Part 0 and say which.
- **Look comes from the CS series; behaviour from this one.** The SW series does not restyle tiles, windows, sheets or menus. It changes what a step holds, how it is numbered, where tiles sit, which window asks which question, and in what order. Every surface it adds is built from the recipes the CS series uses: `tileRecipes.tsx`, `modalRecipes.tsx`, `workstreamRecipes.ts`, `detailsRecipes.ts`, the dialog primitive, `FullPromptWindow`'s phone sheet, `Notepad`, `PartWindow`. Never a new colour, size, radius or shadow. Never a hex. The look to match is the code as CS-16 leaves it and the pictures in `design/reference/connected/`; no other picture of a tile or window is a reference for this series.
- **Every place a step is drawn.** CONNECTIVITY.md 4b: the build page, the map, a quote or suggestion in a comment, an attachment in an OpenBuilds post or reply, Line up steps, Home and Builds cards, Library, Activity. A grouped step appears in all of them, through the one tile and its variants.
- **Phone.** Under 768 the site's phone view applies (README Decision 7 of the CS series): phone tiles, `FullPromptWindow`'s phone sheet with Back and Next, the `Notepad` phone sheet. Every SW change is checked at 390 wide in both themes and must read as part of the current phone UI, not as a desktop layout squeezed.

## How every prompt works

As the CS README says ("How every prompt works", "House rules"), with these names: branch `sw-nn-<name>`, plan file `design/audits/sw/sw-nn-before.md`, pictures in `design/audits/sw/sw-nn/`, one pull request titled as the prompt says, the report at the end of its description under `Done`, `Differences from the prompt`, `Questions`, `Dead code seen`, `Checks run`.

The CS house rules all hold: migrations written, never applied; no secrets in the repo or bundle; no new dependencies; tokens only; one tile; the notepad layer; detail lives in the window; sentence case, no em dashes, every string in a `*_COPY` object; CONNECTIVITY.md's words and nothing else; nothing from "Never in the UI"; no new motion; every action by keyboard; `npm test` after every part, `npm run lint` and `npx tsc -p tsconfig.app.json --noEmit` before the pull request.

Two more for this series:

- **Ids and keys stay.** Never change a node id. An option key never changes; only its label. A field that moves (from a prompt to its session, from one radio list to two) keeps its stored key readable, and old builds read exactly as before.
- **The words are CONNECTIVITY.md's.** On screen: builder, step, session, part, window, output, harness. Never maker, run, proof or evidence. Where a label below uses an out word by mistake, use CS-15's replacement and say so in the report.

## Order

| Prompt | What it does | Migration |
| --- | --- | --- |
| SW-00 | Foundation: audit of windows, nesting, attachments and every place a step is drawn; the fixture; dev page states | no |
| SW-01 | The session holds what every step shares; From Session n on each step | written, not applied, only if Part 0 finds no place to store a session's approvals |
| SW-02 | A step is a group: Send with step n, Send separately, Sent together, numbers n.1 | no, unless Part 0 finds nesting cannot hold a kind |
| SW-03 | Grouped steps everywhere a step is drawn, at every width | no |
| SW-04 | Groups made on import; where each file went; a tile used again is linked | no |
| SW-05 | Setup on the session head, built parts under the session, the instruction's name | no |
| SW-06 | The progression window and its review, then the Session progression | no |
| SW-07 | Tool and Agent progressions | written, not applied, only if Part 0 finds no place for the new keys |
| SW-08 | Team, Manual step and Check progressions | as SW-07 |
| SW-09 | Describe it: the optional description that fills a progression | no; one edge function, deployed by Miles |
| SW-10 | The ten list windows: one main input first, the rest folded | no |
| SW-11 | Words, cleanup, audits and end-to-end tests | no |

SW-02 to SW-05 (steps) and SW-06 to SW-10 (windows) touch different files and can run on separate branches once SW-01 has merged. Within each half, run in order.

## Decisions made for this series

1. **Grouping uses the nesting the List already has.** "Send with the step above" and "Make it its own step" (`NestButtons` in `BuildList.tsx`, `nestRefusal` in `src/lib/build/graph.ts`) already put a tile inside a step, and CS-02 draws them as the composer's inner tiles on the build page. A tile sent with a step is a tile nested in it. A prompt's attached files stay attachments (`src/lib/build/attachments.ts`) and are drawn as tiles of the group. No new table unless SW-00 shows a kind cannot be nested; then SW-02 writes the migration.
2. **What a group holds, in order.** The instruction tile (n.1), then the tiles sent with it in the order they were attached, then its outputs. Numbers: the group is Step n; its tiles are Step n.1, n.2, n.3, as a team's agents are numbered today ("3.1 · Lead").
3. **Not grouped.** A manual step and a check stay steps of their own. Setup (skills, MCP servers, hooks, instructions, the repository the session worked in) sits on the session. Built parts (an agent, a team, a retrieval step, a decision made in the session) sit under the session, each saying which step made it.
4. **One word for the instruction.** The instruction tile is a Prompt for every harness (CONNECTIVITY.md: "Prompt: the words sent to a model"). Where the session's harness is a chat app, a harness, a script, a builder or an image tool, the place line says so ("Step 3 · Prompt · Claude Code"). A step started by an event, with no words, is a Trigger; CONNECTIVITY.md gains that word in SW-05. Miles may later prefer one name per harness kind (Message, Prompt, Request, Change, Generation): the names live in one `*_COPY` constant so that is a one-line change.
5. **The session holds the shared facts**, and a step's own value is an override shown as "Changed for this step". A change of model or effort on one prompt carries to the prompts after it in the same session until another change.
6. **Progressions ask one question per screen**, Skip saves Not recorded, and every progression ends on a review: one row per question, each with Edit. Editing an existing step opens the review, not question 1. A progression counts "Question 3 of 7", never "Step 3 of 7", because a step is a build step.
7. **Describe it is optional and needs Miles's yes.** It needs a model call from a new Supabase edge function, `describe-step`, which reuses the provider setup `generate-build-layers` already has (`resolveModel` in its `model.ts`) and the secret scanner in `_shared/redact`. The provider's key is a function secret that only Miles sets. Until he says yes, SW-09 builds it behind a flag that is off.
8. **Readers read, builders answer.** On the build page every window stays as CS-04 left it: every filled detail as a section of label and value. A progression's sections follow its questions' order. Nothing about progressions or Describe it is shown to readers.

## Vocabulary added by this series

| Word | Means | Not |
| --- | --- | --- |
| step | One instruction and everything sent with it and back from it; numbered Step 1 | one tile |
| Step 1.2 | A tile inside a step | a sub-step |
| Sent with it | The tiles sent with the instruction | attachments (on screen) |
| Output | What came back from the step | result (one per build) |
| Trigger | The event that started a step with no words, such as a new ticket | run |
| Setup | What was in place for a whole session | context |
| Built in this session | Agents, teams and other pieces a session made | children |
| progression | A window that asks one question per screen, in code and prompts only | wizard (on screen) |
| Describe it | The optional first screen of a progression | AI fill |

## Files the series creates

README.md
SW-00-foundation.md
SW-01-session-holds-shared-facts.md
SW-02-steps-are-groups.md
SW-03-groups-everywhere.md
SW-04-groups-from-imports.md
SW-05-setup-and-built-parts.md
SW-06-progression-and-session.md
SW-07-tool-and-agent.md
SW-08-team-manual-check.md
SW-09-describe-it.md
SW-10-list-windows.md
SW-11-words-and-cleanup.md
