# MC-09: Connect a tool

Branch `mc-09-connect`. Pull request title: **MC-09 what a connected tool may do**.

Pictures `04-proposed-connect.jpg` beside `04-today-connect.png`, and `03-proposed-manage-tool.jpg`.

## Part 1: the switches

- `public.connector_permissions (user_id, client_id, sources_write, drafts_write, sources_read, proposals_write, updated_at)`, defaults from the reference README.
- Every tool checks its switch on each call, beside the OAuth scope. A switch turned off takes effect on the next call.
- The consent screen lists the same four, with "It can never post, publish or read anyone else's drafts."

## Part 2: the page

Under Add the connector, after the address: the four switches, each a line and a toggle, then the never line. Step 2 becomes "Ask your AI" with three copyable phrases: "Send this session to OpenBuilds raw", "Put this on OpenBuilds", "Find builds in my work", and one line on where each lands. Step 3 becomes "Coding tools: add the plugin" with the install command from MC-10 and Go to Drafts. Copy in `CONNECT_COPY`. Signed-out visitors see the switches as information; they are set after sign-in, on Manage.

## Part 3: tests

The Connect walk frame matches the picture; each switch, turned off, refuses its tools with a message naming the switch.

Migration: written, not applied.
