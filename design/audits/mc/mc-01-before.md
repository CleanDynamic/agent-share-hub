# MC-01 before: the connector cannot publish

Branch `claude/clever-hopper-cz9bns` (the session's branch stands in for `mc-01-cannot-publish`). Written against main at `bdaa91f` (the prompts name `0d1c38e1f`; `bdaa91f` is MC-00 merged on top of it).

How the database facts below were read: there is no CLI and no live catalogue from this session, so all 216 files in `supabase/migrations/` were replayed in order into a local PostgreSQL 16 (`supabase/tests/local/bootstrap.sql` for roles and `auth.*`, plus stubs for `storage`, `cron`, `net` and `vector`). 15 old files fail on a bare replay (tables Lovable had already made, the RC-P25/26 XP checks, two CS-14 drops); none of them touches builds publishing, posts, imports or storage policies. Where the live project differs, the live project wins, which is why Part 1 and Part 4 change functions by reading their live definitions rather than by pasting copies.

## Assumptions

### What a connector access token carries

The OAuth 2.1 server is on. Its public metadata (`https://zybdotagjwektucfdkri.supabase.co/.well-known/oauth-authorization-server/auth/v1`, read 18 December 2026) says:
- `issuer`: `https://zybdotagjwektucfdkri.supabase.co/auth/v1`; `jwks_uri` `.../auth/v1/.well-known/jwks.json`;
- grants `authorization_code` and `refresh_token` only; PKCE `S256`; DCR on (`registration_endpoint`);
- `scopes_supported`: `openid profile email phone offline_access`. There are no custom scopes.

No token was issued from this session (that needs a person to approve a consent screen). The claims come from Supabase's OAuth server documentation ("OAuth flows", "Token security and RLS", "JWT fields"), and match what `@supabase/server` 1.10 expects:

| Claim | Connector access token | Browser session token |
| --- | --- | --- |
| `iss` | `https://zybdotagjwektucfdkri.supabase.co/auth/v1` | the same |
| `aud` | `authenticated` | `authenticated` |
| `sub` | the builder's id | the builder's id |
| `role` | `authenticated` | `authenticated` |
| `client_id` | **the OAuth client's id**, the only OAuth-specific claim | **absent** |
| `session_id`, `aal`, `amr`, `email` | present | present |
| scopes | **none in the JWT**. The token response carries `scope`, but "scopes control OIDC data, not database access" | none |
| lifetime | `exp - iat` = 3600 seconds by default; refresh tokens rotate | the same |

So a connector token is the builder's browser session plus `client_id`, and has "full access to user data (same as regular session tokens)". The browser has no `client_id`, so the prompt's fallback applies: `public.is_connector()` is simply "the verified token has a `client_id`". There is no site client id to configure.

- An **ID token** (only with the `openid` scope) has `aud` = the client's id and no `role`, `client_id` or `session_id`. Checking `aud = authenticated` refuses it.
- **Revocation.** `supabase.auth.oauth.revokeGrant({ clientId })` deletes that client's refresh tokens at once. The docs do not say an issued access token stops working; it is verified locally against the JWKS, so it works until `exp`, up to an hour. That is the gap the block list closes.

### What `/connect` checks today (`supabase/functions/mcp/index.ts`)

`pipeline([withOAuthProtectedResource(), withSupabase({ auth: "user" })])`. In `@supabase/server` 1.10 (what `^1.7.0` resolves to), `verifyUserJwt`:
- verifies the signature against the project JWKS (`jose.jwtVerify`), and `exp`/`nbf` (jose's defaults);
- requires `alg`, `kid` and a string `sub`;
- checks `aud` and `iss` **only when the `audience` and `issuer` options are passed. `index.ts` passes neither**, so neither is checked;
- does not look at `client_id`, the token type or any block.

`ctx.jwtClaims` (the whole verified payload) is on the context beside `ctx.userClaims`, so `client_id` can be read from the verified claims without trusting anything else.

CORS: `withSupabase` answers `OPTIONS` itself with supabase-js's default headers, `Access-Control-Allow-Origin: *` and `Access-Control-Allow-Headers: authorization, x-client-info, apikey, content-type`. `Mcp-Method`, `Mcp-Name` and `MCP-Protocol-Version` are not allowed, so a browser MCP client's preflight fails. There is no `Origin` check (the spec's MUST). The site's own allowlist already lives in `supabase/functions/_shared/origins.ts` (`ALLOWED_ORIGINS`), read by `_shared/cors.ts`.

### Every route that makes something public, or changes ownership or moderation

The MC-00 list, widened. Each route takes a connector token today unless marked.

| Route | Kind | What a connector token can do today |
| --- | --- | --- |
| `PATCH builds` (`publishBuild`, any `status`/`published_at`/`creator_id`/`is_hidden`/`in_review` write) | table, policy "Creators and admins update builds", no `WITH CHECK` | publish its builder's draft; change `creator_id`; an admin's connector can edit anyone's build |
| `POST`/`DELETE builds` | table | create a build already `published`; delete published work |
| `build_nodes`, `build_events`, `build_media`, `build_layers`, `build_sessions`, `build_updates`, `build_profile_display` | tables | edit the content of a published build |
| `build_comments`, `build_likes`, `build_saves`, `build_mutes` | tables | comment, like and save in public |
| `create_post` | invoker function over `openbuild_posts`, `post_spaces`, `post_attachments`, `post_mentions` | post a topic or a reply; the tables also take a direct insert |
| `openbuild_posts` UPDATE ("Authors edit, owners and moderators pin and hide", "Site staff hide and unhide") | table | edit, pin and hide posts |
| `post_likes`, `post_follows`, `follows`, `user_blocks`, `space_members`, `spaces` UPDATE, `space_proposals`, `work_reports`, `reblogs`, `reblog_*`, `primitive_comments`, `content_*`, `collections`, `collection_items`, `profiles`, `profile_pins`, `dm_*` and the rest of the 130 RLS tables with a write policy | tables | everything the builder can do in the browser |
| `set_post_answered` (both overloads) | definer | set Answered (author check only) |
| `use_post_suggestion`, `use_build_suggestion` | definer | use a suggestion (builder check only) |
| `hide_work`, `unhide_work`, `move_post`, `resolve_report`, `ask_work_review` | definer | change moderation state, as a moderator's connector |
| `hand_over_space`, `admin_set_runner`, `admin_set_curator`, `set_space_moderator`, `set_space_info`, `open_space_proposal`, `decline_space_proposal` | definer | change ownership and roles |
| `delete_build_comment`, `soft_delete_primitive_comment`, `accept_bounty_solution` | definer | delete and accept in public |
| `accept_legal_terms`, `data_export_done`, `mark_welcome_xp_shown`, `respec_track`, `set_user_track`, `set_notification_preference`, `get_quest_state`, `get_visible_surfaces`, `increment_*_count` | definer, account state and counters | change account state, count views |
| Storage: `build-media`, `content-files`, `content-results`, `avatars`, `profile-assets`, `reblog-media`, `ai-pdfs`, `dm-images`, `dm-voice` | buckets (6 public) | upload into public buckets; public buckets serve to anyone with the path |
| Edge functions on `getCaller` (`_shared/caller.ts`): `delete-my-account`, `my-sessions`, `check-post`, `describe-step`, `generate-ai-pdf` | `auth.getUser(token)`, then service role | **delete the account**; list and end the builder's sessions |

What the connector needs and must keep: `import_sessions` (all four directions, its own rows), the `imports` bucket (its own folder), and reads. Nothing in `supabase/functions/mcp/` writes any other table (`builds`, `profiles` and `node_types` are read only).

Views: `classification_custom_entries` is not `security_invoker` and reads `builds.classification` across drafts; it is a count by text, not writable. `profile_stats` is materialised. Neither is a write route; the first is listed under Questions.

### Every `security definer` function in `public`

124 functions, 62 of them triggers. "Reads auth.uid()" means the body checks the caller somewhere; it does not prove the check is right. "Execute" is who can call it, as replayed (Supabase's default privileges grant `anon` and `authenticated` on every new function, so "anon,authenticated" on most).

| Function | search_path | Reads auth.uid() | Writes | Execute | Kind |
| --- | --- | --- | --- | --- | --- |
| `accept_bounty_solution(p_bounty_id uuid, p_solution_id uuid, p_solved_node_id uuid)` | `search_path=""` | yes | yes | authenticated | plpgsql |
| `accept_legal_terms(p_terms_version date, p_privacy_version date)` | `search_path=""` | yes | yes | authenticated | plpgsql |
| `admin_set_curator(_user_id uuid, _value boolean)` | `search_path=public, pg_temp` | yes | yes | authenticated | plpgsql |
| `admin_set_runner(_space uuid, _to uuid)` | `search_path=public` | yes | yes | authenticated | plpgsql |
| `admin_spaces_without_runner()` | `search_path=public` | yes | no | authenticated | plpgsql |
| `ask_work_review(_post uuid, _position smallint)` | `search_path=public` | yes | yes | authenticated | plpgsql |
| `assert_bounty_gap_node()` | `search_path=""` | no | no | none | trigger |
| `assert_meta_sub_definition_is_legacy()` | `search_path=""` | no | no | none | trigger |
| `build_maker(_build uuid)` | `search_path=""` | no | no | authenticated | sql |
| `can_delete_primitive_comment(_comment_id uuid, _user_id uuid)` | `search_path=public` | no | no | anon,authenticated | sql |
| `can_read_item(_item uuid)` | `search_path=public` | yes | no | anon,authenticated | sql |
| `can_read_item_body(_item uuid)` | `search_path=public` | yes | no | anon,authenticated | sql |
| `check_post_attachment()` | `search_path=public` | no | no | none | trigger |
| `collection_saved_by_count(_collection_ids uuid[])` | `search_path=public` | no | no | anon,authenticated | sql |
| `create_default_collection_for_user()` | `search_path=public` | no | yes | anon,authenticated | trigger |
| `data_export_done()` | `search_path=""` | yes | yes | authenticated | plpgsql |
| `data_export_wait_seconds()` | `search_path=""` | yes | no | authenticated | sql |
| `decline_space_proposal(_proposal uuid, _reason text)` | `search_path=public` | yes | yes | authenticated | plpgsql |
| `delete_account_rows(_uid uuid)` | `search_path=""` | no | yes | none | plpgsql |
| `delete_build_comment(_comment_id uuid)` | `search_path=public` | yes | yes | authenticated | plpgsql |
| `get_email_by_username(_username text)` | `search_path=public, auth` | no | no | none | sql |
| `get_post_lineage(_root_id uuid)` | `search_path=public` | no | no | anon,authenticated | sql |
| `get_quest_state(_user_id uuid)` | `search_path=public` | yes | yes | authenticated | plpgsql |
| `get_visible_surfaces(_user_id uuid)` | `search_path=public` | yes | yes | authenticated | plpgsql |
| `hand_over_space(_space uuid, _to uuid)` | `search_path=public` | yes | yes | authenticated | plpgsql |
| `handle_new_user()` | `search_path=public` | no | yes | anon,authenticated | trigger |
| `handle_new_user_progress()` | `search_path=public` | no | yes | anon,authenticated | trigger |
| `handle_solution_vote_change()` | `search_path=public` | no | yes | anon,authenticated | trigger |
| `has_perk(_user_id uuid, _slug text)` | `search_path=public` | no | no | anon,authenticated | sql |
| `hide_work(_post uuid, _position smallint, _reason text)` | `search_path=public` | yes | yes | authenticated | plpgsql |
| `increment_content_view_count(_content_id uuid)` | `search_path=public` | no | yes | anon,authenticated | plpgsql |
| `increment_download_count(_content_id uuid)` | `search_path=public` | no | yes | anon,authenticated | plpgsql |
| `increment_fork_count()` | `search_path=public` | no | yes | anon,authenticated | trigger |
| `increment_project_view_count(_project_id uuid)` | `search_path=public` | no | yes | anon,authenticated | plpgsql |
| `is_admin(_user_id uuid)` | `search_path=public` | no | no | anon,authenticated | sql |
| `is_blocked_between(a uuid, b uuid)` | `search_path=""` | yes | no | anon,authenticated | sql |
| `is_thread_admin(_thread_id uuid, _user_id uuid)` | `search_path=public` | no | no | anon,authenticated | sql |
| `is_thread_member(_thread_id uuid, _user_id uuid)` | `search_path=public` | no | no | anon,authenticated | sql |
| `list_account_objects(_uid uuid)` | `search_path=""` | no | no | none | sql |
| `mark_library_updates()` | `search_path=public` | no | yes | anon,authenticated | trigger |
| `mark_welcome_xp_shown()` | `search_path=public` | yes | yes | authenticated | plpgsql |
| `move_post(_post uuid, _to uuid, _reason text)` | `search_path=public` | yes | yes | authenticated | plpgsql |
| `notify_on_reblog()` | `search_path=public` | no | yes | anon,authenticated | trigger |
| `notify_thread_members_on_message()` | `search_path=public` | no | yes | anon,authenticated | trigger |
| `open_space_proposal(_proposal uuid, _slug text)` | `search_path=public` | yes | yes | authenticated | plpgsql |
| `post_attachment_owner(_kind text, _build uuid, _node uuid, _session text)` | `search_path=public` | no | no | none | plpgsql |
| `post_author(_post uuid)` | `search_path=""` | no | no | authenticated | sql |
| `post_follow_level(_user uuid, _root uuid)` | `search_path=public` | no | no | none | sql |
| `post_follow_on_mention()` | `search_path=public` | no | yes | none | trigger |
| `post_follow_on_post()` | `search_path=public` | no | yes | none | trigger |
| `posts_guard_update()` | `search_path=public` | yes | no | none | trigger |
| `posts_need_body_or_attachment()` | `search_path=public` | no | no | none | trigger |
| `posts_set_root()` | `search_path=public` | no | no | none | trigger |
| `primitive_comments_reply_count_sync()` | `search_path=public` | no | yes | anon,authenticated | trigger |
| `profile_level_of(p_user uuid)` | `search_path=""` | yes | no | anon,authenticated | sql |
| `rc_forget_hidden_comment()` | `search_path=public` | no | yes | none | trigger |
| `rc_notify(recipient uuid, actor uuid, kind text, build uuid, target_type text, target uuid, message text, meta jsonb)` | `search_path=public` | no | yes | none | plpgsql |
| `rc_notify_build_visible()` | `search_path=public` | no | yes | none | trigger |
| `rc_notify_comment()` | `search_path=public` | no | no | none | trigger |
| `rc_notify_follow()` | `search_path=public` | no | no | none | trigger |
| `rc_notify_like()` | `search_path=public` | no | no | none | trigger |
| `rc_notify_post_answered()` | `search_path=public` | no | no | none | trigger |
| `rc_notify_post_like()` | `search_path=public` | no | no | none | trigger |
| `rc_notify_post_mention()` | `search_path=public` | no | no | none | trigger |
| `rc_notify_post_pinned()` | `search_path=public` | no | no | none | trigger |
| `rc_notify_post_reply()` | `search_path=public` | no | no | none | trigger |
| `rc_notify_post_started()` | `search_path=public` | no | no | none | trigger |
| `rc_notify_post_suggestion()` | `search_path=public` | no | no | none | trigger |
| `rc_notify_post_suggestion_used()` | `search_path=public` | no | no | none | trigger |
| `rc_notify_reproduced()` | `search_path=public` | no | no | none | trigger |
| `rc_notify_savers(_build uuid, _actor uuid, _kind text, _message text, _skip uuid)` | `search_path=public` | no | no | none | plpgsql |
| `rc_notify_solution()` | `search_path=public` | no | yes | none | trigger |
| `rc_notify_suggestion_used()` | `search_path=public` | no | no | none | trigger |
| `reblog_bookmarks_sync()` | `search_path=public` | no | yes | anon,authenticated | trigger |
| `reblog_likes_sync()` | `search_path=public` | no | yes | anon,authenticated | trigger |
| `reblog_reports_sync()` | `search_path=public` | no | yes | anon,authenticated | trigger |
| `reblogs_before_insert()` | `search_path=public` | no | no | anon,authenticated | trigger |
| `reblogs_count_sync()` | `search_path=public` | no | yes | anon,authenticated | trigger |
| `record_signup_acceptance()` | `search_path=""` | no | yes | none | trigger |
| `recount_bounty_me_too()` | `search_path=""` | no | yes | none | trigger |
| `refresh_build_worked_models()` | `search_path=public` | no | yes | none | trigger |
| `request_claims_renew_on_build_change()` | `search_path=""` | no | yes | none | trigger |
| `resolve_report(report uuid, action text)` | `search_path=public` | yes | yes | authenticated | plpgsql |
| `respec_track(_track text)` | `search_path=public` | yes | yes | authenticated | plpgsql |
| `revoke_user_session(_user_id uuid, _session_id uuid)` | `search_path=""` | no | yes | none | plpgsql |
| `sessions_of_user(_user_id uuid)` | `search_path=""` | no | no | none | sql |
| `set_notification_preference(_key text, _on boolean)` | `search_path=""` | yes | yes | authenticated | plpgsql |
| `set_post_answered(_post_id uuid, _answered boolean)` | `search_path=public` | no | no | authenticated | sql |
| `set_post_answered(_post_id uuid, _answered boolean, _note text, _reply_ids uuid[])` | `search_path=public` | yes | yes | authenticated | plpgsql |
| `set_space_info(_space uuid, _info jsonb)` | `search_path=public` | no | yes | authenticated | plpgsql |
| `set_space_moderator(_space uuid, _user uuid, _on boolean)` | `search_path=public` | no | yes | authenticated | plpgsql |
| `set_user_track(_track text)` | `search_path=public` | yes | yes | authenticated | plpgsql |
| `site_hidden_posts_of(_root uuid)` | `search_path=public` | yes | no | authenticated | sql |
| `soft_delete_primitive_comment(_comment_id uuid)` | `search_path=public` | yes | yes | anon,authenticated | plpgsql |
| `space_members_keep_a_runner()` | `search_path=public` | no | yes | none | trigger |
| `spaces_add_creator_as_moderator()` | `search_path=public` | no | yes | none | trigger |
| `sync_build_comment_count()` | `search_path=public` | no | yes | none | trigger |
| `sync_build_cover_from_post_media()` | `search_path=""` | no | yes | anon,authenticated | trigger |
| `sync_build_like_count()` | `search_path=public` | no | yes | none | trigger |
| `sync_build_rebuild_count()` | `search_path=""` | no | yes | none | trigger |
| `sync_build_save_count()` | `search_path=public` | no | yes | none | trigger |
| `sync_post_like_count()` | `search_path=public` | no | yes | none | trigger |
| `sync_reply_count()` | `search_path=public` | no | yes | none | trigger |
| `unhide_work(_post uuid, _position smallint)` | `search_path=public` | yes | yes | authenticated | plpgsql |
| `update_bounty_me_too_count()` | `search_path=""` | no | yes | none | trigger |
| `update_bounty_status_on_solution()` | `search_path=public, extensions` | no | yes | anon,authenticated | trigger |
| `update_bounty_verified_count()` | `search_path=public, extensions` | no | yes | anon,authenticated | trigger |
| `update_comment_count()` | `search_path=public` | no | yes | anon,authenticated | trigger |
| `update_content_rating_stats()` | `search_path=public` | no | yes | anon,authenticated | trigger |
| `update_thread_on_message()` | `search_path=public` | no | yes | anon,authenticated | trigger |
| `update_tip_upvotes()` | `search_path=public` | no | yes | anon,authenticated | trigger |
| `update_verification_status()` | `search_path=public` | no | yes | anon,authenticated | trigger |
| `use_build_suggestion(_comment_id uuid)` | `search_path=public` | yes | yes | authenticated | plpgsql |
| `use_post_suggestion(_post_id uuid, _position smallint)` | `search_path=public` | yes | yes | authenticated | plpgsql |
| `user_blocks_after_insert()` | `search_path=""` | no | yes | none | trigger |
| `validate_bounty_publish()` | `search_path=public` | no | yes | anon,authenticated | trigger |
| `validate_solution_slot()` | `search_path=""` | no | no | none | trigger |
| `viewer_can_reply_in(_root uuid)` | `search_path=public` | no | no | authenticated | sql |
| `viewer_moderates_post(_root uuid)` | `search_path=public` | yes | no | anon,authenticated | sql |
| `viewer_moderates_space(_space uuid)` | `search_path=public` | yes | no | anon,authenticated | sql |
| `viewer_owns_root(_root uuid)` | `search_path=public` | yes | no | anon,authenticated | sql |
| `viewer_runs_space(_space uuid)` | `search_path=public` | yes | no | anon,authenticated | sql |
| `viewer_sees_hidden_work(_post uuid)` | `search_path=public` | yes | no | anon,authenticated | sql |
| `work_appearances(_post uuid, _position smallint)` | `search_path=public` | yes | no | authenticated | plpgsql |

What the table says:
- **search_path.** Every one has a fixed `search_path` (SV-01 set the missing ones). 23 use `''`; the rest use `public` (some `public, extensions` or `public, auth`) with **`pg_temp` not last**, so a temporary relation would be found before a `public` one. Setting `''` on those would break every unqualified name in their bodies.
- **PUBLIC.** 32 can still be executed through `PUBLIC` as well as by name, 23 of them triggers. A trigger function cannot be called directly, but nothing needs the grant.
- **Callers.** 29 callable functions write. All of them check the caller (by `auth.uid()`, or through `viewer_moderates_space` for `set_space_info` and `set_space_moderator`) except the three `increment_*_count` counters, which have no owner. None tells a connector from a browser.

### The prompt against the code

| The prompt says | Found |
| --- | --- |
| Read the site's client id from configuration | The browser carries no `client_id`, so there is none to read: "has a `client_id`" |
| `builds.user_id` | The owner column is `builds.creator_id` |
| "the equivalent post columns" | `openbuild_posts.author_id`, plus `is_hidden`, `pinned`, `answered` |
| Confirm `withSupabase` verifies signature, issuer, expiry and audience | Signature and expiry yes; issuer and audience **no**, because `index.ts` passes no options |
| pgTAP under `supabase/tests/` | pgTAP is not installed here or used by the repo's SQL tests: they are plain SQL with `DO` blocks run by `supabase/tests/local/run.sh`. MC-01's follow that convention |
| "real tokens" for the principal matrix | Deno tests use real signed JWTs (a local ES256 key set as `SUPABASE_JWKS`) through the real middleware; the SQL tests set `request.jwt.claims` as PostgREST does. No live token is used |
| Baseline | `deno test` on `supabase/functions/mcp/`: 158 pass, 1 fails before any change (`EX-P19: what extract keeps from BUILDGALLERY_EXTRACTOR.md`, the file it reads is gone) |

## Plan

- Part 1: migration `20261224120000_mc01_connector_writes.sql`: `public.is_connector()`; on every RLS table in `public` except `import_sessions`, restrictive INSERT, UPDATE and DELETE policies that refuse a connector token; the same on `storage.objects` except the `imports` bucket; `public.refuse_connector()` put first in the body of every callable `security definer` function that writes (read from the live definition, not pasted); `getCaller` returns no caller for a connector token -> verified by: `supabase/tests/mc01-connector.sql` on the local replay (connector refused, browser allowed, per route) and a Deno test of `getCaller`'s claim check.
- Part 2: migration `20261224120100_mc01_blocked_grants.sql`: `public.blocked_grants`, `public.connector_blocked()` (tokens issued before the block are refused), a restrictive policy on every RLS table and on `storage.objects`; `revokeApp` in `src/lib/settings/apps.ts` writes the block before revoking the grant -> verified by: the SQL test's blocked principal, a vitest for `revokeApp`.
- Part 3: `/connect` passes `audience: "authenticated"` and the issuer to `withSupabase`, refuses a token without `client_id`, asks `connector_blocked`, validates `Origin` against `_shared/origins.ts` and answers CORS with `Mcp-Method`, `Mcp-Name`, `MCP-Protocol-Version` -> verified by: `supabase/functions/mcp/connect.test.ts` with real signed tokens.
- Part 4: migration `20261224120200_mc01_definer_functions.sql`: `pg_temp` last in every `public` definer `search_path` that is not `''`; `PUBLIC` execute revoked from every definer function (explicit grants kept), and from `anon` and `authenticated` on definer triggers -> verified by: the SQL test (triggers still fire; grants as expected) and a catalogue check in the same file.
- Part 5: the principal matrix: anonymous, A browser, A connector, B connector, a blocked grant, across `builds`, `openbuild_posts`, `create_post`, `set_post_answered`, `use_post_suggestion`, `use_build_suggestion`, `import_sessions` and storage -> verified by: `supabase/tests/local/run.sh` with the three migrations, twice each, and `deno test`.
