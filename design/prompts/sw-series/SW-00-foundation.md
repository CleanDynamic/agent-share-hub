# SW-00 · Foundation

One Claude Code session on `CleanDynamic/agent-share-hub`, default branch.

**Order.** After CS-16 has merged. Read this series' README, the CS README and `CONNECTIVITY.md`. Pull main. Branch `sw-00-foundation`. Open one pull request titled `SW-00 foundation`.

Nothing a builder or reader sees changes. This prompt records how things work today, adds the fixture the series uses, and adds dev page states for every later prompt to check against.

## Part 0: plan

The README's audit file and plan (`design/audits/sw/sw-00-before.md`).

## Part 1: audit, `design/audits/sw/inventory.md`

Read the code; change nothing. Quote file and line for every answer.

**Table 1, windows.** For each window, its fields in order: label, control, where the options come from (constant and file), required or not, folded under "N optional details" or not, and what reader mode shows of it after CS-04.
- Composer: `AddToolDialog`, `AddAgentDialog`, `AddCheckDialog`, `AddCodeDialog`, `AddDatasetDialog`, `AddDecisionDialog`, `AddManualStepDialog`, `AddRepoDialog`, `AddResultDialog`, `AddRetrievalDialog`, `AddSystemPromptDialog`, `SessionDialog`, `TileEditDialog` for every kind, `FullPromptWindow` in maker mode.
- Build page: `FullPromptWindow` in reader mode, `PartWindow` for every kind, the session window.

**Table 2, nesting.** How "Send with the step above" and "Make it its own step" store a nested tile (`NestButtons` and `NEST_LIST_COPY` in `BuildList.tsx`, `nestRefusal` and `NEST_DEPTH_MAX` in `src/lib/build/graph.ts`, `listNest.tsx`). Which kinds can sit inside a prompt today, which cannot and why. How CS-02 draws them on the build page (the composer's inner tiles).

**Table 3, attachments and outputs.** `src/lib/build/attachments.ts` says an attachment is a File node linked to its prompt as an input and used by nothing else, with `payload.attachments_at`. Which other kinds (dataset, repository, code, picture, link) could be held the same way. Where a Result is drawn (`ListResult`) and what data says a file was "made by" a step.

**Table 4, shared facts.** Which facts live on the session (`making.sessions_meta`, `src/lib/build/sessionFacts.ts`, `sessionAccess.ts`) and which on each prompt (model, effort, "What the app added", context, earlier messages). Which are stored twice.

**Table 5, every place a step is drawn.** Start from `design/audits/connected/inventory.md` table 1 as CS-16 left it. For each place: the component, the tile variant it uses (List, `map`, `strip` or another), and what it would show of a step that holds four tiles.

**Table 6, imports.** In `supabase/functions/_shared/intake`, which readers record which files came with which message (`readers/claude.ts` keeps attachments and names the files). Whether any reader reads a harness log (Claude Code, Codex). What `materialiseProposal` writes for an attached file.

**Table 7, multi-select.** Whether the List has a choosing mode on a computer, on a phone, or both (listNest.tsx, "Prompt 23"), and what the choosing bar offers.

## Part 2: the fixture

Add `groupedBuild()` beside `connectedBuild()` in `src/dev/fixtures/`, built the same way. Its content, using only kinds and fields Part 1 found:

- **Part "Router"**, Session 1, Claude (chat app), Opus 5.5. Step: a prompt "Plan the ticket router" ("Here is a sample of our support tickets and the repository for our current bot. Propose how to route tickets to billing, delivery or product, and say which categories in the screenshot we can drop.") with tickets.csv (dataset, 1,200 records, CSV, columns id, subject, body, team), the repository owner/support-bot (usage: provided as model context) and categories.png sent with it; outputs: a reply and routing-plan.md.
- Session 2, Claude Code, Sonnet 5.5, setup: worked in owner/support-bot, CLAUDE.md. Steps: a prompt "Build the router" that uses routing-plan.md and data/tickets.csv, with a pasted Python traceback sent with it; output: a commit; the agent "Ticket router", built in this session and made by that step; then a check "Routing accuracy", 38 of 40.
- Session 3, ChatGPT, image. Step: a prompt "Hero photo" with oven.jpg (role: thing to edit) and logo.png (role: style reference) sent with it; outputs: four pictures, the third picked.
- A post with one reference to Step 1.
- A comment on the build quoting Step 2.

Where a kind cannot be nested today, add it as its own tile right after the prompt, and say so in the inventory. Test: `groupedBuild.test.ts` builds without throwing and every reference resolves.

## Part 3: dev page states

On the connected dev page (`ConnectedDemo.tsx`), add `?build=grouped` to every existing shot, and three shots: `?shot=groups` (the List of the grouped build), `?shot=everywhere` (the grouped build's Step 1 in every variant from table 5 side by side), `?shot=windows` (each window from table 1, opened, with every optional detail filled). Each works at 1440, 1180, 900 and 390 wide.

## Part 4: check

Screenshots of each new state in both themes at 1440 and 390 into `design/audits/sw/sw-00/`. `npm test`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`.
