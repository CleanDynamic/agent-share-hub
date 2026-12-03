# Series SW-00 to SW-11: steps as groups, and step windows that ask less

The CS series made one connected site: one step tile everywhere, the composer's List on the build page, and every step opening the same window, read-only for readers. The SW series changes what a step is and how its window asks for detail, inside that same look.

1. **A step is a group.** A step is one instruction sent to the session's harness, grouped with the tiles sent with it (a dataset, a repository, a file, an image, pasted code) and the tiles that came back from it (its outputs). Every tile stays its own tile with its own window. Today each of those tiles is a step of its own, which says the builder pressed Enter once per tile.
2. **The session holds what every step shares.** Harness, model, effort, where it worked, isolation, approvals, setup, date, cost and goal are set once in the session window. A step shows them as one line, "From Session 2", with Change.
3. **Six windows become progressions.** Session, Tool, Agent, Team, Manual step and Check ask one question per screen, with an optional description first that fills the answers it finds. The other ten windows stay lists that open on one main input, with the rest folded to one line each.

This file is `design/prompts/sw-series/README.md`. Every prompt of the series sits beside it as `SW-nn-<name>.md`. To run one, tell a session its file, for example "Run `design/prompts/sw-series/SW-00-foundation.md`". Every prompt reads this file, `design/prompts/cs-series/README.md` and `design/prompts/cs-series/CONNECTIVITY.md` first.

## The series follows the CS series

- **Run SW-00 only after CS-16 has merged.** Every SW prompt assumes the CS end state: the one tile with the notepad layer (CS-01), the build page drawing `BuildList` read-only (CS-02), step and session windows on the build page with every detail as sections (CS-04), the piece menu (CS-05), addresses (CS-06), comments, Use this and rebuilds carrying pieces (CS-07 to CS-09), OpenBuilds posts (CS-10), the site pages (CS-13) and the words (CS-15). If a CS prompt it relies on has not merged, stop at Part 0 and say which.
- **Look comes from the CS series; behaviour from this one.** The SW series does not restyle tiles, windows, sheets or menus. It changes what a step holds, how it is numbered, where tiles sit, which window asks which question, and in what order. Every surface it adds is built from the recipes the CS series uses: `tileRecipes.tsx`, `modalRecipes.tsx`, `workstreamRecipes.ts`, `detailsRecipes.ts`, the dialog primitive, `FullPromptWindow`'s phone sheet, `Notepad`, `PartWindow`. Never a new colour, size, radius or shadow. Never a hex.
- **Every place a step is drawn.** CONNECTIVITY.md 4b: the build page, the map, a quote or suggestion in a comment, an attachment in an OpenBuilds post or reply, Line up steps, Home and Builds cards, Library, Activity. A grouped step appears in all of them, through the one tile and its variants.
- **Phone.** Under 768 the site's phone view applies (README Decision 7 of the CS series): phone tiles, `FullPromptWindow`'s phone sheet with Back and Next, the `Notepad` phone sheet. Every SW change is checked at 390 wide in both themes and must read as part of the current phone UI, not as a desktop layout squeezed.
- **Every width.** A prompt that changes anything a reader sees on the build page (a tile, a place line, the session head, a window in reader mode) checks it at 1440, 1180, 900 and 390, one width per CS tier, because at 768 to 1023 a click opens the window and at 1024 and up it fills Details. A prompt that changes only the composer's windows checks at 1440 and 390.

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
3. **Not grouped.** A manual step and a check stay steps of their own. Setup (skills, MCP servers, hooks, instructions, the repository the session worked in) sits on the session. Built parts (an agent, a team, a retrieval step or a decision the session made as its output; one the builder set up and used is a step, Decision 16) sit under the session, each saying which step made it.
4. **One word for the instruction.** The instruction tile is a Prompt for every harness (CONNECTIVITY.md: "Prompt: the words sent to a model"). The place line names the session's harness, whatever kind it is (a chat harness such as Claude or ChatGPT, a coding harness such as Claude Code, a script, a builder, an image tool), in the format Decision 10 sets. A step started by an event, with no words, is a Trigger; CONNECTIVITY.md gains that word in SW-05. Miles may later prefer one name per harness kind (Message, Prompt, Request, Change, Generation): the names live in one `*_COPY` constant so that is a one-line change.
5. **The session holds the shared facts**, and a step's own value is an override shown as "Changed for this step". A change of model or effort on one prompt carries to the prompts after it in the same session until another change.
6. **Progressions ask one question per screen**, Skip saves Not recorded, and every progression ends on a review: one row per question, each with Edit. Editing an existing step opens the review, not question 1. A progression counts "Question 3 of 7", never "Step 3 of 7", because a step is a build step.
7. **Describe it is optional and needs Miles's yes.** It needs a model call from a new Supabase edge function, `describe-step`, which reuses the provider setup `generate-build-layers` already has (`resolveModel` in its `model.ts`) and the secret scanner in `_shared/redact`. The provider's key is a function secret that only Miles sets. Until he says yes, SW-09 builds it behind a flag that is off.
8. **Readers read, builders answer.** On the build page every window stays as CS-04 left it: every filled detail as a section of label and value. A progression's sections follow its questions' order. Nothing about progressions or Describe it is shown to readers.
9. **The word changes when the behaviour does.** SW-02 changes CONNECTIVITY.md's Step row and adds this series' words to its tables in the same pull request that makes steps groups, so the spec and the code never disagree. A tile inside a step is still a piece of size `step` (`WorkSize`): its piece menu, comments and notifications call it by its own number, "Step 1.2", and a comment on it reads "on Step 1.2".
10. **One place line.** The window's line stays CA-15's, with the kind after the number: "Step 3 · Prompt · 2 of 4 in Session 2 · Claude Code · 7 Oct 2026". A tile inside a step: "Step 3.2 · Dataset · Part of Step 3". The tile shows the same line cut from the end, so the number, kind and harness are the last to go. Positions count groups.
11. **Counts only where tiles are not drawn.** Where the whole group is drawn (the List on both pages, the phone tiles, a window's "Sent with it" section), nothing repeats it as a count. The map, the feed strip, a quote and a post attachment draw the instruction only and carry "3 sent with it" in the footer counts (CONNECTIVITY.md 4b, "A tile carries no more than its counts").
12. **Links follow the width tiers.** `#node-<id>` of a tile inside a group, at 1024 and up, scrolls to the group, selects that tile and shows it in Details, as CS-06 does for a step. Under 1024 it opens that tile's window (the phone sheet under 768) with Back reading "Back to Step 2". No new address form.
13. **Placement is drawn, not stored.** Where SW-05 says a tile "sits" (on the session as setup, under it as built in this session, or with a step by a repository's Usage) is worked out from the stored nodes when the List is drawn. Grouping a tile with Send with Step n or Sent together is the one stored move, through the nesting the List already has (Decision 1). No node moves, no edge is rewritten, no id changes, so rebuilds, Use this and links read old and new builds the same way.
14. **Credit goes on each tile it is about.** When Use this applies a suggestion to a group, "Suggested by @<name>" is written on the payload of each tile the suggestion changed (CS Decision 4), and the group's window lists it under that tile. A tile the suggestion left alone gets nothing.
15. **"3.1" has one meaning: the first piece inside Step 3.** Whatever its kind (a tile sent with a prompt, an agent's instructions or prompt, a team's agent), a piece inside Step 3 is 3.1, 3.2 and on, in its stored order, and one level further is 3.1.2. `graph.ts`, `mapStart.ts`, `postRefs.ts` and the deployment tile's For picker (`deployment.ts`) keep their numbers; SW-02 only adds tiles sent with a prompt to the same scheme, which `graph.ts` today leaves unnumbered (CA-04 P2).
16. **A team or agent the builder set up and used is a step.** It keeps its number, and its agents and prompts are numbered inside it (Decision 15). Only an agent, team, retrieval or decision that a session made as its output is "Built in this session": below the session's steps, unnumbered, named by Decision 17. SW-07 and SW-08's numbering applies to the first kind.
17. **Every piece has a name to point at.** A numbered piece is "Step 4" or "Step 4.2". A piece without a number is named by its title and where it sits: "Ticket router · Built in Session 2", "CLAUDE.md · Session 2 setup". One function, `pieceLabel(tree, nodeId)` in `src/lib/build/`, gives it, and comment labels, notifications, Δ lines, Line up steps, the attach picker and the output picker all read it.
18. **Every reader of a moved or new fact reads it the same way.** Where a fact moves (model and effort to the session, approvals to the session, setup to the session head) or is new (the progressions' keys), every place that shows, filters, exports, compares or copies it reads it through one function, never the stored field directly: `effectiveSettings` for model and effort, `sessionApprovals` for approvals, the placement of SW-05 for setup, and each new key's own reader. Each prompt's "the rest of the site" part lists those places.
19. **The map keeps its own layout, so every move reaches it.** The map stores which top-level tile sits in which box, by id (`making.map_layout`, MS series), draws its own lines (`mapLinks`) and has its own file (`openbuilds_map: 1`, MS-14). So:
    - Grouping a tile (Send with Step n, Sent together) takes its id out of its box, and Send separately puts the tiles it frees into the group's box after the instruction. Both are written with the List's change, as one undo, in both the List and the map editor.
    - A stored id that now sits inside a group is read as its group's tile, never as "Removed from the build", and never left unplaced.
    - The map draws tiles where the List draws them (Decision 13): a repository the List draws inside Step 1 is inside Step 1 on the map too.
    - A map tile shows the instruction with its counts ("3 sent with it · 2 outputs") by default. The tiles sent with it and its outputs are drawn inside it, numbered, when the builder ticks Files in MS-10's Show; on a phone the count is always the default. Today's map draws every one of them in full.
    - Lines keep what the map already does: a line to a tile inside a group ends at the group's tile, a line inside one group is not drawn, a check's tests line is dashed, and a built piece keeps its "made by" line.
    - The map file names each tile by its id beside its number and matches on the id first. A file made before grouping is matched by number, with one line saying the steps were renumbered since.
    - A session's frame on the map (MS-09) carries the same Setup row as the List's session head.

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
