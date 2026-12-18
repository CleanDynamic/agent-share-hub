# MC-01: the connector cannot publish

Branch `mc-01-cannot-publish`. Pull request title: **MC-01 connector tokens cannot publish by any route**.

Research 06, sections 2 to 4, is the brief. Research 03, section 1.3, is why.

## Part 0: plan

Write `design/audits/mc/mc-01-before.md`. Record:
- what a connector access token carries: issue one through the local OAuth flow or read the Supabase OAuth server docs, and record `iss`, `aud`, `client_id`, `role`, scopes and lifetime. If Lovable Cloud does not expose the OAuth server settings, say so and stop at Part 0;
- every table, view, function and storage path that can make something public or change ownership or moderation, with its policies and grants (start from the MC-00 list);
- every `security definer` function, its `search_path`, its execute grants, and whether it checks the caller.

## Part 1: telling the connector apart

- Add one SQL helper, `public.is_connector()`, that returns true when `(select auth.jwt()) ->> 'client_id'` is present and is not the site's own browser client. Read the site's client id from configuration, never a literal guess. If the browser session has no `client_id`, the helper is simply "has a `client_id`".
- Every policy and function that publishes a build, creates or edits a post or reply, sets Answered, uses a suggestion, changes moderation state or changes an owner column refuses when `public.is_connector()` is true.
- `builds.status`, `builds.published_at`, `builds.user_id` and the equivalent post columns are no longer writable through a plain `update` by a connector token. Where the browser needs a plain update today, keep it working for browser tokens.

## Part 2: the block list

- Add `public.blocked_grants (user_id, client_id, blocked_at, reason)`. `is_connector()`'s sibling, `public.connector_blocked()`, is checked by every connector-reachable policy and by `/connect` itself, so a stolen token stops before it expires.
- Revoking a connection in the site (MC-07) writes here and revokes the grant's refresh token.

## Part 3: token checks and Origin at `/connect`

- Confirm `withSupabase` verifies signature, issuer, expiry and audience. Add the checks it lacks: access token not ID token, `client_id` present, not blocked.
- Origin: an exact allowlist from configuration; a present Origin not on it gets 403; `null` is refused; no Origin is allowed after authentication. CORS allows `Mcp-Method`, `Mcp-Name` and `MCP-Protocol-Version`.

## Part 4: privileged functions

For every `security definer` function found in Part 0: set `search_path = ''` and qualify names, revoke `public` execute, and add explicit owner and parent checks. Where invoker would do, change it to invoker. List each in the report.

## Part 5: the principal matrix

Add tests (pgTAP under `supabase/tests/`, and Deno tests in `supabase/functions/mcp/index.test.ts`) that run real tokens for: anonymous, user A browser, user A connector, user B connector, a blocked grant. For each publishing route above and for direct REST writes to `builds`, `openbuild_posts` and the storage buckets, A's connector is refused and A's browser is allowed. B never reaches A's rows by id, list, view, function or signed URL.

Migration: written, not applied. With it unapplied, nothing changes.
