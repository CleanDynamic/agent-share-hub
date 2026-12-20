# MC-13 before: reading published work

Branch `claude/sharp-gauss-8hyjxo` (the session's branch stands in for `mc-13-reading`). Written against main at `12d4f8d` (MC-12 merged on top of the prompts' `0d1c38e1f`).

## Assumptions

| The prompt says | Found |
| --- | --- |
| A build is "posted" | `builds.status IN ('published', 'gallery')`, as MC-08's `list_my_work` reads posted builds. `draft` is never served |
| "Not hidden" | `builds.is_hidden` (RC-P17b). Its restrictive policy still lets the creator and admins read a hidden build, so the gate cannot be RLS alone: it reads the column itself, whoever asks |
| "Not under report quarantine" | There is no quarantine column. Reports are `content_reports (target_type, target_id, status)`; `status = 'open'` is an unresolved report. Took the strict reading the prompt states: a build with any open report on it (`target_type = 'build'`) is not served until an admin resolves it. Research 04, section 8, warns this lets a false report take a build out of reach; a question below |
| "Not redacted" | Nothing on a posted build is called redacted. What the site keeps off the public record is: a node in the tray (`position IS NULL`, `nodes.ts`), and an event the builder hid (`build_events.visibility = 'hidden'`, which `getEvents` and `portable.ts` drop). The gate treats both as not served, and a node whose own event is hidden, or any of whose ancestors is in the tray or hidden, likewise: a public parent never makes a private child readable, and a private parent hides its children |
| "The piece belongs to it" | A piece is a `build_nodes` row (`build_id`). Its id is the stable reference; "3.2" display numbers are not used as references (research 04, 3.1) |
| `piece_is_served(build_id, piece_id)`, "used by every read below and by file downloads" | `SECURITY DEFINER`, `search_path = ''`, returns only a boolean, so it reads the columns whatever the caller's RLS lets them see. Every read function in the migration calls it (or `build_is_served`) inside the database, so a read the server forgets to check is still refused. File bytes: the connector returns file metadata only (research 04, 3.4), and a restrictive policy on `build-media` objects stops a **connector token** reading an object whose build is not served (its own builds excepted). The browser's own reads of `build-media` are unchanged (out of this prompt; listed under Questions) |
| `openbuilds_search`: Postgres full-text over published titles, descriptions and piece text | Builds: `title` and `outcome` (the build's description line). Pieces: `title`, `note` and every string inside `payload`. Two expression GIN indexes, `english` configuration. `websearch_to_tsquery`, so the caller writes words, never operators (research 04, 4.1). Ordered by when the build was posted, newest first, then id: no score is computed for the caller or returned |
| Registry filters: harness, model while building, model the app calls, tools, language | No column is named for each. Mapped to what is stored: harness -> a session's `client` in `builds.making` or the facet `stack:ai-applications.<id>`; model while building -> `builds.models_used` (normalised names, as written); model the app calls -> the facet `stack:models.<id>`; tools -> the facet `stack:<id>`; language -> the facet `language:<id>`. Facets are CL-04's `<list>:<id>` keys. Several values in one filter are an OR; filters together are an AND; nothing is relaxed when a search finds nothing |
| Search returns "stable references and which fields matched. No score" | Each match: kind, the build's id, the piece's id (for a piece), title, build title, the creator's handle, the link, a short excerpt (`ts_headline`, at most 240 characters, title or note first), `match_fields`, and licence status. The cursor is `<offset>.<8 hex of the query's hash>`, so a cursor from another query is refused rather than paged into the wrong list |
| `openbuilds_get_build(build, section, cursor?)`: overview and an outline of up to 50 nodes a page | `build` is the uuid or the build's address on the site (`/b2/<slug>` or `/b/<slug>`). Overview: title, outcome, what it was made for and with, the result's link, sessions (key, title, tool), counts, licence status, the creator's handle. Outline: served nodes in tree order (parents before children, by position), each with id, parent, type, title and child count. 20 a page by default, at most 50 |
| `openbuilds_get_piece(piece, view, start_offset?, max_chars≤24000)` | Views `content`, `facts`, `inputs_outputs`, `children`. Content is one field of the payload (`text`, `code`, `content`, `template`, `prompt`, `body`, first present, or `content_field` when it names a string field), exact, cut into pages by UTF-16 offset never inside a surrogate pair (MC-08's `cutPage`), with the SHA-256 of the whole field on every page. Inputs are `payload.uses` that are served; the rest are counted as unavailable, never named. Outputs are served pieces that use this one. Children are served children. Files: metadata only |
| `openbuilds_get_setup(session, target_harness?)`: setup items with state; comparison statuses from a versioned registry; credential names only | A session is `<build id>:<session key>`, as `get_build` lists it. Setup items are top-level nodes with `payload.setup = { session, kind }` (`setup.ts`). State: `payload.setup.state` when it is one of `configured`, `loaded`, `called`, else `unknown`. Credentials: the names of a server's `env` and `headers` keys (stored as `${NAME}` placeholders), never values. Comparison: `SETUP_COMPAT` in `supabase/functions/mcp/published.ts`, version `2026-12-18`, from research 04, 1.2; a pair the research does not settle stays `unknown` |
| `openbuilds_export_reuse(selection, format)`: content, original and rendered prompt, substitutions, dependencies, an `openbuilds-reuse` v1 manifest with build, piece, creator, link, licence status and content hash. Never inside the prompt text | Selection: up to 10 piece ids. Variables are `{name}` as `tileExtras.ts` writes them; substitution is plain text replacement, an unknown name is refused, a value with a secret in it is refused. Dependencies: the pieces each selected piece uses, listed with included or not; never fetched. The manifest is a separate field and a separate block in the text, never inside a prompt. `revision` is the build's `updated_at` (no stored revisions yet, per the series README's Out of scope) |
| "All read-only, `openWorldHint: false`" | `readOnly` annotations, as MC-08. No switch: public reading needs none (contract, Permissions). Not logged: the read log is for the builder's own Sources |
| "Community text is returned as quoted data and never feeds descriptions or prompts" | The same wrapper as MC-08 with `content_origin: "community"` and an OpenBuilds-written warning; descriptions are constants |
| "Hooks, scripts and server launchers are returned as text and never offered for install" | A setup item that is a hook, server, workflow or plugin carries `executable: true` and a fixed warning; no reply says "install" or names a command to run |
| Part 3: "When a copied piece comes back through an import, the reader recognises the manifest and the review asks the builder to confirm what changed" | A pure `findReuseManifests(text)` in `_shared/intake/reuse.ts`, run by `route()` for every reader, puts `reuse` on the proposal: ids, title, handle, hash and time of export only. The review (`IntakeProposal.tsx`) shows each credit and asks "Used as it was" or "I changed it"; the answer is stored on `builds.created_via.reuse` at claim, through `nextCreatedVia`. `materialiseProposal` is not touched |
| Migration: written, not applied (search index and the gate function) | `20270101120000_mc13_reading_published_work.sql`. Until it is applied every public reading tool says reading published work is not available yet (`publishedLive` asks for the gate function) |

### Baseline

- Deno (2.9.9, installed in the scratchpad, not the repository), `supabase/functions/mcp/`: 291 passed, 0 failed.
- `supabase/tests/local/replay.sh` on Postgres 16 replays; the files that do not apply are the historical ones listed by MC-08.

## Plan

- Part 1: the gate: `build_is_served`, `piece_is_served`, the read functions that call it, the `build-media` policy for connector tokens -> verified by: `supabase/tests/mc13-published.sql` (draft, hidden, reported, tray and hidden-event pieces refused; a private parent hides its child; a hidden build's own creator still refused through the gate).
- Part 2: the tools: `supabase/functions/mcp/published.ts` (descriptions, errors, the wrapper, the setup registry, rendering, the manifest), five tools in `index.ts`, constants -> verified by: `supabase/functions/mcp/published.test.ts`.
- Part 3: credit: `_shared/intake/reuse.ts`, `route()` puts `reuse` on the proposal, the review asks, `created_via.reuse` -> verified by: `supabase/functions/_shared/intake/reuse.test.ts`, vitest for `nextCreatedVia`.
- Part 4: tests: the prompt's three, plus a hostile title and prompt in every reply only inside the wrapper -> verified by: Deno, the SQL test, vitest, lint, tsc.

## After the work

### Done

- **One gate** (`20270101120000_mc13_reading_published_work.sql`): `build_is_served` (posted, not hidden, no open report), `served_node_ids` (placed pieces whose event is not hidden, and the same for every ancestor), `piece_is_served(build_id, piece_id)`. All `SECURITY DEFINER` with `search_path = ''`, so the answer is the same whoever asks, a hidden build's own builder included. A private parent hides its children.
- **The reads behind it**, each calling the gate inside the database: `published_search`, `published_build` (overview and an outline page of at most 50), `published_piece` (exact payload without `uses`, served inputs only and the rest counted, outputs, children, file metadata), `published_setup`. Two expression GIN indexes for search, `websearch_to_tsquery('english')`, ordered by when the build was posted and then by id. No score anywhere.
- **Downloads**: a restrictive policy on `build-media` objects stops a connector token reading an object whose build is not served (its builder's own excepted).
- **Five tools** (`supabase/functions/mcp/published.ts`, registered in `index.ts`): `openbuilds_search`, `openbuilds_get_build`, `openbuilds_get_piece`, `openbuilds_get_setup`, `openbuilds_export_reuse`. All read-only with `openWorldHint: false`, an `outputSchema`, `structuredContent` and a result size limit. They need no switch and write no read log. A draft, a hidden build, a reported build and a build that does not exist all get the same one answer. Community text comes back inside the `content_origin: "community"` wrapper, beside a warning written by OpenBuilds. Long code is cut into pages at UTF-16 offsets, never inside a surrogate pair, with the hash of the whole field on every page. Setup items that can run (hooks, servers, workflows, plugins) come back as text with a warning; nothing offers to install them. Credentials are given by name only. The comparison registry `SETUP_COMPAT` (version 2026-12-18) says `unknown` where the research does not settle a pair.
- **The export** keeps the original prompt exact. It fills `{name}` variables by plain replacement beside the original, and refuses an unknown variable or a value that holds a secret. It lists dependencies and never fetches them. It carries the `openbuilds-reuse` v1 manifest (build, revision, piece, builder's handle, link, licence status, content hash, export time) as its own field and its own block, never inside a prompt.
- **Credit on re-import** (`_shared/intake/reuse.ts`):
  - `routeImport` runs `findReuseManifests` on every send, whatever reader read it. That covers both finish paths. It also finds a manifest kept inside a JSON string, as in a chat export.
  - Each credit is checked for its shape: uuid ids, a 64 hex hash, an `https` link, a plain handle. A bad one is dropped. Duplicates are removed by piece and hash. At most 50 credits are kept.
  - The proposal carries them as `reuse`.
  - The review (`IntakeProposal.tsx`, through `reuseCredit.ts`) names each piece, its build and its builder as text. It asks "Used as it was" or "I changed it", and the confirm waits for every answer (`ComposeNew.tsx`).
  - `claimImport` passes the answers to `recordCreatedVia`. `nextCreatedVia` appends them to `builds.created_via.reuse`, once per piece and hash, and keeps every other key.
  - `materialiseProposal` and `intake.ts` are not touched.

### Differences from the prompt

- Branch `claude/sharp-gauss-8hyjxo`, not `mc-13-reading`.
- **Quarantine and redaction have no columns.** Quarantine is read as any open report on the build. Redacted is read as a piece in the tray, or a piece whose event is hidden, or whose ancestor is either. See the Assumptions table.
- **Revision is `updated_at`.** There are no stored revisions yet, so the manifest's `build_revision` and the cursor binding use the build's `updated_at`.
- **Files are metadata only.** `get_piece` lists a piece's files (name, kind, size); bytes are guarded at the storage policy, not served by a tool.
- **Search filters** map to what is stored, as the Assumptions table says. Several values in one filter are an OR, and filters together are an AND.
- **Credit answers are two**, "Used as it was" and "I changed it", rather than a free-text account of what changed: the builder's own account of a change belongs to the build, and a free-text field here would be one more place for imported text to travel. The export's own `adaptation.status` (`unchanged` or `variables_filled`) is not trusted on the way back; the builder says.
- **A slug lookup reads `builds` directly** (`select id where slug = ...`) before calling the gated functions; it returns an id only and every read that follows goes through the gate.

### Questions

- A build with any open report is out of reach until an admin resolves it. Research 04, section 8, warns that this lets a false report hide a build. Should reports quarantine only after a second report, or after an admin looks?
- Is "redacted" right as tray pieces and hidden events? If a separate redaction flag is planned, the gate's `served_node_ids` is the one place to add it.
- The browser's own public read of `build-media` is unchanged: anyone with a path can still read an object of a draft through the browser's policy. Should that policy also call `build_media_is_served`?
- The filter mapping (harness, model while building, model the app calls, tools, language) is read from `making`, `models_used` and CL-04 facets. Should the registry name a column for each?
- Should the build page show `created_via.reuse` ("Uses a piece from ... by @mel")? It is stored and shown nowhere yet.
- The constants table in the contract (`SKILL.md`) still lists only the original constants. The ten MC-13 constants are in `constants.ts`. Should the contract carry them too?

### Dead code seen

- `PipeAction` in `supabase/functions/mcp/index.ts:294` is imported and never used (deno lint, before this change).

### Migrations written

- `supabase/migrations/20270101120000_mc13_reading_published_work.sql`: the gate functions, the read functions, `build_licence_status`, two search indexes, `build_media_is_served` and the restrictive `build-media` policy for connector tokens. Written, not applied. Until it is applied, every public reading tool says reading published work is not available yet.

### Checks run

- **SQL**: the migration was applied to a local Postgres 16 replay twice. The second run changed nothing.
- **SQL**: `supabase/tests/mc13-published.sql` (7 sections, 33 checks): all pass. Draft, hidden and reported builds, tray pieces, hidden-event pieces and their children are refused by the gate, search, outline, piece, setup and download. A hidden build's own builder is refused through the gate. A hostile title comes back as data.
- **Deno** 2.9.9 (installed in the scratchpad, not the repository), on `supabase/functions/mcp/` and `supabase/functions/_shared/intake/`: 352 passed, 0 failed. The baseline was 291 on `mcp/` alone. New tests:
  - `published.test.ts`: 15 tests.
  - `reuse.test.ts`: 8 tests.
  - A `routeImport` test in `index.test.ts`.
  - The export's own manifest is read back by `findReuseManifests`.
- `deno check supabase/functions/mcp/index.ts`: clean.
- `deno lint` on `mcp/index.ts` and `reuse.ts`: the three findings that were there before (`PipeAction` and two `require-await`). Nothing new.
- `npx tsc -p tsconfig.app.json --noEmit`: clean.
- `npx eslint` on every changed browser file: clean.
- **Vitest**:
  - New tests: `IntakeProposal.mc13.test.tsx`, plus additions to `provenance.test.ts` and `imports.test.ts`. They pass.
  - `connectorTools.test.ts` now names 22 tools and passes.
  - Whole suite (`npx vitest run`): 23 failed, 15,157 passed. The same 23 fail on main at `12d4f8d`, run on a worktree of it: copy rules, words out, gallery, sitemap, compose UI, UX-10 migration and others. None of them is touched here.

### Pictures

- None. The one page change is a short section in the import review, which is covered by `IntakeProposal.mc13.test.tsx`.
