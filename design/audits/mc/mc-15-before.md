# MC-15 before: the build page line, words, cleanup and the full walk

Branch `claude/funny-brown-gakfsc` (the session's branch stands in for `mc-15-words-and-walk`). Written against main at `96fde12` (MC-14 merged on top of the prompts' `0d1c38e1f`).

## Assumptions

| The prompt says | Found |
| --- | --- |
| A build composed through the connector shows one line under the builder on `/b2/:slug` | Who composed a draft, its sessions, its tools and its rebuilt prompts are on `public.composed_drafts` (MC-06, `20261227120000`, written, not applied). Its only read policy is the owner's, so a reader of a posted build cannot see the row. Nothing on `builds` says a build was composed: `created_via` is written only by a claimed import (`provenance.ts`). So the line needs a read that anyone who can see the build may make: a new function, `composed_line(build_id)`, in a new migration that returns facts only (the tool's name and three counts), for a build the caller can already read. A difference: the series' table says MC-15 writes no migration |
| "<n> sessions in <n> tools" | `composed_drafts.counts.sessions` is the checker's count of the document's sessions (`check.ts`, `CheckCounts`). `composed_drafts.tools` is the distinct harnesses of those sessions (`made_with` in `draftOf`). Sessions the builder adds later in the composer are not counted: the line says what was composed |
| "<n> prompts rebuilt" "when any were" | `composed_drafts.rebuilt` (`[{ key, node_id, settled }]`). A prompt the builder removed (`settled: removed`) is not on the build, so it is not counted. Kept and undecided ones are |
| "Copy in the build page's `*_COPY`" | The build page's copy objects live in `BuildView.tsx` (`HEAD_ACTIONS_COPY`, `DOWNLOAD_COPY`, `SIDE_COLUMN_COPY`). New: `COMPOSED_LINE_COPY` beside them |
| "under the builder" (picture `06-proposed-build-line.jpg`) | The byline is `BuildByline` in the title block (`TitleBlock`), shared with the picture viewer's panel. The line goes under it in the title block, 13 Text 3, as the picture draws it |
| The tool's name | `composed_drafts.composed_by` ("Claude"), as the send named it, at most 64 characters. It is data the tool wrote: drawn as text |
| MC-14's report: credit "From <build> by @<builder>" on a reused piece goes in MC-15 Part 1, as answered | `builds.created_via.reuse` (MC-13) holds each copied piece: the source build's title, the piece's title, the builder's handle and a link. It names a piece of another build, not a node of this one, so the credit cannot sit on a piece of this page without a mapping nobody stores. It goes on the same place as the composed line: one line under the builder, "From <build> by @<builder>", one entry per source build. Text only: the stored link is never followed or drawn as a link |
| `viaConnector` | `BuildHeroView.viaConnector` is set by `BuildPage.tsx` and the dev fixture and read by nothing |
| Part 2: "pipe", "verbatim and complete", "whole conversation", "Sessions arrive through", "No connections" | Shown to people: the connector dialog (`ConnectorGuide.tsx`: "Sends the whole conversation to Sessions on your Drafts page", "send itself to Sessions", "What gets sent. The whole conversation, word for word"), Drafts before the hub (`DraftsView.tsx`, `DraftsPhone.tsx`: "Sessions arrive through the OpenBuilds connector", section "Connections", `connectionsMeta` "No connections"). Sent to a model: the `extract` prompt says "The connector is a pipe, not an editor". Comments that state the old contract: `mcp/index.ts` header, `src/lib/build/imports.ts`. "verbatim and complete" appears nowhere. "whole conversation" in the feed (`getBuildFeed.ts`, `openbuilds/types.ts`) means a thread's replies, and in `WaitingImports.tsx` and `readers/claude.ts` describes what a reader does: not connector wording, left. `pipe.ts` and `appendThroughPipe` / `finishThroughPipe` are code names (MC-02): left, so no import moves |
| Part 3: "Remove code the series made dead, listed per prompt" | Listed under Dead code seen in the reports: `PipeAction` imported and unused in `mcp/index.ts` (MC-05, MC-09, MC-13, MC-14); `filesStillPrivate` in `src/lib/build/draftFiles.ts`, used only by its test since MC-14 (MC-14); the pre-MC-02 begin, append and finish path in `mcp/index.ts`, reachable only when `import_rate_hit` is absent (MC-03). MC-02 is applied (`drizzle/migrations/0088`), so that path never runs live. Of the 188 tests in `mcp/index.test.ts` most run on a fake database without the MC-02 functions, that is on this path: removing it means moving them onto the MC-02 fake first. See the plan |
| "Keep old import rows and old proposals readable" | Nothing in this prompt changes a reader of `import_sessions` or a proposal |
| Part 4: `e2e/connector/walk.spec.ts` | Exists (MC-00, MC-07, MC-09): Drafts (hub, group, Manage), Drafts on a phone, Connect, the composer, the build page, on the sample hub (`support/connectorWorld.ts`). It has no raw send, no composed draft's panel, no source panel, no Disconnect, no build line and no Claude Code session |
| "a raw Claude Code session whose commands, plan and edited files land inside their steps under the tile rule" | The reader is MC-11's (`readers/claude-code.ts`), on its fixture (`readers/fixtures/claude-code-2.1.353/`). The TR series has not run: `command` and `text` are not in `node_types`, so `holdUnregistered` keeps them out of the proposal, counted as `piece_kind_not_live`, and kept in the source. Edited files are `code` pieces, stored now. The walk asserts each, as it is today |
| Part 5: re-read `.claude/skills/buildgallery-extractor/SKILL.md` against the code | MC-13's report asked whether the contract should carry the MC-13 constants; MC-14 added four tools. Checked line by line in Part 5 |

### Baseline

- Deno 2.9.9 installed in the scratchpad, not the repository.
- `npm ci`; Playwright's Chromium is the container's.
- Postgres 16 in the container for the local replay (`supabase/tests/local/replay.sh`).

## Plan

- Part 1: migration `20270103120000_mc15_composed_line.sql` (`composed_line`, written, not applied); `src/lib/build/composedLine.ts` (read, words, `live: false` before the migration); `created_via.reuse` parsed in `provenance.ts`; `COMPOSED_LINE_COPY` and the line under the builder in `BuildView.tsx`; `viaConnector` replaced -> verified by: vitest for the module and the title block, `supabase/tests/mc15-composed-line.sql` on a local replay (a reader of a posted build sees the facts and nothing else, a draft and a hidden build are refused to others).
- Part 2: the words in `ConnectorGuide.tsx`, `DraftsView.tsx`, `DraftsPhone.tsx`, `draftsModel.ts`, `extract.ts` and the comments -> verified by: the tests that name them (`connectorGuide.test.tsx`, `DraftsView.behaviour.test.tsx`, `mcp/index.test.ts`) and a test that `src/` and `supabase/functions/` shown strings carry none of the old phrases.
- Part 3: remove `PipeAction`'s import and `filesStillPrivate`; the pre-MC-02 path as Part 3 decides -> verified by: `deno check`, `deno test`, vitest, tsc.
- Part 4: the walk: connect with the four switches; a raw send; a composed draft; the hub; Manage and Disconnect; the composer's source panel; the build line; a raw Claude Code session -> verified by: `npx playwright test e2e/connector/walk.spec.ts`, frames read as contact sheets beside the pictures.
- Part 5: the contract re-read and corrected; the full test list and the conformance suite -> verified by: Deno, vitest, tsc, eslint, the conformance run.

## After the work

### Done

- Part 1: the build page line under the byline, "Composed with Claude from 6 sessions in 6 tools · prompts quoted from their sessions", or "· n prompts rebuilt"; copy in `COMPOSED_LINE_COPY` (`BuildView.tsx`). Read through `public.composed_line` (new migration, written, not applied); with the migration absent the line is simply not shown. The reuse credit "From <build> by @<builder>" (MC-14's report, "as answered") is shown from `created_via.reuse`.
- Part 2: the old connector words replaced in the connector dialog, Drafts (desktop and phone), the extract prompt, `CONNECTOR_STATEMENT` and the comments; "source" for "import" on the waiting list and its errors. `src/test/mc15Words.test.ts` keeps them out.
- Part 3: `PipeAction`'s unused import and `filesStillPrivate` removed. Then, as answered, the pre-MC-02 begin, append and finish path removed from `mcp/index.ts` once its tests had moved: 72 tests ran on it; 69 now run against `Pipe`, an in-memory MC-02 in `index.test.ts`, and 3 are dropped on purpose. `design/audits/mc/mc-15-tests-moved.md` names every one, with what changed and why. Kept: the replay of parsed rows, `get_import_status`, `list_imports` and the expiry of old `assembling` rows, so an old import still waiting opens and claims. A database without MC-02's functions now refuses a send, changing nothing.
- As answered: the review says what is held back. `heldPiecesWarning` (`readers/pieces.ts`) adds one line headed by its count, "8 commands and plans aren't shown yet. They're kept with the session's source.", and "aren't included" when the source is not kept (MC-05 not applied). TR-05 and TR-06 replace it with tiles.
- As answered: `composed_line` follows the page's rules. The SQL test now has an admin reading a draft's and a hidden build's line and getting the four facts only.
- Part 4: the walk covers Connect with the four switches, the hub, a group, Manage, Disconnect, Drafts on a phone, the composed draft's panel with the rebuilt card, the build page line, and a raw Claude Code send read by the real reader from MC-11's fixture: in Sources, waiting for review, then its three steps with the files each edited.
- Part 5: the contract re-read against the code and corrected (tool table, annotations, limits and their constants, the build line, open questions).

### Differences from the prompt

- The series table says MC-15 writes no migration. It needs one: `composed_drafts` is readable by its owner only, so a visitor cannot read the line's numbers. `composed_line` returns four numbers and a name, nothing else.
- The line sits under the byline, as text; the reuse credit is text too, not a link (the stored credit holds a title and handle, not a route).
- The walk's rebuilt card stands on the last top-level prompt of the sample (it has no "step 9").
- "Commands and plan land inside their steps": until the TR series runs, `command` and `text` are not node types, so a raw send's 6 commands and 2 plans are held out of the proposal (`piece_kind_not_live`, 8) and kept in the source. The walk checks for the review's line instead ("8 commands and plans aren't shown yet. They're kept with the session's source."), in the proposal and on the screen, and the edited files inside their steps.
- `WaitingImports.tsx` and `ComposeNew.tsx` words were not in the prompt's list; they said "import" to the builder and now say "source".

### Questions

All three answered and done:

1. ~~Remove the pre-MC-02 path once its tests move?~~ Yes: removed; the tests moved (72 on the old path, not 188 as first asked: the file has 172 in all).
2. ~~Say on the review what is held back?~~ Yes, now: one line headed by its count.
3. ~~`composed_line` for an admin on a draft or hidden build?~~ Keep, never showing more than the page: the tool's name and counts.

None open.

### Dead code seen

- `monitor.ts`: the `stuck` outcome (an import left in `assembling`) and the mapping of `refused` to the status `open` belong to the removed path; MC-02 has no `assembling`, and a refused finish leaves the import `waiting_for_chunks`. Left as they are, to stay surgical; nothing reaches them now.
- `EXPIRABLE_STATUSES` in `mcp/index.ts` still lists `assembling`: kept on purpose, so old rows left there still expire.

### Migrations written

- `supabase/migrations/20270103120000_mc15_composed_line.sql`: not applied. Test: `supabase/tests/mc15-composed-line.sql`, 16 checks pass on a local replay.

### Checks run

- tsc (`tsconfig.app.json`): clean. ESLint on changed files: 0 errors.
- Vitest, whole suite: 15,295 passed, 25 failed in 19 files. None is a file this work touched; 18 match MC-14's list of files failing on main, and the 19th (`ux02.p2.test.tsx`) passes when run alone.
- Deno `mcp`, after the old path's removal: 324 passed, 2 failed; the same 2 fail on main at `96fde12` (the 401 header and discovery, from `@supabase/middleware` resolution). Before this work it was 326 passed: 3 tests dropped on purpose and 1 added (the held line through the real pipe, `pipe.test.ts`). Deno `_shared`: 173 passed (3 new in `readers/held.test.ts`), 1 failed ("MC-04: a label is accepted…"), failing on main too. `deno check` on every file in `mcp`: clean. `deno lint`: only the lint findings already there.
- Conformance (`@modelcontextprotocol/conformance@0.2.0`): baseline passed at 2025-11-25 and 2026-07-28.
- Postgres (local replay `mc15`): `supabase/tests/mc15-composed-line.sql`, 16 checks, all pass.
- Playwright: `e2e/connector/walk.spec.ts` 6 passed, with the held line asserted. `e2e/tier3/waiting-imports` and `import-destination`: 16 passed, 6 failed, the same 6 failing before this work (mobile layout and "posted" for "published").

### Pictures

Frames in `test-results/connector/` (01 to 08), read beside `design/reference/connector/pictures/`. 08 is the raw send's review, with the held line last in the warnings. 05 and 06 match their pictures; 05 lacks the picture's "Written by Claude" label and "Ask Claude about the gaps", which belong to earlier prompts.
