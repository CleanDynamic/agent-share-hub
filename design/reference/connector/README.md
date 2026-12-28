# The connector: reference

What the MC series builds towards, the decisions behind it, and the sample data its pictures show.

## Pictures

Each proposed picture was drawn on the real page, in the dusk theme, at 1440 by 900 (scale 1.5), with the iht fixture build (`e2e/fixtures/map-visualiser`, `seedFor("iht")` and `draftSeed("iht")`). The scripts that drew them are in `source/`.

| File | Page | What it shows |
| --- | --- | --- |
| `01-today-drafts.png` | `/drafts` | Today: "1 draft", "0 sessions", "No connections" |
| `01-proposed-sources-hub.jpg` | `/drafts` | The hub: the draft list, builds found in sources, every source, connected tools, reads today, how long sources are kept |
| `02-proposed-source-group.jpg` | `/drafts` | One group open: its sources in time order, why they belong together, what's missing, Ask your AI, Compose here, Send raw to a draft |
| `03-proposed-manage-tool.jpg` | `/drafts` | Manage for one tool: its four switches, reads this week, what it sent, Disconnect |
| `04-today-connect.png` | `/connect` | Today |
| `04-proposed-connect.jpg` | `/connect` | The four switches under Add the connector, Ask your AI with three things to say, Coding tools: add the plugin |
| `05-today-composer.png` | `/compose/:id` | Today |
| `05-proposed-composed-draft.jpg` | `/compose/:id` | The right panel for a composed draft: who composed it, values by source, gaps, a rebuilt prompt, the secrets check; text the AI wrote tagged where it sits |
| `06-today-build.png` | `/b2/:slug` | Today |
| `06-proposed-build-line.jpg` | `/b2/:slug` | One line under the builder: "Composed with Claude from 6 sessions in 6 tools · prompts quoted from their sessions" |

The pictures are the target for layout, order and words. Where a value in them differs from a site token, the token wins. The overlays used inline styles with the site's CSS variables; the real components use the site's parts.

## Decisions

1. **Raw, composed, or both.** Every send is one of the three. The builder chooses with a phrase ("send this raw", "put this on OpenBuilds"). Composed drafts carry links to their raw sources.
2. **The connector edits only its builder's drafts.** It writes drafts through constrained database functions that create or change unpublished builds owned by the caller. It never publishes, never edits a published build, and never writes anyone else's anything. This replaces the old rule "no writes to builds from the edge function".
3. **One click from posted.** A composed draft arrives complete. Post stays a browser action, bound to the exact revision shown.
4. **The format is a public contract.** `openbuilds-build` is versioned from v1. The server accepts the current and previous major versions.
5. **Sources are kept until the builder deletes them.** Raw bytes are deleted after 7 days. The copy with secrets removed is kept, with its retention shown on the page.
6. **Reading Sources is its own permission,** off by default, turned on per tool. Every read is logged and shown.
7. **Two packages.** A listed connector for every client, with careful wording. An OpenBuilds plugin for coding tools, which reads local session logs and repos.
8. **Grouping is suggested, never imposed.** The server groups sources by metadata only (repo, folder, shared file hashes, times, project names) and shows why. The builder can split or merge.
9. **The model narrates; the server supplies facts.** The server returns exact source text, ids, links, counts and checks. It never summarises or writes prose of its own.

## Words

| Word | Means |
| --- | --- |
| Source | Anything sent in: a session, an export, a file, a bundle. Lives in the hub on Drafts |
| Raw | Unchanged from the tool that made it, apart from secrets removed |
| Compose | What an AI does to write a draft from sources |
| Composed draft | A draft written by an AI, linked to its sources, waiting for the builder to post |
| Connected tool | A harness or chat app the builder has connected. Never "app" for a harness |
| Group | Sources the hub thinks belong to one build, with the reasons |
| Rebuilt | A prompt the AI wrote from memory because no source held it |
| Gap | Something the sources don't record, listed as such |

## The build format, outline

`openbuilds-build` v1 is JSON, described by JSON Schema 2020-12 in `supabase/functions/_shared/format/` (MC-04). Outline:

```
{
  "format": "openbuilds-build", "version": 1,
  "title", "description", "made_for", "result": { "summary", "url", "kind", "files": [fileRef] },
  "parts": [ { "key", "name", "sessions": [sessionKey] } ],
  "sessions": [ {
      "key", "harness", "model", "effort", "date", "cost", "tokens",
      "setup": [ { "kind": "skill|instruction|agent|mcp|hook|repository", "name", "state": "configured|loaded|called|unknown", "content"? } ],
      "steps": [ {
          "key", "kind": "prompt|code_prompt|manual|check",
          "text", "model"?,
          "pieces": [ { "key", "kind", "role": "sent|came_back", "order"?, ... } ],   // the tile rule: what the step sent or made, inside it
          "events": [ { "kind": "milestone|breakage|deploy|note", "text" } ]
      } ]
  } ],
  "links": [ { "from": pieceKey, "to": pieceKey } ],
  "classification": { "built": [], "method": [], "autonomy"?, "stack": [] },
  "gaps": [ { "where": pieceKey?, "text" } ]
}
```

Every value that holds content is an object `{ "value", "source", "source_ref"? }`, where `source` is one of `quoted`, `read_from_file`, `from_conversation`, `ai_written`, `rebuilt`, and `source_ref` points at a record in a source: `{ source_id, entry, record_id?, json_pointer?, byte_range? }`. Pieces use the kinds in `src/lib/build/tileSections.ts` and their section keys, plus the tile rule's `command`, `text` (Plan) and a File's `workflow` (`design/reference/tile-rule/README.md`). An input is a link to a piece by key, never a copy. A Check lists its commands in `tried_with`.

## Tools when the series is done

| Group | Tools |
| --- | --- |
| Format | `get_build_format`, `check_build` |
| Raw sends | `whoami`, `list_drafts`, `begin_import`, `append_chunk`, `finish_import`, `get_import_status`, `list_imports`, `upload_files` |
| Composed drafts | `create_draft`, `update_draft`, `preview_draft` |
| Sources hub | `list_my_work`, `list_sources`, `get_source`, `group_sources` |
| Public reading | `search`, `get_build`, `get_piece`, `get_setup`, `export_reuse` |
| Preparation | `prepare_help_post`, `prepare_reply`, `list_notifications`, `get_notification_context` |

All prefixed `openbuilds_`. Ready-made prompts: Find builds in my work, Compose a build, Curate my sessions, Improve my draft, Send this raw.

Never built: publish, post, accept a suggestion, set Answered, bulk send, install, run, a generic action tool.

## Permissions

| Switch on Connect and Manage | Scope | Default |
| --- | --- | --- |
| Send to your Sources | `sources:write` | On |
| Compose drafts | `drafts:write` | On |
| Read your Sources | `sources:read` | Off |
| Prepare posts and replies | `proposals:write` | Off |

Public reading (`builds:read`) needs no switch: it reads only what anyone can see.

## Limits, starting values

| Limit | Value |
| --- | --- |
| Raw sends per day | 20 (today's `MAX_IMPORTS_PER_DAY`) |
| Open raw sends | 5 |
| Composed drafts per day | 10 |
| Composed document size | 400,000 characters |
| Files per draft | 20, 20 MiB each |
| Reads of Sources per hour, per tool | 60 |
| Page size for lists | 20, at most 50 |
| Units in a breakdown (RE-02) | 5,000 |
| Details in a breakdown | 5,000 |
| Questions in a breakdown | 200 |
| Breakdowns in progress | 5 |
| Findings in one call | 200 |
| How long a pass is lent | 30 minutes |

## Retention

| Data | Kept |
| --- | --- |
| Raw chunks and raw files | 7 days, or until processed and the redacted copy is stored |
| Redacted source | Until the builder deletes it |
| Composed draft | As any draft |
| Read log | 90 days |
| Breakdown (RE-02) | Until the builder deletes it, or 90 days after it was last worked on. The page says the date |

## Sample data the pictures show

- Draft: Inheritance tax desk calculator, 6 sessions.
- Groups: Inheritance tax calculator (Claude Code 3, Cursor 1, ChatGPT export 1; same repo iht-desk, 4 files in common); Invoices to Sheets (n8n workflow 1, Claude 2; invoices.pdf in all three); Dance studio bookings (Lovable code 1, Cursor 1).
- Sources (14, 7 shown): Build the IHT calculator engine; Fix the residence band taper; Gift timeline chart; Rules research, 2026/27 bands; Invoice fields to extract; Invoices to Sheets.json; Add dark mode.
- Connected tools: Claude Code, Claude, Cursor, Codex.
- Reads: Claude read 3 sources at 14:02; Claude Code read 1 source at 11:40.
- Composed draft: 48 values (31 quoted, 9 read from files, 7 written by Claude, 1 rebuilt), 2 gaps, step 9 rebuilt.

## The tile series

Command, Plan (a Text output) and Workflow (a File) are defined in `design/reference/tile-rule/README.md` and drawn by the TR series. Under its rule none of them is a step: each sits inside the step that sent or made it. The Dead end state waits for its own report.
