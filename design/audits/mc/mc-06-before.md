# MC-06 before: composed drafts

Branch `claude/nifty-sagan-q0l7ij` (the session's branch stands in for `mc-06-composed-drafts`). Written against main at `5ff35ae` (MC-05 merged on top of the prompts' `0d1c38e1f`).

## How a draft is written today

| Step | Where | Runs in |
| --- | --- | --- |
| `createBuild(input)` inserts one `builds` row: `creator_id` from the session, a slug, `title`, `outcome`, `shape`, `status: 'draft'`, `made_for`, `made_with` | `src/lib/build/builds.ts` | browser only, through the caller's RLS |
| `materialiseProposal` turns a reader's proposal into `build_events` and `build_nodes`, all in the tray (`position NULL`) | `src/lib/build/intake.ts` | browser only |
| `addSessionToBuild` / `attachSession` ties an import to a build: one `build_sessions` row (`session_key` the import id) and `making.sessions_meta[key]` | `src/lib/build/addSession.ts`, `sessions.ts` | browser only |
| The composer writes every node it draws through `upsertNode` and friends: a step is a top-level node with `payload.session`; a piece sent with it is nested (`parent_id`, `position`); a piece it made is top level with `payload.made_by` (SW-02, SW-04); an input is `payload.uses: [{ kind: "output" \| "file" \| "tool", node_id }]`; a setup item is top level with `payload.setup = { session, kind }` (CA-04) | `src/lib/build/graph.ts`, `nodes.ts`, `setup.ts` | browser only |
| A session made in the composer is `build_sessions.session_key = 'typed-<uuid>'` with no import, and `making = { workstreams, session_order, sessions_meta, part_labels, sessions: [] }` | `graph.ts`, `making.ts` | browser only |

Every one of these runs in the browser with the builder's session. A connector token cannot do any of them: MC-01's restrictive policies refuse its `INSERT`, `UPDATE` and `DELETE` on every table with row level security. So a composed draft needs its own route: a constrained `SECURITY DEFINER` function.

## Assumptions

| The prompt says | Found |
| --- | --- |
| `create_composed_draft(doc jsonb)` "writes parts, sessions, steps, the pieces inside each step … using the same payload keys the composer writes" | The format's field keys are **section keys** (`tileSections.ts`), not payload keys: a dataset's `structure` is `payload.columns`, a prompt's `response` is `payload.reply`, a file's name is `payload.title`, an agent's `instructions` is `payload.system_prompt`, a manual step's `where` is `payload.tool`. Mapping them in plpgsql would be a second copy of the site's vocabulary nobody could test. **Decision:** the mapping is a pure TypeScript module, `_shared/format/draft.ts` (`draftOf`), tested in Deno and vitest; the database function takes its output (the rows, keyed by the document's own keys) and is the part that enforces: owner, draft, node types, sizes, limits, links within the draft, never a published field. Listed as a difference |
| "refuses unless `checkBuild` passed (the edge function passes the result)" | The function cannot run `checkBuild` (TypeScript). It refuses unless the passed result says no errors, and re-checks for itself what it relies on: format and version, keys unique, every parent, maker and link naming a node of this draft, node types in the registry |
| "creates a build with status draft owned by `auth.uid()` … It cannot set published fields" | The function writes `status 'draft'`, `published_at NULL`, `creator_id auth.uid()` itself; nothing in its argument reaches those columns |
| "stores each value's source and `source_ref`" | No column holds a per-value source. Each node's `source_ref` (jsonb, today the reader's `{ source, session_id, index }`) gets `{ composed: { key, values: { <payload key>: { source, ref? } }, sha } }`; the header's values (title, description, made for, result) go on the new `composed_drafts` row |
| `connector_blocked()` | MC-01, applied (`drizzle/migrations/0086`). Both functions call it first |
| MC-01's loop puts `refuse_connector()` first in every `SECURITY DEFINER` function that writes, and "can be run again" | Running it again would break composed drafts. The loop skips a body that already names `refuse_connector`, so both functions carry a comment that names it and says why it is not called |
| Tables created after MC-01 "get none of this" | The new tables get the three MC-01 policies and the block-list policy by hand, as MC-05 did |
| Command and Text pieces | The `command` and `text` node types are not in the registry (TR not run: `node_types` has neither). The function writes a piece of a kind the registry lacks as **not stored** and returns it in `skipped`; the reply says so. Once TR applies the rows, the same document stores them |
| Setup kinds | Format `instruction`, `skill`, `mcp`, `hook` map to the composer's `instructions` (File), `skill` (File), `server` (Tool), `rule` (Code). `agent` and `repository` have no setup kind: skipped and named |
| `source_ids` | Ids of `import_sources` (MC-05, written, not applied). The function keeps only ids that are the caller's own, undeleted sources. MC-06 is applied after MC-05 |
| "Limits from the reference README" | Composed drafts per day 10 (counted in the database, midnight UTC, as imports are); document 400,000 characters (`MAX_COMPOSED_CHARS`); files per draft 20, 20 MiB each |
| `drafts:write` scope (MC-09 sets it) | No scope exists on a token today. The tools refuse when a token carries the series' scopes (`sources:`, `drafts:`, `proposals:`) without `drafts:write`; a token that carries none of them predates MC-09 and keeps the default, which is On. A question |
| `upload_files` "narrow, expiring upload targets" | A connector token may write storage only in the `imports` bucket (MC-01). The migration adds a private `draft-files` bucket (20 MiB a file), adds it to the connector's storage exception, and a `draft_files` table of what was declared (name, type, size, hash). Targets are signed upload URLs to `{user}/{draft}/{sha256}`. The bytes are checked when `upload_files` is called again for the same file: size and hash, and a mismatch is removed. Nothing is in a public bucket. Moving a checked file into the build's media when the builder posts is the browser's post path, which this prompt does not change: a question |
| The composer's right panel "where 'Select a step to see its details' shows" | `DetailsPanel` in `src/pages/site/compose/SandboxPage.tsx` (`renderDetails`, `selection`), empty state `DETAILS_COPY.empty` |
| "Text with `ai_written` is tagged where it sits" | Tagged in the Details panel of the selected tile ("Written by Claude" above it) when the node's main value was `ai_written`. The post's description on the canvas is the post doc's, not a node: a question |
| "Ask Claude about the gaps" (in the picture) | Not in the prompt's list; left out |

## Plan

- Part 1: `_shared/format/draft.ts` (`draftOf`, `redactDocument`, `patchesOf`); migration `20261227120000_mc06_composed_drafts.sql` (`composed_drafts`, `draft_files`, the `draft-files` bucket, `create_composed_draft`, `update_composed_draft`, `settle_composed_rebuilt`, `declare_draft_file`, `check_draft_file`) -> verified by: `_shared/format/draft.test.ts` (Deno, the iht example), `supabase/tests/mc06-composed-drafts.sql` on a local replay.
- Part 2: `openbuilds_create_draft`, `openbuilds_update_draft`, `openbuilds_preview_draft`, `openbuilds_upload_files` in `mcp/index.ts`, with `mcp/compose.ts`; the compose prompts hand over through `create_draft` -> verified by: `mcp/compose.test.ts` (fake database), `mcp/index.test.ts` (tool list, annotations, descriptions).
- Part 3: `src/lib/build/composedDraft.ts`, `src/pages/site/compose/ComposedPanel.tsx` (`COMPOSED_COPY`), shown in place of the empty Details; "Written by …" on an `ai_written` tile -> verified by: vitest.
- Part 4: the tests the prompt lists -> verified by: the SQL test (draft opens with the same steps and pieces inside their step, a connector cannot publish it, a stale revision changes nothing, a rebuilt prompt flagged), `compose.test.ts` (a fake key in any value never reaches a database argument).
