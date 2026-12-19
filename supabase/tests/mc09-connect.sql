-- =============================================================================
-- MC-09 — what a connected tool may do
-- =============================================================================
-- Proves, in Postgres, what 20261230120000_mc09_connect.sql claims:
--
--   1. no row is the defaults: send and compose on, read and prepare off; builds:read needs no switch
--   2. the switches are the builder's: the browser reads and writes its own rows and never another builder's; a
--      connected tool can neither read, insert, update nor delete them, so it cannot grant itself a switch
--   3. connector_switches() answers the caller's own tool's switches, and a switch turned off answers off at once
--   4. connector_may: the switch and the token; a token with none of the series' scopes is decided by the switch, a
--      token with them must carry the one asked for and its switch must be on; the browser always may
--   5. Send to your Sources off refuses a tool's import_begin (BGSWT, naming the scope); on, it goes through
--   6. Compose drafts off refuses a tool's declare_draft_file and a composed_drafts write; on, they go through
--   7. Read your Sources: MC-08's reads follow the switch underneath (sources the tool did not send are hidden)
--   8. the browser is never stopped by a switch
--
-- USAGE, on a local database only:
--   supabase/tests/local/replay.sh mc09 supabase/migrations/20261230120000_mc09_connect.sql
--   psql -X -v ON_ERROR_STOP=1 -d mc09 -f supabase/tests/mc09-connect.sql
--
-- Everything runs in one transaction and is rolled back.
-- =============================================================================
\set ON_ERROR_STOP on
BEGIN;

CREATE FUNCTION pg_temp.become(_sub uuid, _client text DEFAULT NULL, _scope text DEFAULT NULL) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE
  _claims jsonb := jsonb_build_object(
    'iss', 'https://zybdotagjwektucfdkri.supabase.co/auth/v1', 'aud', 'authenticated', 'sub', _sub,
    'role', 'authenticated', 'iat', extract(epoch FROM now())::bigint - 60,
    'exp', extract(epoch FROM now())::bigint + 3600);
BEGIN
  IF _client IS NOT NULL THEN _claims := _claims || jsonb_build_object('client_id', _client); END IF;
  IF _scope IS NOT NULL THEN _claims := _claims || jsonb_build_object('scope', _scope); END IF;
  PERFORM set_config('request.jwt.claims', _claims::text, true);
END;
$$;

CREATE FUNCTION pg_temp.check(_ok boolean, _label text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF _ok IS NOT TRUE THEN RAISE EXCEPTION 'MC-09 FAILED: %', _label; END IF;
  RAISE NOTICE 'ok  %', _label;
END;
$$;

CREATE FUNCTION pg_temp.state(_sql text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE _sql;
  RETURN 'none';
EXCEPTION WHEN OTHERS THEN
  RETURN SQLSTATE;
END;
$$;

CREATE FUNCTION pg_temp.detail(_sql text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE
  _d text;
BEGIN
  EXECUTE _sql;
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  GET STACKED DIAGNOSTICS _d = PG_EXCEPTION_DETAIL;
  RETURN _d;
END;
$$;

CREATE FUNCTION pg_temp.count_of(_sql text) RETURNS bigint LANGUAGE plpgsql AS $$
DECLARE
  _n bigint;
BEGIN
  EXECUTE format('SELECT count(*) FROM (%s) q', _sql) INTO _n;
  RETURN _n;
EXCEPTION WHEN OTHERS THEN
  RETURN -1;
END;
$$;

CREATE FUNCTION pg_temp.sw(_key text) RETURNS boolean LANGUAGE sql AS $$ SELECT (public.connector_switches() ->> _key)::boolean $$;

DO $$ BEGIN EXECUTE format('GRANT USAGE ON SCHEMA %I TO anon, authenticated', pg_my_temp_schema()::regnamespace); END $$;

CREATE TEMP TABLE ids AS SELECT
  'a0000000-0000-4000-8000-0000000009aa'::uuid AS a,
  'b0000000-0000-4000-8000-0000000009bb'::uuid AS b,
  'd0000000-0000-4000-8000-0000000009a1'::uuid AS a_draft;
GRANT SELECT ON ids TO anon, authenticated;

INSERT INTO auth.users (id, email, invited_at) SELECT a, 'mc09a@example.com', now() FROM ids ON CONFLICT DO NOTHING;
INSERT INTO auth.users (id, email, invited_at) SELECT b, 'mc09b@example.com', now() FROM ids ON CONFLICT DO NOTHING;
INSERT INTO public.builds (id, creator_id, slug, title, shape, status) SELECT a_draft, a, 'mc09-a-draft', 'A draft', 'app', 'draft' FROM ids;
INSERT INTO public.import_sources (user_id, client_id, tool, title) SELECT a, 'claude', 'Claude', 'Sent by Claude' FROM ids;
INSERT INTO public.import_sources (user_id, client_id, tool, title) SELECT a, 'cursor', 'Cursor', 'Sent by Cursor' FROM ids;
INSERT INTO public.connector_permissions (user_id, client_id, sources_read) SELECT b, 'claude', true FROM ids;

SET ROLE authenticated;

-- 1. Defaults ------------------------------------------------------------------
SELECT pg_temp.become(a, 'claude') FROM ids;
SELECT pg_temp.check(pg_temp.sw('sources_write') AND pg_temp.sw('drafts_write') AND NOT pg_temp.sw('sources_read') AND NOT pg_temp.sw('proposals_write'),
  '1 no row: send and compose on, read and prepare off');
SELECT pg_temp.check(public.connector_switch_on('builds:read') AND NOT public.connector_switch_on('anything:else'),
  '1 builds:read needs no switch; an unknown scope is off');
SELECT pg_temp.check(NOT pg_temp.sw('sources_read'), '1 B''s row for the same client id is not A''s');

-- 2. The builder's own -----------------------------------------------------------
SELECT pg_temp.become(a) FROM ids;
INSERT INTO public.connector_permissions (user_id, client_id, sources_write, drafts_write, sources_read, proposals_write)
SELECT a, 'claude', true, true, false, false FROM ids;
SELECT pg_temp.check(pg_temp.count_of('SELECT 1 FROM public.connector_permissions') = 1, '2 the browser reads its own rows, and not B''s');
SELECT pg_temp.check(pg_temp.state($$INSERT INTO public.connector_permissions (user_id, client_id) SELECT b, 'x' FROM ids$$) = '42501',
  '2 the browser cannot write B''s switches');
SELECT pg_temp.become(a, 'claude') FROM ids;
SELECT pg_temp.check(pg_temp.count_of('SELECT 1 FROM public.connector_permissions') = 0, '2 a connected tool cannot read the switches');
SELECT pg_temp.check(pg_temp.state($$UPDATE public.connector_permissions SET sources_read = true$$) IN ('none', '42501')
  AND (SELECT NOT pg_temp.sw('sources_read')), '2 ... nor turn one on');
SELECT pg_temp.check(pg_temp.state($$INSERT INTO public.connector_permissions (user_id, client_id, sources_read) SELECT a, 'cursor', true FROM ids$$) = '42501',
  '2 ... nor insert a row');
SELECT pg_temp.check(pg_temp.state($$DELETE FROM public.connector_permissions$$) IN ('none', '42501'), '2 ... nor delete one');
RESET ROLE;
SELECT pg_temp.check((SELECT count(*) FROM public.connector_permissions WHERE user_id = (SELECT a FROM ids)) = 1
  AND (SELECT NOT sources_read FROM public.connector_permissions WHERE user_id = (SELECT a FROM ids) AND client_id = 'claude'),
  '2 the row is as the builder left it');
SET ROLE authenticated;

-- 3. connector_switches, on the next call ------------------------------------------
SELECT pg_temp.become(a) FROM ids;
UPDATE public.connector_permissions SET sources_read = true, updated_at = now() WHERE client_id = 'claude';
SELECT pg_temp.become(a, 'claude') FROM ids;
SELECT pg_temp.check(pg_temp.sw('sources_read'), '3 a switch the builder turns on answers on');
SELECT pg_temp.become(a, 'cursor') FROM ids;
SELECT pg_temp.check(NOT pg_temp.sw('sources_read'), '3 ... for that tool only');

-- 4. connector_may ---------------------------------------------------------------
SELECT pg_temp.become(a, 'claude') FROM ids;
SELECT pg_temp.check(public.connector_may('sources:read'), '4 no scopes on the token: the switch decides (on)');
SELECT pg_temp.become(a, 'claude', 'openid sources:write drafts:write') FROM ids;
SELECT pg_temp.check(NOT public.connector_may('sources:read') AND public.connector_may('sources:write'),
  '4 a token with the scopes must carry the one asked for');
SELECT pg_temp.become(a, 'claude', 'sources:write drafts:write sources:read') FROM ids;
SELECT pg_temp.check(public.connector_may('sources:read'), '4 scope and switch on: yes');
SELECT pg_temp.become(a) FROM ids;
UPDATE public.connector_permissions SET sources_read = false WHERE client_id = 'claude';
SELECT pg_temp.become(a, 'claude', 'sources:write drafts:write sources:read') FROM ids;
SELECT pg_temp.check(NOT public.connector_may('sources:read'), '4 the scope on the token, the switch off: no');
SELECT pg_temp.become(a) FROM ids;
SELECT pg_temp.check(public.connector_may('sources:read') AND public.connector_may('proposals:write'), '4 the browser always may');

-- 5. Send to your Sources ------------------------------------------------------------
UPDATE public.connector_permissions SET sources_write = false WHERE client_id = 'claude';
SELECT pg_temp.become(a, 'claude') FROM ids;
SELECT pg_temp.check(pg_temp.state($$SELECT public.import_begin('claude')$$) = 'BGSWT', '5 send off: import_begin is refused');
SELECT pg_temp.check(pg_temp.detail($$SELECT public.import_begin('claude')$$)::jsonb ->> 'scope' = 'sources:write', '5 ... naming the switch');
SELECT pg_temp.become(a, 'cursor') FROM ids;
SELECT pg_temp.check(pg_temp.state($$SELECT public.import_begin('cursor')$$) = 'none', '5 another tool, its default on: it goes through');
SELECT pg_temp.become(a) FROM ids;
UPDATE public.connector_permissions SET sources_write = true WHERE client_id = 'claude';
SELECT pg_temp.become(a, 'claude') FROM ids;
SELECT pg_temp.check(pg_temp.state($$SELECT public.import_begin('claude')$$) = 'none', '5 send on again: it goes through on the next call');

-- 6. Compose drafts ------------------------------------------------------------------
SELECT pg_temp.become(a) FROM ids;
UPDATE public.connector_permissions SET drafts_write = false WHERE client_id = 'claude';
SELECT pg_temp.become(a, 'claude') FROM ids;
SELECT pg_temp.check(pg_temp.state(format($$SELECT public.declare_draft_file(%L, 'a.png', 'image/png', 10, %L)$$, (SELECT a_draft FROM ids), repeat('a', 64))) = 'BGSWT',
  '6 compose off: declare_draft_file is refused');
-- A tool writes composed_drafts only through MC-06's definer functions, which run as the table's owner with the
-- tool's claims: the same here.
RESET ROLE;
SELECT pg_temp.check(pg_temp.state(format($$INSERT INTO public.composed_drafts (build_id, user_id) VALUES (%L, %L)$$, (SELECT a_draft FROM ids), (SELECT a FROM ids))) = 'BGSWT',
  '6 ... and so is a composed_drafts write, inside a definer function');
SET ROLE authenticated;
SELECT pg_temp.become(a) FROM ids;
UPDATE public.connector_permissions SET drafts_write = true WHERE client_id = 'claude';
SELECT pg_temp.become(a, 'claude') FROM ids;
SELECT pg_temp.check(pg_temp.state(format($$SELECT public.declare_draft_file(%L, 'a.png', 'image/png', 10, %L)$$, (SELECT a_draft FROM ids), repeat('a', 64))) <> 'BGSWT',
  '6 compose on: the switch no longer refuses');

-- 7. Read your Sources underneath ------------------------------------------------------
SELECT pg_temp.check(pg_temp.count_of('SELECT 1 FROM public.import_sources') = 1, '7 read off: the tool sees only what it sent');
SELECT pg_temp.become(a) FROM ids;
UPDATE public.connector_permissions SET sources_read = true WHERE client_id = 'claude';
SELECT pg_temp.become(a, 'claude') FROM ids;
SELECT pg_temp.check(pg_temp.count_of('SELECT 1 FROM public.import_sources') = 2, '7 read on: it sees its builder''s Sources');

-- 8. The browser ------------------------------------------------------------------
SELECT pg_temp.become(a) FROM ids;
UPDATE public.connector_permissions SET sources_write = false, drafts_write = false WHERE client_id = 'claude';
SELECT pg_temp.check(pg_temp.state($$SELECT public.import_begin('browser')$$) <> 'BGSWT', '8 the browser is never stopped by a switch');

RESET ROLE;
ROLLBACK;
