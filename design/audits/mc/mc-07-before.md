# MC-07 before: the hub on Drafts

Branch `claude/nifty-bohr-3dnhej` (the session's branch stands in for `mc-07-hub`). Written against main at `52bda25` (MC-06 merged on top of the prompts' `0d1c38e1f`).

## Where the authorised clients live

Supabase's OAuth 2.1 server keeps each user's consents itself (`auth.oauth_consents`, `auth.oauth_clients`; not readable by an invoker function). The site already lists and revokes them **with the user's own session**: `src/lib/settings/apps.ts` (UX-15 P7) calls `supabase.auth.oauth.listGrants()` and `revokeGrant({ clientId })`, and since MC-01 `revokeApp` writes `block_connector` first. The grant carries `client.id`, `client.name`, `scopes` and `granted_at`.

**So no `connector_clients` table.** Connected tools are `listApps()`. What each tool sent is joined on `client_id`, which MC-05 stores on `import_sources` and MC-06 on `composed_drafts`, both from the verified token.

## The page as it stands

- `DraftsPage.tsx`: the container. Reads drafts, first prompts, topics, empty drafts, MC-05's `listSources` (latest 4), and the library sessions (`useLibrarySessions`). Writes: `attachSession`, `removeEmptyDrafts`, `deleteSource`.
- `DraftsView.tsx`: pure. Desktop: main column is the drafts panel (head, start row, rows); side panel is Sources (MC-05, when live), Sessions (draggable rows with a + menu) and Connections ("Last import 10 Oct", Connect a tool). Below 768 it hands everything to `DraftsPhone`.
- `DraftsFrame.tsx`: `DraftsLayout` (two panels from 761, side 340/300), `DraftsHead`, `StartRow`, `SideSection`, `SideHead`, `RowSkeletons`, `TextButton`, `ControlButton`, `useDropTarget`.
- `DraftsPhone.tsx`: phone: tabs and pills over the drafts, then Sessions and Connections as `SectionFact` sections.
- `draftsModel.ts`: the words as pure functions (`draftsMeta`, `sourcesMeta`, `sourceArrived`, `sourceLabel`, `connectedTools` from the sessions' `client`).

## Assumptions

| The prompt says | Found |
| --- | --- |
| "Record where Supabase's OAuth server keeps each user's authorised clients, and whether the site can list and revoke them with the user's own session" | It can: `listApps()` / `revokeApp()` (above). No `connector_clients` row |
| Main column: drafts, "N builds found in your sources", "N sources" | The drafts panel is `DraftsLayout`'s main section. The two new sections are panels under it in the same column (the picture: three panels, 8 apart). The side panel holds connected tools, reads, kept |
| Sources list: tool, title, project or group, how it arrived, when | `import_sources` has `tool`, `title`, `source_kind` (MC-03's word, `sourceArrived`), `project_hints` (`{}` today: no reader writes any), `updated_at`. "Project or group": the hint's repo, folder or project when there is one, then the group's name, else "Not in a build" |
| Filters All tools and Not in a build | "All tools" is a menu of the tools present. "Not in a build": no import of the source has a `build_id` and no composed draft names it (`composed_drafts.source_ids`, MC-06, when live) |
| `public.source_groups` and members, owner-only | New, in `20261228120000_mc07_hub.sql`. MC-01's restrictive policies (connector does not insert, update or delete) and the block-list policy are added by hand, as MC-05 and MC-06 did |
| "The server suggests groups from metadata only: same repo remote or folder, shared file hashes, overlapping times, project names" | `public.suggest_source_groups()` in the database (invoker), called by the page when it opens. Keys from `project_hints` (`repo`, `folder`, `project`, `file_hashes`) and the manifest's `entries[].sha256`. Sources that share any key are one group (connected components). **No reader writes `project_hints` yet** (MC-10 to MC-12 do), so today a group forms only from shared file hashes: the hub shows "No builds found in your sources" until the plugin sends hints. The hint names are fixed here and listed as a difference |
| Overlapping times | A source has no time span of its own (`created_at` is when it was sent). Times are a reason, never a grouping key: when two members carry `project_hints.started_at`/`ended_at` that overlap, the group gets `overlapping_times`. Sending close together does not group: listed |
| "Each suggestion stores its reasons as short codes the page turns into words" | `source_groups.reasons`: `[{ code, value?, count? }]`, codes `same_repo`, `same_folder`, `same_project`, `shared_files`, `overlapping_times`. `hubModel.reasonWords` turns them into "Same repo iht-desk", "4 files in common" |
| "what's missing (from `known_losses`)" | `import_sources.known_losses`: MC-03's codes `secrets_removed`, `chars_short_of_declared`, `turns_short_of_declared`. Each becomes a line naming the source by its number in the panel |
| The group panel's per-source facts ("186 turns · 2 subagents") | Not stored on a source. The panel shows the tool, the title, how it arrived and the revision past the first, and the date: listed |
| Ask your AI "where that tool supports a link with a prompt" | Claude (`https://claude.ai/new?q=`) and ChatGPT (`https://chatgpt.com/?q=`) take a prompt in the link. The panel offers those two and Copy. The request names the group by name, never its contents |
| Compose here: "the existing intake path (the browser materialises each source's proposal)" | `attachSession(importId, { kind: "new" })` then `{ kind: "existing", buildId }` for the rest (`src/lib/build/sessions.ts`, which calls `materialiseProposal`). Each source's latest import that has a proposal (`import_sessions.source_id`) |
| Send raw to a draft | The same, with `{ kind: "existing" }` on a draft the builder picks from a menu |
| Manage: the four switches (MC-09 stores them) | MC-09's `public.connector_permissions (user_id, client_id, sources_write, drafts_write, sources_read, proposals_write, updated_at)` does not exist. Manage reads it when it is there and writes it with an upsert; until then the switches show the defaults (the reference README) and are disabled, with one line saying so |
| Manage: its reads this week; "N reads today" | MC-08's `public.source_reads (user_id, client_id, tool, source_ids, group_id, at)` does not exist. Read when there; until then neither section is drawn |
| Manage: what it sent | The tool's sources (`import_sources.client_id`, "Raw") and its composed drafts (`composed_drafts.client_id`, "Composed draft", when MC-06 is applied), newest first |
| Disconnect "writes `blocked_grants`, revokes the grant, and leaves its sources in place" | `revokeApp(clientId)` already does the first two (MC-01). Nothing touches `import_sources` |
| "Until applied, the page shows today's view" | The hub is drawn when `source_groups` answers (the probe `listSources` uses: PGRST205, PGRST200, 42P01). Otherwise today's page, unchanged, MC-05's Sources section included |
| The Sessions section | Not in the pictures. With the hub on, the sources list takes its place: each source row keeps the + menu and (on a fine pointer) the drag, through its latest import, so a source still joins a draft as a session did. With the hub off, Sessions stays |
| MC-05: "MC-07's group membership table must cascade on a source's deletion" | Sources are soft-deleted (`deleted_at`). The membership has `ON DELETE CASCADE` on the row and a trigger removes it when `deleted_at` is set |
| Split or merge (decision 8) | Not in this prompt's parts. The suggestion function never touches a group a builder or tool made (`origin <> 'suggested'`) or one the builder dismissed, so MC-08's `group_sources` and a later split or merge keep their groups. A question |

### Baseline

- `npm test` (vitest) before any change, recorded under Checks run.
- `supabase/tests/local/run.sh` with MC-01, MC-02, MC-05, MC-06 and this file.

## Plan

- Part 1: the page: `src/lib/build/hub.ts` (reads: `hubLive`, `listHubSources`, `listGroups`, `listConnectedTools`, `listReads`), `src/pages/site/drafts/hubModel.ts` (the words, `HUB_COPY`), `HubSections.tsx` (builds found, sources, connected tools, reads, kept), `DraftsView` draws them when the hub is live -> verified by: vitest on `hubModel` and `DraftsView` (hub on, hub off).
- Part 2: groups: migration `20261228120000_mc07_hub.sql` (`source_groups`, `source_group_members`, the deletion trigger, `suggest_source_groups()`); `GroupPanel.tsx` (sources in time order, why, missing, Ask your AI, Compose here, Send raw to a draft) -> verified by: `supabase/tests/mc07-hub.sql` (owner-only, metadata only, reasons, a builder's group kept, a dismissed one stays dismissed, deletion removes membership), vitest on the request text and links.
- Part 3: Manage and Disconnect: `ManagePanel.tsx` (switches from `connector_permissions` or the defaults, reads this week, what it sent, Disconnect through `revokeApp`) -> verified by: vitest (Disconnect calls `revokeApp` and nothing else; switches disabled until MC-09).
- Part 4: phone and tests: `DraftsPhone` stacks the same sections; the connector walk opens the group and Manage; tests for empty, one tool, many groups and a blocked tool -> verified by: vitest, `e2e/connector/walk.spec.ts` frames read beside the three pictures.

## Added during the work

- The page treats the hub as live only when `source_groups` answers and `suggest_source_groups()` returns a number. A table read alone is not enough: the fake backends in older e2e specs answer every table with `[]`, and a missing function answers PGRST202 or 42883.
- Connected tools are listed by last sent, then by when connected, to match picture 01.

## Decided after the work

- **Splitting and merging groups:** left out. No picture shows it and no prompt in the series plans it. A follow-up after MC-08, once the hub shows real groups.
- **Read-log and permission rows:** MC-08 and MC-09 take the shape the walk's rows use (`readRow` and `perms` in `e2e/connector/support/connectorWorld.ts`) and list any field they add. Both prompts say so.
