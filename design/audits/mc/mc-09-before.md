# MC-09 before: connect a tool

Branch `claude/confident-mendel-bjulyr` (the session's branch stands in for `mc-09-connect`). Written against main at `347c9eb` (MC-08 merged on top of the prompts' `0d1c38e1f`).

## Assumptions

| The prompt says | Found |
| --- | --- |
| `public.connector_permissions (user_id, client_id, sources_write, drafts_write, sources_read, proposals_write, updated_at)`, defaults from the reference README | Does not exist. New, in `20261230120000_mc09_connect.sql`. Defaults: send On, compose On, read Off, prepare Off (reference README, Permissions). Primary key `(user_id, client_id)`, the key `setPermission` upserts on. `client_id` is `text`, as `auth.jwt() ->> 'client_id'` and `import_sources.client_id` are |
| Take the shape from the walk | `hubSeed().connector_permissions` in `e2e/connector/support/connectorWorld.ts` has `user_id, client_id` and the four booleans. **Added:** `updated_at` (when the builder last changed a switch; `setPermission` already sends it, and the table would refuse the upsert without the column). Added to the walk's rows in the same commit. No other column |
| MC-07's switches are disabled until this table answers | Yes: `ManagePanel` draws them disabled when `hub.permissionsLive` is false (`readHub` reads `connector_permissions` through `optional`). Nothing on the page has to change for them to turn on; the copy line under them already switches |
| The builder owns the rows; a tool can never grant itself a switch | Owner-only RLS in all four directions, and MC-01's three restrictive policies (a connected tool cannot insert, update or delete). A connected tool cannot select the table either: it learns its switches only through `public.connector_switches()`, a definer function that returns the caller's own row for the caller's own verified `client_id` |
| Every tool checks its switch on each call, beside the OAuth scope | The server calls `connector_switches()` once per tool call, then `scopeAllows` on the token. A missing function (PGRST202, 42883) means the migration is not applied and the defaults hold, as today. Any other failure refuses (fail closed) |
| Which tool is behind which switch | Send to your Sources (`sources:write`): `begin_import`, `append_chunk`, `finish_import`, `get_import_status`, `list_imports`. Compose drafts (`drafts:write`): `upload_files`, `create_draft`, `update_draft`, `preview_draft` (today `preview_draft` checks nothing). Read your Sources (`sources:read`): the four hub tools (MC-08). `list_drafts` needs send or compose (it names drafts for both). `list_my_work` needs compose or read, as MC-08 made it. `whoami`, `get_build_format` and `check_build` need none: identity and the public format. Prepare posts and replies has no tool until MC-14 |
| A switch turned off takes effect on the next call | Yes: nothing is cached between calls |
| The database checks the scope again underneath | `public.connector_may(scope)` (MC-08) gains the switch: for a connected tool, the switch and the token. MC-08's policies and functions read it, so reading Sources follows the switch in the database too. **Added:** triggers that refuse a connected tool's write when its switch is off: `import_sessions` and `import_chunks` inserts (send), `composed_drafts` inserts and updates and `draft_files` inserts (compose). Triggers rather than edits to MC-02's and MC-06's functions, which would mean copying their whole bodies |
| "A token with no scopes is refused from now on", with `WWW-Authenticate` asking the client to authorise again | **Not on by default. A question below.** Supabase's OAuth server documents scopes for OpenID data only and says scopes do not gate database access; nothing found says it puts a custom scope such as `sources:write` on an access token, and the walk's grants carry `["openid"]`. If it does not, refusing every token without our scopes would lock out every connected tool, and reconnecting would not help (the new token would carry none either). Lovable deploys on merge. So the refusal is built and tested, and turned on by `MCP_REQUIRE_SCOPES=1`, for Miles to set once a real token is seen to carry the scopes. With it on: a 403 at the door for every request with `WWW-Authenticate: Bearer error="insufficient_scope", scope="sources:write drafts:write sources:read proposals:write", resource_metadata="..."` (MCP's step-up challenge) and a body saying to reconnect the tool. With it off, a token without our scopes no longer keeps blanket defaults: it gets exactly the builder's switches. Either way no token issued before MC-09 keeps more than the switches allow |
| `scopeAllows` (MC-06) treats a token with none of the scopes as the defaults | Changed: the token part says yes when the token carries none of our scopes, and the switch decides; a token that carries them must carry the one needed. Without the table the switch is its default, so behaviour before the migration is exactly today's |
| The consent screen lists the same four, with "It can never post, publish or read anyone else's drafts." | `/oauth/consent` (`src/pages/OAuthConsent.tsx`). The four switches are drawn under the scopes, set to the tool's current switches (or the defaults), and saved for the requesting client (`client.id` from `getAuthorizationDetails`, added to `AuthorizationRequest`) before Allow is sent. Until the table answers, they are shown as information with the defaults, and Allow works as today. A failed save stops Allow and says so. The body sentence "upload conversations ... as waiting imports" is replaced by the never line, since the switches now say what it may do |
| Part 2: under Add the connector, after the address: the four switches, then the never line | The picture puts the switches after "Then choose what it may do." and before the address card. The prompt says after the address. **Followed the picture** for order (the picture is the target for layout, order and words, reference README); the prompt's words otherwise |
| Signed-out visitors see the switches as information; set after sign-in, on Manage | On /connect the switches are information for everyone: /connect is public, reads nothing, and a tool has no `client_id` until it is added, so there is no row to set yet. Signed in, the line under them says they are set on the consent screen and on Drafts, Manage. A question: the picture draws them as working toggles |
| Step 2 "Ask your AI" with three copyable phrases and one line on where each lands; Step 3 "Coding tools: add the plugin" with the install command from MC-10 and Go to Drafts | MC-10 has not run. The picture shows `claude plugin install openbuilds`. Used as `PLUGIN_INSTALL_COMMAND` in `src/lib/connect/connector.ts`, marked as MC-10's to confirm. The phrases' "OpenBuilds" is `SITE_NAME` |
| Copy in `CONNECT_COPY` | There is no `CONNECT_COPY`. The guide's strings are `STEP_LABELS`, `PHRASES` and `TOOL_COPY` in `ConnectorGuide.tsx`. New: `CONNECT_COPY` in `src/lib/connect/connectCopy.ts`, holding the page's new words; the dialog's stepper (`ConnectorGuide`) reads the same step labels and phrases |
| The Connect walk frame matches the picture | `e2e/connector/walk.spec.ts` frame `04-connect` |

### Baseline

- Deno, `supabase/functions/mcp/` (the env the test header names): 269 passed, 0 failed.
- vitest and the SQL tests: recorded under Checks run.

## Plan

- Part 1a: the table and the database: migration `20261230120000_mc09_connect.sql` (`connector_permissions`, `connector_switches()`, `connector_may` with the switch, the write triggers); the walk's rows gain `updated_at` -> verified by: `supabase/tests/mc09-connect.sql` (owner-only, a tool cannot read or write the table, defaults without a row, each switch off refuses its writes and reads, the browser is never stopped), MC-08's SQL test still passes.
- Part 1b: the server: `switchAllows`, `scopeAllows` changed, `connector_switches` read on each call, every tool behind its switch with a message naming the switch, the no-scope refusal behind `MCP_REQUIRE_SCOPES` -> verified by: Deno (`compose.test.ts`, `index.test.ts`, `hub.test.ts`, a new `switches.test.ts`).
- Part 1c: the consent screen: the four switches and the never line; saved before Allow -> verified by: vitest on `OAuthConsent`.
- Part 2: the page: `CONNECT_COPY`, the switches under Add the connector, Ask your AI, Coding tools: add the plugin, on desktop and phone -> verified by: vitest on `ConnectView` and `connectorGuide`.
- Part 3: tests and the walk frame read beside `04-proposed-connect.jpg` -> verified by: `e2e/connector/walk.spec.ts`, lint, tsc.

## After the work

### Done

- `connector_permissions` with the four switches and `updated_at`, owner-only; a connected tool can neither read nor write it. `connector_switch_on`, `connector_switches`, `connector_may` with the switch, and triggers that refuse a tool's send and compose writes when its switch is off.
- Every tool behind its switch, checked on each call in `guard` (`supabase/functions/mcp/switches.ts`): the token first, then the switch read fresh. A refusal names the switch and says where to turn it on.
- The no-scope refusal and its step-up challenge, built and tested, behind `MCP_REQUIRE_SCOPES`.
- The consent screen lists the four switches and the never line; the choice is stored for that client before Allow.
- `/connect`: the switches under Add the connector, Ask your AI, Coding tools: add the plugin, on desktop and phone. Words in `CONNECT_COPY` (`src/lib/connect/connectCopy.ts`).
- Manage's switches turn on by themselves once the table answers (MC-07 already read it); Manage and the consent screen share one switch row (`src/components/connect/PermissionSwitches.tsx`).

### Differences from the prompt

- Branch `claude/confident-mendel-bjulyr`, not `mc-09-connect`.
- The token-with-no-scopes refusal is off until `MCP_REQUIRE_SCOPES=1` (see the table above). With it off, such a token gets exactly the builder's switches, never blanket rights.
- The switches sit before the address, as the picture has them, not after it as the prompt says.
- On /connect the switches are information for everyone. They are set on the consent screen (added here) and on Manage.
- `CONNECT_COPY` is new: there was none. The dialog's stepper (`ConnectorGuide`) is unchanged.
- The phrases say "OpenBuilds.ai" (`SITE_NAME`, UX-14), not "OpenBuilds" as in the picture.
- The plugin's command is the picture's `claude plugin install openbuilds` (`PLUGIN_INSTALL_COMMAND`). MC-10 has to confirm it.
- The "on" toggle uses the site's `--action` token, not the picture's green (the token wins, reference README).
- Database write checks are triggers on `import_sessions`, `import_chunks`, `composed_drafts` and `draft_files`, not edits to MC-02's and MC-06's functions.
- MC-07's and MC-08's SQL tests now turn the switch on where they read with `sources:read`, and use a token with the other scopes where they meant "without Read your Sources". They pass with and without MC-09's table.

### Questions

1. **Does Supabase's OAuth server put `sources:write` (and the rest) on an access token?** Its documentation covers OpenID scopes only, and the walk's grants carry `openid`. If it does not, setting `MCP_REQUIRE_SCOPES` locks every tool out for good, even after a reconnect. Please check one real token before setting it. Until then the switches do the work.
2. The plugin's install command is shown before MC-10 exists. Running it today fails. Hide step 3 until MC-10 merges?
3. The picture draws the switches on /connect as working toggles. Here they are information, because /connect has no tool to set them for. Is the consent screen the right place to set them?

### Dead code seen

- None new. `index.ts` keeps three lint findings it already had (`PipeAction` unused, two `require-await`).

### Migrations written

- `supabase/migrations/20261230120000_mc09_connect.sql`. Written, not applied. Apply after MC-08's.

### Checks run

- Deno, `supabase/functions/mcp/`: 291 passed, 0 failed (269 before; the new tests are in `switches.test.ts` and `connect.test.ts`).
- SQL, on a replayed local database with MC-09 applied twice: `mc09-connect.sql` 27 ok. `mc02` 70, `mc05` 46, `mc06` 43, `mc07` 31 and `mc08` 44 ok. MC-07 and MC-08 also pass without MC-09's table. `mc01` check 8 fails as before (`can_read_item`, `can_read_item_body`), not this prompt's.
- vitest: the full run fails the same 19 tests as main at `347c9eb`, and nothing new. Consent, Connect, Drafts and hub tests pass.
- `npx tsc -p tsconfig.app.json --noEmit` is clean. eslint on the changed files: no errors (one old warning in `ConnectorDialog.tsx`).
- `e2e/connector/walk.spec.ts`: 5 passed.

### Pictures

- `design/audits/mc/mc-09/04-connect-beside-picture.png`: `04-proposed-connect.jpg` on the left, the frame on the right.
- `design/audits/mc/mc-09/04-connect.png` and `03-manage-tool.png`: the frames.
