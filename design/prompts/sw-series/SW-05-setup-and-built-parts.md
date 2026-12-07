# SW-05 · Setup on the session, built parts under it, one word for the instruction

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** After SW-02 has merged. Read the README (Decisions 3 and 4) and `design/audits/sw/inventory.md` tables 2 and 4. Pull main. Branch `sw-05-setup-built`. Open one pull request titled `SW-05 setup and built parts`.

Where each tile sits is worked out when the List is drawn; no node moves and no id changes (README Decision 13). Some tiles are not steps of a session but facts about it: what was in place before the first prompt, and what the session made. A repository tile has no clear meaning as a step: it is setup, something sent with a prompt, or what the session worked in, depending on how it was used. After this prompt each sits where it belongs, and the instruction has one name.

## Part 0: plan

The README's audit file and plan. List every kind with where it sits today (a step, a setup item through `payload.setup` in `src/lib/build/setup.ts`, a nested tile) and where it sits after this prompt, by the table in Part 2.

The drop menu SW-02 Part 3 describes is built here, not in SW-02 (left for this prompt in PR #570): dropping a tile onto a step offers "Send with Step 2", "Add to Session 2 setup" and "Its own step", in the List's existing drop menu if there is one, else in the tile's menu after the drop. "Add to Session 2 setup" writes the item through `payload.setup` and the placement of Part 2. Each choice is announced through the List's live region and can be undone. Plan it here with the rest.

## Part 1: Setup on the session head

Setup items are already kept on the session (`setup.ts`: instructions, skill, server, rule; no number, no place in the List). `SessionHead.tsx` gains one row under the session's facts line, in the head's own row recipe: "Setup" (label), then the items' names, cut with "and 3 more", each opening its window (`SetupPromptWindow.tsx` for instructions, the part window for the others). With no setup the row is not drawn. The build page draws the same row through CS-02's read-only head. Shared instructions and a system prompt set for the whole session are setup.

## Part 2: where each kind goes

| Kind | Sits |
| --- | --- |
| Prompt, trigger | A step, the group's instruction |
| File, image, dataset, pasted code, link sent with a prompt | Sent with that step |
| File or image the step made | An output of that step (`payload.made_by`, read by `madeByOf`) |
| Repository | By its Usage (`REPO_USAGE_LABEL` in `sourceTiles.ts`): "Provided as model context" is sent with a step; "Installed as a dependency", "Ran as a tool or MCP server", "Followed its documentation" are setup; "Copied source code" and "Forked and modified" are sent with the step that used them, or setup when no step is named. The repository the session worked in is the session's "Where it worked" fact (SW-01), not a tile |
| Agent or team the builder set up and used | A step, numbered, its agents and prompts inside it (README Decisions 15 and 16) |
| Agent, team, retrieval, decision a session made as its output | Built in this session, below the session's steps, each with "Made by Step 3" in its place line when a step names it |
| Manual step, check | A step of its own |
| Result | The build's result, as today |

A repository with no Usage stays where it is and Part 0 lists how many there are.

## Part 3: Built in this session

Below a session's last step, the List draws "Built in this session" as the label the List uses between a part's sessions, then each built piece as its tile, unnumbered, its place line "Made by Step 3" (or "Built in Session 2" when no step names it). Selecting "Made by Step 3" scrolls to that step. On the build page and in the map the same order holds; on the map the built pieces sit after the session's steps with no line drawn to them. Use `payload.made_by` for every kind; do not add a second field. Today `made_by` means "the step that makes this file" (`madeByOf` in `graph.ts`, `readerSteps.ts`, What you need). Part 0 lists every reader of it; each one learns the built kinds and keeps its file behaviour, so What you need never asks a reader to make an agent as it asks them to make a file. A test per reader.

## Part 4: one word for the instruction

- The instruction tile's kind reads Prompt for every harness. Its place line follows README Decision 10: "Step 3 · Prompt · 2 of 4 in Session 2 · Claude Code · 7 Oct 2026". A step started by an event, with no words, reads Trigger, with the event as its title ("New ticket in Zendesk"). Part 0 finds where the screen names the instruction differently by harness today (none was found when this prompt was written; `BACK_KIND` does not exist); any it finds are retired from the screen. If there are none, say so and only add the constant.
- The names live in one constant, `STEP_KIND_COPY` in `src/lib/build/`, so that Miles can later choose a name per harness kind with a one-line change.
- CONNECTIVITY.md gains Trigger in its word table: "Trigger: the event that started a step with no words. Not: run."

## Part 5: the rest of the site

README Decisions 17 and 18.

- **Names for pieces without a number.** Add `pieceLabel(tree, nodeId)`: "Step 4", "Step 4.2", "Ticket router · Built in Session 2", "CLAUDE.md · Session 2 setup". Comment labels (CS-07), notifications (CS-11), Δ lines (`serialiseChangeSet`), Line up steps, the attach picker (CS-10) and the output picker read it; Part 0 lists each. A comment on a built piece reads "on Ticket router · Built in Session 2".
- **The piece menu on them.** A built piece gets the piece menu with size `step`. A setup item gets Copy, Copy link, Comment on this, Suggest an edit (Edit for its builder), Save; Add to a draft and Rebuild from here are left out, never greyed (CS-05).
- **What you need and the setup folder.** `runtimeNeeds.ts` and `setupFolder.ts` read setup from the same placement the List draws (Part 2), so each item is listed once: a repository placed as setup by its Usage is a setup item there, and one sent with a step is a file the reader needs for that step.

## Part 6: phone

At 390 wide in both themes: the session head's Setup row is one line, cut with an ellipsis, and opens a phone sheet listing the setup items as phone rows. Built in this session uses the phone tiles. The place line keeps "Prompt · Claude Code" before anything that is cut.

## Part 7: check

Tests: `pieceLabel` for each kind of piece; a comment, a notification and a Δ line on a built piece and on a setup item; the piece menu on a setup item; What you need and the setup folder list a repository once for each Usage; the placement table, kind by kind, including each repository Usage; Setup row with none, one and many; Made by on each built kind; the kind word for each harness and for a trigger. Dev page `?build=grouped` (Session 2 has setup and a built agent). Screenshots at 1440, 1180, 900 and 390 in both themes into `design/audits/sw/sw-05/` (the session head and Built in this session show on the build page). `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`.
