# MC-07: the hub on Drafts

Branch `mc-07-hub`. Pull request title: **MC-07 Drafts becomes the hub between connected tools**.

Pictures `01-proposed-sources-hub.jpg`, `02-proposed-source-group.jpg` and `03-proposed-manage-tool.jpg`, beside `01-today-drafts.png`. The overlays that drew them are in `design/reference/connector/source/`.

## Part 0: plan

Record where Supabase's OAuth server keeps each user's authorised clients, and whether the site can list and revoke them with the user's own session. If it can't, keep a `connector_clients` row per user and client, written on first use. Record `DraftsView.tsx`, `DraftsFrame.tsx`, `DraftsPhone.tsx` and `draftsModel.ts`.

## Part 1: the page

Keep the two-column frame. Main column, top to bottom: the drafts list as today; "N builds found in your sources" (groups, each with its reasons, its tools as chips, Compose here and Ask your AI); "N sources" (tool, title, project or group, how it arrived, when; filters All tools and Not in a build). Side column: "N connected tools" (name, last sent, what it may do, Manage, Connect a tool); "N reads today"; "Kept until you delete" with the retention line. Headings are counts. Empty states keep today's wording where it fits.

## Part 2: groups

- `public.source_groups` and members, owner-only. The server suggests groups from metadata only: same repo remote or folder, shared file hashes, overlapping times, project names. Each suggestion stores its reasons as short codes the page turns into words.
- The group panel shows sources in time order, why they belong together, what's missing (from `known_losses`), Ask your AI with the request text and Open in Claude, Open in ChatGPT and Copy, then Compose here and Send raw to a draft.
- Ask your AI opens a connected tool with the request where that tool supports a link with a prompt; otherwise Copy only. The request names the group, never its contents.
- Compose here starts a new draft from the group's sources with the existing intake path (the browser materialises each source's proposal).

## Part 3: Manage and Disconnect

Manage shows one tool's four switches (MC-09 stores them), its reads this week, what it sent, and Disconnect. Disconnect writes `blocked_grants`, revokes the grant, and leaves its sources in place.

## Part 4: phone and tests

`DraftsPhone.tsx` stacks the same sections. Walk frames match the three pictures. Tests cover empty, one tool, many groups and a blocked tool.

Migration: written, not applied. Until applied, the page shows today's view.
