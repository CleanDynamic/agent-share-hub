# MC-09: Connect a tool

Branch `mc-09-connect`. Pull request title: **MC-09 what a connected tool may do**.

Pictures `04-proposed-connect.jpg` beside `04-today-connect.png`, and `03-proposed-manage-tool.jpg`.

## Part 1: the switches

- `public.connector_permissions (user_id, client_id, sources_write, drafts_write, sources_read, proposals_write, updated_at)`, defaults from the reference README.
- **Take the shape from the walk, not from scratch.** MC-07's walk already serves these rows (`perms` in `hubSeed`, `e2e/connector/support/connectorWorld.ts`), and Manage reads and upserts them on `(user_id, client_id)` (`readHub` and `setPermission` in `src/lib/build/hub.ts`). Use the same column names and meanings. Any column this prompt has to add (at least `updated_at`, which the walk's rows lack) is listed in `design/audits/mc/mc-09-before.md` with why, and added to the walk's rows in the same commit. MC-07's switches are disabled until this table answers; turning them on is this prompt's.
- Every tool checks its switch on each call, beside the OAuth scope. A switch turned off takes effect on the next call.
- **A token with no scopes is refused from now on.** Until MC-09, a token that carries none of the series' scopes (`sources:`, `drafts:`, `proposals:`) predates the switches and is treated as the defaults (MC-06, `supabase/functions/mcp/compose.ts`). Once this lands, that allowance goes: every tool refuses a token with no scopes, with a message that says to reconnect the tool, and the `WWW-Authenticate` answer asks the client to authorise again, so the builder sees the consent screen with the four switches. No token issued before MC-09 keeps full rights. Test: a token with no scopes is refused by every tool; the same tool reconnected with scopes works.
- The consent screen lists the same four, with "It can never post, publish or read anyone else's drafts."

## Part 2: the page

Under Add the connector, after the address: the four switches, each a line and a toggle, then the never line. Step 2 becomes "Ask your AI" with three copyable phrases: "Send this session to OpenBuilds raw", "Put this on OpenBuilds", "Find builds in my work", and one line on where each lands. Step 3 becomes "Coding tools: add the plugin" with the install command from MC-10 and Go to Drafts. Copy in `CONNECT_COPY`. Signed-out visitors see the switches as information; they are set after sign-in, on Manage.

## Part 3: tests

The Connect walk frame matches the picture; each switch, turned off, refuses its tools with a message naming the switch.

Migration: written, not applied.
