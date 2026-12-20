# MC-14 before: preparing help posts and replies

Branch `claude/brave-hypatia-fjxv3m` (the session's branch stands in for `mc-14-preparing-posts`). Written against main at `7fb30df` (MC-13 merged on top of the prompts' `0d1c38e1f`).

## Part 0: the gate

The prompt runs only after CM-06 and CM-09 have merged. Both are on main:

- CM-06: `36833cd` (plan), `98794f4` (one reply box), `bef512f` (walks), `9b76500` (its reply steps migration applied).
- CM-09: `008cf6f` (Your threads, waiting for a first reply, notification levels), `1730fb9` (its post follows migration applied).

So the prompt goes on past Part 0.

## Assumptions

| The prompt says | Found |
| --- | --- |
| `public.post_proposals`, owner-only, with kind (`help_post`, `reply`), target, body, piece references, attachments, `content_origin`, revision, status `needs_review`, expiry | Nothing of the name exists. New table in `20270102120000_mc14_post_proposals.sql`. Target is `space_id` for a help post and `thread_id` with an optional `reply_to_id` for a reply. The body is kept twice: the fields the tool sent (`fields`: problem, expected, observed, attempted) and the public text they make (`title`, `body`), so the review shows exactly what will be posted. Status is `needs_review`, then `posted` or `discarded`; the prompt names only the first, and a used-once post needs the second (research 03, 8.1: "A private proposal may have its own workflow state") |
| "Never visible to anyone else, never in feeds, never notifies" | Its own table, owner-only select, no grant to `anon`, no trigger. Nothing in `rc_notify`, the feeds or `openbuild_posts` reads it |
| `openbuilds_prepare_help_post(space_id, title, problem, expected?, observed?, attempted?, piece_refs, attachment_ids?, content_origin, idempotency_key)` | A help post is a root post of kind `ask_for_help` (`src/lib/openbuilds/postKind.ts`, CM-03). Its questions are `stuck` ("What are you trying to do, and where are you stuck?") and `tried` (`kinds.ts`). The public text is made the way the site's own window makes it (`bodyOf`): the problem, then expected and observed under the labels "What I expected" and "What happened", in the `stuck` answer; attempted is the `tried` answer under its label. A pure function in `mcp/proposals.ts` and its twin in the browser, tested against each other. No prose of the server's own: labels only |
| `openbuilds_prepare_reply(thread_id, reply_to_id?, body, ...)`, "only for a thread the builder names" | A thread is a root post (`openbuild_posts.parent_id IS NULL`). `reply_to_id`, when given, must be a post in that thread (`root_id = thread_id`). A thread that is hidden, removed, site-hidden, or not readable by the builder is refused with one answer. No search, no list of threads, no list of recipients |
| `piece_refs` | Mapped to what a post attaches today (`AttachmentInput` in `src/lib/openbuilds/attach.ts`): `{ build_id }`, `{ build_id, node_id }`, `{ build_id, session_key }`, `{ build_id, part_key }`. Each build must be the builder's own, or posted and not hidden; a node must belong to its build. The copy of a draft's step is made at Post by `attachmentPayload`, as every post makes it, so a draft is never made readable |
| `attachment_ids` | The only files a connected tool can send are MC-06's `draft_files` (`upload_files`). An attachment is one of the builder's own files in state `checked`, at most 5 (research 03, 11.2). At Post the browser copies it into post media (`uploadEntryMedia`) and attaches it as `media`; the draft keeps its own file |
| `openbuilds_list_notifications(after?, limit≤50, kinds?)`, `openbuilds_get_notification_context(id)`: read-only; listing never marks anything read | `public.notifications` (`recipient_id`, `notification_type`, `target_type`, `target_id`, `metadata`, `is_read`, `created_at`). Its select policy is the recipient's own; MC-01 refuses a connector every write, so nothing a connector token does can mark one read. The kinds are the stored types the site writes for posts and builds (CS-11, CM-05, CM-09). `after` is an opaque cursor bound to the account. Context for a `post` target is the post, its parent and the thread's title, read under the builder's own RLS, returned as community data (`wrapCommunity`, MC-13) and cut to `max_chars`. Other targets give metadata and a link only |
| "All need `proposals:write` (except the inbox)" | `TOOL_SWITCHES` gets the two prepare tools under `proposals:write` (Prepare posts and replies, off by default). The two inbox tools need no switch, as the prompt says. A question below |
| Part 3: `openbuilds_upload_files` keeps a draft's files in `draft-files` (`public.draft_files`, state `checked`); `refusePrivateFiles` in `src/lib/build/draftFiles.ts`, called by `publishBuild` and the composer's Post | As the prompt says: `publish.ts:128` and `useComposeBuild.ts:424` |
| "Moves each checked file into the build's own media when the builder posts (under the browser session), points the build's pieces at the moved copy, and removes the private copy" | `build_media` (`uploadMedia` in `src/lib/build/media.ts`, `node_id` per piece). Nothing records which piece a draft file belongs to: `draftOf` writes a File piece's name to `payload.title` (`_shared/format/draft.ts`, `NAME_PAYLOAD`). A moved file is attached to the File piece whose name is the file's name, when exactly one is; otherwise it is the build's, unplaced. The private row can only go through a function (the table has no delete grant): `release_draft_file` in the new migration. Then the object is removed with the owner's own storage policy. `refusePrivateFiles` keeps its name and its two callers, so `publish.ts` is not changed; it moves first and refuses only for what the move could not take, naming each. Before the migration, it refuses as today |
| The review shows "where it will appear, the full public text, attachments, and the label 'Mostly written with AI. Reviewed and posted by @name' preselected when `model_drafted`" | New page `/drafts/prepared/:id`, the `review_url` every prepare returns. Nothing posts on load. The label is a structured fact, not words in the body (research 03, 10.2): a `post_disclosures` row beside the post, read by the post page. A question below about the feed's cards |
| "Posting is bound to account, proposal, revision, target, attachments and label, used once; any edit is a new revision" | `post_from_proposal(id, revision, label, p)`: one transaction. It refuses a connected tool first, locks the proposal, answers the post it made before when it was already posted (a replay makes nothing new), refuses a stale revision, an expired or discarded proposal, and a payload whose title, body, parent, space or work differ from the revision. Then it calls `create_post` (SECURITY INVOKER, so every space and reply rule of the site still applies), marks the proposal posted and writes the disclosure. An edit goes through `revise_post_proposal` and makes revision n+1, so a Post bound to n is refused |
| "The CM series' `create_post` path does the posting under the browser session; MC-01 already refuses it to connector tokens" | `create_post` is SECURITY INVOKER and inserts into `openbuild_posts`, on which MC-01's restrictive insert policy refuses a connector token. `post_from_proposal` adds `refuse_connector()` first. The browser's `write()` in `posts.ts` keeps its check (`checkBeforeSending`) and calls `post_from_proposal` instead of `create_post` when a proposal is named |
| Migration: written, not applied | `20270102120000_mc14_post_proposals.sql`. Until it is applied the two prepare tools answer that preparing posts is not available yet, the review page says the same, Post on a build stops for private files as today, and the inbox works (it reads only what exists) |

### Baseline

- Deno 2.9.9 installed in the scratchpad, not the repository, for `supabase/functions/mcp/` and `_shared/`.
- Postgres 16 in the container for the local replay (`supabase/tests/local/replay.sh`).

## Plan

- Part 1: the migration: `post_proposals`, `post_disclosures`, `prepare_post_proposal`, `revise_post_proposal`, `discard_post_proposal`, `post_from_proposal` (with `claim_post_proposal` and `finish_post_proposal`), `release_draft_file` -> verified by: `supabase/tests/mc14-proposals.sql` on a local replay (owner-only, a connector cannot read another's, cannot revise, discard or post; the switch; limits; a replay returns the same proposal; an edit makes a new revision and a Post bound to the old one is refused; a second Post returns the same post; a hidden thread is refused; a file released only by its owner).
- Part 2: the tools: `supabase/functions/mcp/proposals.ts` (descriptions, inputs, the help post's public text, the cursor, notification kinds), four tools in `index.ts`, `TOOL_SWITCHES`, constants -> verified by: `supabase/functions/mcp/proposals.test.ts` and `index.test.ts` (tool list, annotations, the switch, a fake database: listing writes nothing, context never prepares).
- Part 3: the browser: `src/lib/openbuilds/proposals.ts` (read, revise, discard, post), the review page, the label on the post page, `refusePrivateFiles` moving files first -> verified by: vitest for the module, the page and `draftFiles`.
- Part 4: tests: replays don't duplicate; an edit invalidates the pending post; a connector token can't post by any route; a notification never creates a draft reply -> verified by: the SQL test, Deno, vitest, lint, tsc.

## After the work

### Done

- **Part 1**: `20270102120000_mc14_post_proposals.sql`, written and not applied.
  - `public.post_proposals`: owner-only select, MC-01's restrictive policies and block list, MC-09's switch trigger. No feed, notification or trigger reads it.
  - `public.post_disclosures`: the label, readable wherever the post is.
  - Functions: `prepare_post_proposal`, `revise_post_proposal`, `discard_post_proposal`, `post_from_proposal` (with `claim_post_proposal` and `finish_post_proposal`), `release_draft_file`.
  - `prepared_by` is the connected tool's registered name (`connector_tool_name`, MC-08), never a name from the request.
  - Section 7 lets the read log take two more kinds, `list_notifications` and `get_notification_context`, and replaces MC-08's `log_source_read` so an inbox read needs Prepare posts and replies, names no sources and no group, and counts in the same 60 reads an hour.
- **Part 2**: four connector tools in `supabase/functions/mcp/index.ts`, with their words in `mcp/proposals.ts` and limits in `constants.ts`.
  - `openbuilds_prepare_help_post` and `openbuilds_prepare_reply` need Prepare posts and replies (`TOOL_SWITCHES`). They remove secrets from every value before anything is kept. They return the review link and facts, never the words, and they never post.
  - A help post reads exactly like one written in the site's Ask for help form: `problem` is what you're trying to do, `expected` and `observed` together are where you're stuck (all three under the form's first label), and `attempted` is What have you tried?, which is never required. No other labels.
  - `openbuilds_list_notifications` and `openbuilds_get_notification_context` are read-only and need Prepare posts and replies too. Every read writes one row to the read log before anything is returned; a read the log refuses returns nothing. Listing marks nothing read. The cursor is bound to the account. Context comes back as community words in a fence, marked as source material, with a warning after it.
- **Part 3**, in the browser:
  - `/drafts/prepared/:id` (`src/pages/site/drafts/PreparedPostPage.tsx`) shows where the post will appear, the whole public text (editable), the work and files, and the label.
  - The label is ticked for `model_drafted`. A change must be saved as a new revision before Post. Nothing posts on load.
  - Post (`src/lib/openbuilds/proposals.ts`) copies the files into the post's media. It then goes through `posts.ts`'s one writer, so the CM-02 check runs, and calls `post_from_proposal`.
  - The post page draws "Mostly written with AI. Reviewed and posted by @name" under a labelled post or reply. Every feed card of a labelled post (Home, OpenBuilds, a space, Library, a profile) carries the short form, "Mostly written with AI", under its text; `readCardExtras` reads `post_disclosures` in the same round as the rest.
  - Drafts has one group, headed by its count ("2 posts to review"). Each row names the space or thread the post is for and when it expires, and opens the review. Only the builder sees it; it is in no feed and sends nothing. Before the migration there is no group (`PreparedGroup.tsx`, `listPreparedPosts`).
  - The Drafts hub names an inbox read as "Claude read your notifications" or "read a thread from your notifications" (Manage: "Notifications"), never as the group list.
  - `refusePrivateFiles` moves a build's checked draft files into its media first, then refuses only for files it could not move, naming them. A moved file goes to the File piece of the same name, when exactly one has it, and that piece's `payload.media_id` is pointed at the moved `build_media` row, so the posted build shows its name, size and Download. A refused piece write takes the copy back; a refused release puts the piece back as it was.
- **Part 4**: the four named tests.
  - Replays don't duplicate: SQL sections 2 and 6, and the Deno replay test.
  - An edit invalidates the pending post: SQL section 6. A Post bound to the old revision is refused with `BGREV`.
  - A connector token can't post by any route: SQL section 4 covers `create_post`, a direct insert, `post_from_proposal`, claim, finish, revise, discard, release, a direct proposal insert or update, and a direct label.
  - A notification never creates a draft reply: SQL section 10, and the Deno test that reading context never prepares.
- **The answers to MC-13's questions**, checked in this PR:
  - **Reports**: as answered. `build_is_served` keeps a build with an open report out of the connector's reads and exports only; nothing on the site reads it. `is_hidden` is out everywhere the gate reads. No change.
  - **Redacted**: as answered. `served_node_ids` leaves out tray pieces (no position), pieces whose event is hidden, and every child of either. Secret findings are already removed from the stored text. No change.
  - **Reading a draft's files in the browser**: nobody but the builder can. `build-media` is a private bucket, and its SELECT policy (`20260825140200`) reads a draft's objects for its builder only (and an admin, as with the draft's own rows); `draft-files` is the owner's (MC-06). MC-13's note that "anyone with a path" could read one was wrong. SQL section 12 now holds it: someone else and anyone signed out read none of a draft's files in either bucket, the builder reads both, and both buckets are private. No policy change was needed, and `build_media_is_served` was deliberately not put on the browser's read, because it would hide a reported build's pictures on the site.
  - **Search filters**: not changed. A question below.
  - **Credit** ("From <build> by @<builder>" on a reused piece): MC-15 Part 1, as answered. Not done here.

### Differences from the prompt

- The inbox sits behind Prepare posts and replies, and every read is logged, as answered. The prompt said it needs no switch.
- A help post's words are the Ask for help form's two answers, as answered. The prompt's first version added "What I expected" and "What happened"; they are gone.
- The label is ticked only for `model_drafted`, as the prompt says. For `mixed` it is offered unticked, with a line saying the tool said both wrote it.
- Status has `posted`, `discarded` and `expired` besides `needs_review`. Without them, Post could not be used only once.
- `space_id` and `thread_id` also take the site's address, and a space also takes its slug. No tool lists spaces or threads, and the builder names them as they see them.
- A help post's files are copied into post media at Post, and the draft keeps its own file. The move in Part 3 (private copy removed) is for a build's Post, as the prompt places it.
- **A moved file that a step made** keeps the reader's existing rule: it is kept, its piece points at it, and the build page shows its name and "Made in Step n" with no download (`readerSteps.ts`, "made by running the step"). Left as it is, as answered.
- The UI skill's 12 and 14 sizes are not used. `typeSize.test.ts` holds `src/pages/site` to 13, 15, 17, 20 and 31, and the code's rule wins. The page's loading and failed states go through `PageState`, as `pageStateRules.test.ts` requires.

### Questions

1. **Search filters, one field each.** The answer asks the registry to name the one field each filter reads, with no new columns. MC-13's `published_search` (merged) reads `models_used` for the model while building and `facets` for the model the app calls, tools and language: one field each already. The harness filter reads three: `facets` (`stack:ai-applications.<harness>`), `making.sessions[].client` and `making.sessions_meta.*.tool`. CL-04 (`20261231120000_cl04_facets_moved_values.sql`) moved the `stack:ai-applications.*` values to `stack:ai-applications-and-harnesses`, so the facet arm may no longer name a harness, and the sessions are the only place that does. Choosing the one field changes which builds a harness search finds, so it is left for you: should harness read the sessions (`making`), and should the registry live in `published.ts` beside `SETUP_COMPAT`, with a test that reads the SQL? It would be a `CREATE OR REPLACE` of MC-13's function in a later migration.
2. **Admins and a draft's files.** An admin can read a draft's `build-media` objects, as they can read its rows. Is that the exception you want, or should a draft's files be the builder's alone even to admins?

### Dead code seen

- `PipeAction`, imported and unused in `supabase/functions/mcp/index.ts` (seen in MC-13 too).
- `filesStillPrivate` in `src/lib/build/draftFiles.ts` is now used only by its test. Post uses the move.

### Migrations written

- `supabase/migrations/20270102120000_mc14_post_proposals.sql`. Not applied. Until it is:
  - the two prepare tools say preparing posts is not available yet, and write nothing;
  - the two inbox tools say reading notifications is not available yet, and read nothing, because the read log cannot take their reads;
  - the review page says the same, and Drafts shows no prepared posts;
  - Post on a build stops for private files, as before;
  - the post page and the feed cards show no labels.

### Checks run

- **SQL**: the migration was applied again to the local Postgres 16 replay after each change; every run was clean. `supabase/tests/mc14-proposals.sql` (12 sections, 65 checks): all pass. New since the first push: section 11 (an inbox read is refused with the switch off, logged with it on, counted in the same hour, names no sources, and does not open Read your Sources) and section 12 (a draft's files, above).
- **Deno** 2.9.9 (in the scratchpad, not the repository), on `supabase/functions/mcp/` and `supabase/functions/_shared/intake/`: 373 passed, 0 failed (MC-13's count was 352). New: the inbox needs the switch, says not available before the migration, logs every read and returns nothing when the log refuses; a help post's words are the form's two answers.
- `deno check supabase/functions/mcp/index.ts`: clean. `deno lint` on `index.ts`, `proposals.ts` and `switches.ts`: the three findings that were there before (`PipeAction` and two `require-await`).
- `npx tsc -p tsconfig.app.json --noEmit`: clean.
- `npx eslint` on every changed browser file: no errors. Three warnings (`react-refresh/only-export-components` in `PostCard.tsx` and `DraftsView.tsx`) were there before.
- **Vitest**, new or changed: `proposals.test.ts` (18), `PreparedPostPage.test.tsx` (8), `PreparedGroup.test.tsx` (2), `draftFiles.test.ts` (12), `hub.test.tsx` and `hub.test.ts` (the inbox reads), `PostCard.test.tsx` and `helpRequests.test.ts` (the card label), `postModel.test.ts`. All pass.
- **The whole suite** (`npx vitest run`): 15,194 passed, 24 failed in 18 files, 17 skipped. None of the 18 files is one this work touched. 17 are files that already failed on main at `7fb30df` (copy rules, words out, gallery, sitemap, storage list, notification switches, compose UI, the UX-10 migration, `readRpcs` on ten functions missing on main, and others). The 18th, `CoverStrip.test.tsx` ("previews the post with the real card"), passed in the first full run and now fails on main at `7fb30df` too, so it depends on something outside this work.

### Pictures

- None were taken. MC-14 names no walk or picture. The review page is covered by `PreparedPostPage.test.tsx`, and the Drafts group by `PreparedGroup.test.tsx`.
