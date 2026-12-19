-- =============================================================================
-- MC-08 — reading the hub from any tool
-- =============================================================================
-- Proves, in Postgres, what 20261229120000_mc08_reading_the_hub.sql claims:
--
--   1. connector_may: the browser may; a tool may what its token's scopes say; a token with none of the series'
--      scopes keeps the defaults (send and compose on, read and prepare off)
--   2. log_source_read writes exactly one row per call, with the tool's client_id, the kind, and only the caller's
--      own source ids and group; a connected tool is needed, and Read your Sources (Compose drafts will do for a list
--      of drafts and builds)
--   3. the 61st read in an hour is refused with the limit and when to retry, and refuses only that tool
--   4. rows older than 90 days go when the builder's tool next reads
--   5. the log is the builder's: a tool cannot read it or write it directly; another builder sees none of it
--   6. underneath the server: without sources:read a tool sees only the sources it sent itself and no groups; with
--      it, all of its builder's; never another builder's; the browser is unchanged; a send still writes its source
--   7. group_sources: makes a group by name and reuses it, adds to a group by id, counts what was added, already in
--      and not found; never adds another builder's source or to another builder's group; a suggested group added to
--      becomes the tool's; needs sources:read; a revoked tool is refused
--
-- USAGE, on a local database only:
--   supabase/tests/local/replay.sh mc08 supabase/migrations/20261228120000_mc07_hub.sql \
--     supabase/migrations/20261229120000_mc08_reading_the_hub.sql
--   psql -X -v ON_ERROR_STOP=1 -d mc08 -f supabase/tests/mc08-reading.sql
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
  IF _ok IS NOT TRUE THEN RAISE EXCEPTION 'MC-08 FAILED: %', _label; END IF;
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

DO $$ BEGIN EXECUTE format('GRANT USAGE ON SCHEMA %I TO anon, authenticated', pg_my_temp_schema()::regnamespace); END $$;

CREATE TEMP TABLE ids AS SELECT
  'a0000000-0000-4000-8000-0000000008aa'::uuid AS a,
  'b0000000-0000-4000-8000-0000000008bb'::uuid AS b;
GRANT SELECT ON ids TO anon, authenticated;

INSERT INTO auth.users (id, email, invited_at) SELECT a, 'mc08a@example.com', now() FROM ids ON CONFLICT DO NOTHING;
INSERT INTO auth.users (id, email, invited_at) SELECT b, 'mc08b@example.com', now() FROM ids ON CONFLICT DO NOTHING;

-- Sources are written by import_complete_source in life; here the table's owner writes the rows the test needs.
CREATE TEMP TABLE src (k text PRIMARY KEY, id uuid);
GRANT SELECT ON src TO authenticated;
CREATE FUNCTION pg_temp.put(_k text, _owner uuid, _client text, _title text) RETURNS uuid
LANGUAGE plpgsql AS $$
DECLARE
  _id uuid;
BEGIN
  INSERT INTO public.import_sources (user_id, client_id, tool, title) VALUES (_owner, _client, 'Claude Code', _title) RETURNING id INTO _id;
  INSERT INTO src VALUES (_k, _id);
  RETURN _id;
END;
$$;
CREATE FUNCTION pg_temp.s(_k text) RETURNS uuid LANGUAGE sql AS $$ SELECT id FROM src WHERE k = _k $$;

SELECT pg_temp.put('a1', a, 'claude', 'Build the IHT calculator engine') FROM ids;
SELECT pg_temp.put('a2', a, 'claude', 'Fix the residence band taper') FROM ids;
SELECT pg_temp.put('a3', a, 'cursor', 'Gift timeline chart') FROM ids;
SELECT pg_temp.put('a4', a, NULL, 'Rules research, 2026/27 bands') FROM ids;
SELECT pg_temp.put('b1', b, 'claude', 'B one') FROM ids;
INSERT INTO public.source_groups (id, user_id, name, origin, signature)
SELECT '6c000000-0000-4000-8000-0000000008a1', a, 'Inheritance tax calculator', 'suggested', md5('x') FROM ids;
INSERT INTO public.source_group_members (group_id, source_id, user_id)
SELECT '6c000000-0000-4000-8000-0000000008a1', pg_temp.s('a1'), a FROM ids;
INSERT INTO public.source_groups (id, user_id, name, origin) SELECT '6c000000-0000-4000-8000-0000000008b1', b, 'Theirs', 'builder' FROM ids;

SET ROLE authenticated;

-- ---------------------------------------------------------------------------
-- 1. connector_may
-- ---------------------------------------------------------------------------
SELECT pg_temp.become((SELECT a FROM ids));
SELECT pg_temp.check(public.connector_may('sources:read') AND public.connector_may('proposals:write'), '1 the browser may');
SELECT pg_temp.become((SELECT a FROM ids), 'claude');
SELECT pg_temp.check(public.connector_may('sources:write') AND public.connector_may('drafts:write')
                     AND NOT public.connector_may('sources:read') AND NOT public.connector_may('proposals:write'),
  '1 a token with no series scopes keeps the defaults: send and compose, not read or prepare');
SELECT pg_temp.become((SELECT a FROM ids), 'claude', 'openid email');
SELECT pg_temp.check(NOT public.connector_may('sources:read'), '1 ... other scopes are not series scopes');
-- From MC-09 the builder's switch must be on as well as the scope (supabase/tests/mc09-connect.sql proves the switch);
-- the builder turns Read your Sources on for both tools here. Without MC-09's table the token alone decides, as before.
RESET ROLE;
DO $$ BEGIN
  IF to_regclass('public.connector_permissions') IS NOT NULL THEN
    INSERT INTO public.connector_permissions (user_id, client_id, sources_read)
    SELECT a, c, true FROM ids, unnest(ARRAY['claude', 'cursor']) AS c;
  END IF;
END $$;
SET ROLE authenticated;
SELECT pg_temp.become((SELECT a FROM ids), 'claude', 'openid sources:write sources:read');
SELECT pg_temp.check(public.connector_may('sources:read') AND NOT public.connector_may('drafts:write'),
  '1 a token with series scopes may exactly those');
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', (SELECT a FROM ids), 'role', 'authenticated',
  'client_id', 'claude', 'scopes', jsonb_build_array('sources:read'))::text, true);
SELECT pg_temp.check(public.connector_may('sources:read') AND NOT public.connector_may('sources:write'), '1 ... as a scopes list too');

-- ---------------------------------------------------------------------------
-- 2. One row per read
--
-- A tool without Read your Sources is a token with the other series scopes: from MC-09 a token with none of them is
-- decided by the builder's switch, which this file turns on above.
-- ---------------------------------------------------------------------------
SELECT pg_temp.become((SELECT a FROM ids));
SELECT pg_temp.check(pg_temp.state('SELECT public.log_source_read(''list_sources'')') = 'BGAUT', '2 the browser does not log reads');
SELECT pg_temp.become((SELECT a FROM ids), 'claude', 'sources:write drafts:write');
SELECT pg_temp.check(pg_temp.state('SELECT public.log_source_read(''list_sources'')') = 'BGSCP', '2 a tool without Read your Sources is refused');
SELECT pg_temp.check(pg_temp.state('SELECT public.log_source_read(''list_my_work'')') = 'none',
  '2 ... but may list drafts and builds with Compose drafts');
SELECT pg_temp.check(pg_temp.state(format('SELECT public.log_source_read(''list_my_work'', ARRAY[%L]::uuid[])', pg_temp.s('a1'))) = 'BGSCP',
  '2 ... and names no source while it does');
SELECT pg_temp.become((SELECT a FROM ids), 'claude', 'sources:read');
SELECT pg_temp.check(pg_temp.state('SELECT public.log_source_read(''publish'')') = 'BGARG', '2 an unknown kind is refused');
SELECT pg_temp.check(pg_temp.state(format('SELECT public.log_source_read(''get_source'', ARRAY[%L, %L]::uuid[])',
  pg_temp.s('a2'), pg_temp.s('b1'))) = 'none', '2 a get is logged');
SELECT pg_temp.check(pg_temp.state(format('SELECT public.log_source_read(''list_sources'', ARRAY[%L, %L]::uuid[], %L)',
  pg_temp.s('a1'), pg_temp.s('a2'), '6c000000-0000-4000-8000-0000000008b1')) = 'none', '2 a list is logged');
SELECT pg_temp.become((SELECT a FROM ids));
SELECT pg_temp.check((SELECT count(*) FROM public.source_reads) = 3, '2 each read wrote exactly one row (three reads, three rows)');
SELECT pg_temp.check((SELECT source_ids = ARRAY[pg_temp.s('a2')] AND kind = 'get_source' AND client_id = 'claude' AND group_id IS NULL
                        FROM public.source_reads WHERE kind = 'get_source'),
  '2 ... with the tool, the kind, and only the caller''s own source (B''s id dropped)');
SELECT pg_temp.check((SELECT group_id IS NULL AND cardinality(source_ids) = 2 FROM public.source_reads WHERE kind = 'list_sources'),
  '2 ... another builder''s group is not written down');

-- ---------------------------------------------------------------------------
-- 3. The hour's limit
-- ---------------------------------------------------------------------------
RESET ROLE;
INSERT INTO public.source_reads (user_id, client_id, kind, at)
SELECT a, 'claude', 'list_sources', now() - (n || ' minutes')::interval FROM ids, generate_series(1, 56) n;  -- with the three above, 59 this hour
INSERT INTO public.source_reads (user_id, client_id, kind, at)
SELECT a, 'claude', 'list_sources', now() - interval '61 minutes' FROM ids;
SET ROLE authenticated;
SELECT pg_temp.become((SELECT a FROM ids), 'claude', 'sources:read');
SELECT pg_temp.check((public.log_source_read('list_sources') ->> 'reads_this_hour')::int = 60, '3 the 60th read in the hour is written');
SELECT pg_temp.check(pg_temp.state('SELECT public.log_source_read(''list_sources'')') = 'BGCAP', '3 the 61st is refused');
SELECT pg_temp.check((pg_temp.detail('SELECT public.log_source_read(''list_sources'')')::jsonb ->> 'limit')::int = 60
                     AND (pg_temp.detail('SELECT public.log_source_read(''list_sources'')')::jsonb ->> 'retry_after_seconds')::int BETWEEN 1 AND 3600,
  '3 ... saying the limit and when to retry');
SELECT pg_temp.become((SELECT a FROM ids), 'cursor', 'sources:read');
SELECT pg_temp.check(pg_temp.state('SELECT public.log_source_read(''list_sources'')') = 'none', '3 another tool of the same builder still reads');

-- ---------------------------------------------------------------------------
-- 4. Kept 90 days
-- ---------------------------------------------------------------------------
RESET ROLE;
INSERT INTO public.source_reads (user_id, client_id, kind, at) SELECT a, 'cursor', 'get_source', now() - interval '91 days' FROM ids;
INSERT INTO public.source_reads (user_id, client_id, kind, at) SELECT b, 'claude', 'get_source', now() - interval '91 days' FROM ids;
SET ROLE authenticated;
SELECT pg_temp.become((SELECT a FROM ids), 'cursor', 'sources:read');
SELECT public.log_source_read('list_my_work');
RESET ROLE;
SELECT pg_temp.check(NOT EXISTS (SELECT 1 FROM public.source_reads r, ids WHERE r.user_id = ids.a AND r.at < now() - interval '90 days'),
  '4 the builder''s rows older than 90 days are gone');
SELECT pg_temp.check(EXISTS (SELECT 1 FROM public.source_reads r, ids WHERE r.user_id = ids.b),
  '4 ... and only theirs');
SET ROLE authenticated;

-- ---------------------------------------------------------------------------
-- 5. The log is the builder's
-- ---------------------------------------------------------------------------
SELECT pg_temp.become((SELECT a FROM ids), 'claude', 'sources:read');
SELECT pg_temp.check(pg_temp.count_of('SELECT 1 FROM public.source_reads') = 0, '5 a tool cannot read the log');
SELECT pg_temp.check(pg_temp.state(format('INSERT INTO public.source_reads (user_id, client_id, kind) VALUES (%L, ''claude'', ''get_source'')',
  (SELECT a FROM ids))) = '42501', '5 ... nor write it directly');
SELECT pg_temp.become((SELECT a FROM ids));
SELECT pg_temp.check(pg_temp.state(format('INSERT INTO public.source_reads (user_id, client_id, kind) VALUES (%L, ''claude'', ''get_source'')',
  (SELECT a FROM ids))) = '42501' AND pg_temp.state('DELETE FROM public.source_reads') = '42501',
  '5 the browser cannot write or empty it either');
SELECT pg_temp.check(pg_temp.count_of('SELECT 1 FROM public.source_reads') > 60, '5 the builder reads their log');
SELECT pg_temp.become((SELECT b FROM ids));
SELECT pg_temp.check(pg_temp.count_of(format('SELECT 1 FROM public.source_reads WHERE user_id = %L', (SELECT a FROM ids))) = 0,
  '5 another builder sees none of it');

-- ---------------------------------------------------------------------------
-- 6. The switch, underneath
-- ---------------------------------------------------------------------------
SELECT pg_temp.become((SELECT a FROM ids), 'claude', 'sources:write drafts:write');
SELECT pg_temp.check(pg_temp.count_of('SELECT 1 FROM public.import_sources') = 2, '6 without Read your Sources a tool sees only the two sources it sent');
SELECT pg_temp.check(pg_temp.count_of('SELECT 1 FROM public.source_groups') = 0
                     AND pg_temp.count_of('SELECT 1 FROM public.source_group_members') = 0, '6 ... and no groups');
SELECT pg_temp.become((SELECT a FROM ids), 'claude', 'sources:read');
SELECT pg_temp.check(pg_temp.count_of('SELECT 1 FROM public.import_sources') = 4, '6 with it, all four of its builder''s');
SELECT pg_temp.check(pg_temp.count_of('SELECT 1 FROM public.source_groups') = 1, '6 ... and their group, never B''s');
SELECT pg_temp.become((SELECT a FROM ids));
SELECT pg_temp.check(pg_temp.count_of('SELECT 1 FROM public.import_sources') = 4
                     AND pg_temp.count_of('SELECT 1 FROM public.source_groups') = 1, '6 the browser is unchanged');

-- A send from a tool without Read your Sources still writes its source and gets it back: MC-05's
-- import_complete_source is invoker, and an INSERT ... RETURNING must pass the SELECT policies. The pipe's flag stands
-- in for the function here.
SELECT pg_temp.become((SELECT a FROM ids), 'claude', 'sources:write drafts:write');
SELECT set_config('openbuilds.import_pipe', 'on', true);
SELECT pg_temp.check(pg_temp.state(format(
  'INSERT INTO public.import_sources (user_id, client_id, title) VALUES (%L, ''claude'', ''Sent now'') RETURNING id',
  (SELECT a FROM ids))) = 'none', '6 a send from a tool without the switch writes its source and reads it back');
SELECT pg_temp.check(pg_temp.state(format(
  'INSERT INTO public.import_sources (user_id, client_id, title) VALUES (%L, ''cursor'', ''Not its own'') RETURNING id',
  (SELECT a FROM ids))) = '42501', '6 ... but never a row another tool sent');
SELECT set_config('openbuilds.import_pipe', '', true);

-- ---------------------------------------------------------------------------
-- 7. group_sources
-- ---------------------------------------------------------------------------
SELECT pg_temp.become((SELECT a FROM ids), 'claude', 'sources:write drafts:write');
SELECT pg_temp.check(pg_temp.state(format('SELECT public.group_sources(ARRAY[%L]::uuid[], NULL, ''Mine'')', pg_temp.s('a2'))) = 'BGSCP',
  '7 a tool without Read your Sources cannot group');
SELECT pg_temp.become((SELECT a FROM ids), 'claude', 'sources:read');
SELECT pg_temp.check(pg_temp.state(format('SELECT public.group_sources(ARRAY[%L]::uuid[])', pg_temp.s('a2'))) = 'BGARG'
                     AND pg_temp.state(format('SELECT public.group_sources(ARRAY[%L]::uuid[], %L, ''Both'')', pg_temp.s('a2'),
                       '6c000000-0000-4000-8000-0000000008a1')) = 'BGARG'
                     AND pg_temp.state('SELECT public.group_sources(''{}''::uuid[], NULL, ''Empty'')') = 'BGARG'
                     AND pg_temp.state(format('SELECT public.group_sources(ARRAY[%L]::uuid[], NULL, ''   '')', pg_temp.s('a2'))) = 'BGARG',
  '7 one of a group or a name, some ids, and a name with letters in it');
CREATE TEMP TABLE made AS
SELECT public.group_sources(ARRAY[(SELECT id FROM src WHERE k = 'a2'), (SELECT id FROM src WHERE k = 'a3'), (SELECT id FROM src WHERE k = 'b1')],
                            NULL, ' Gift  chart work ') AS r;
SELECT pg_temp.check((SELECT (r ->> 'created')::boolean AND (r ->> 'added')::int = 2 AND (r ->> 'not_found')::int = 1
                             AND r ->> 'name' = 'Gift chart work' FROM made),
  '7 a new group by name: two of A''s added, B''s source not found');
SELECT pg_temp.check((SELECT r ->> 'group_id' FROM made) =
  (public.group_sources(ARRAY[pg_temp.s('a2'), pg_temp.s('a4')], NULL, 'gift CHART work') ->> 'group_id'),
  '7 ... the same name again is the same group (case ignored)');
SELECT pg_temp.check((public.group_sources(ARRAY[pg_temp.s('a2'), pg_temp.s('a4')], NULL, 'Gift chart work') ->> 'already')::int = 2,
  '7 ... and a retry adds nothing twice');
SELECT pg_temp.check(pg_temp.state(format('SELECT public.group_sources(ARRAY[%L]::uuid[], %L)', pg_temp.s('a2'),
  '6c000000-0000-4000-8000-0000000008b1')) = 'BGNOF', '7 B''s group cannot be added to');
SELECT pg_temp.check((public.group_sources(ARRAY[pg_temp.s('a3')], '6c000000-0000-4000-8000-0000000008a1') ->> 'added')::int = 1,
  '7 a source added to a group by id');
SELECT pg_temp.become((SELECT a FROM ids));
SELECT pg_temp.check((SELECT origin = 'tool' AND client_id = 'claude' FROM public.source_groups WHERE id = '6c000000-0000-4000-8000-0000000008a1'),
  '7 ... a suggested group added to is the tool''s now, so the suggestion leaves it alone');
SELECT pg_temp.check((SELECT origin = 'tool' AND client_id = 'claude' FROM public.source_groups WHERE name = 'Gift chart work'),
  '7 ... a group the tool named is the tool''s');
SELECT pg_temp.check(NOT EXISTS (SELECT 1 FROM public.source_group_members WHERE source_id = pg_temp.s('b1')),
  '7 B''s source is in no group of A''s');
RESET ROLE;
INSERT INTO public.blocked_grants (user_id, client_id, blocked_at) SELECT a, 'claude', now() + interval '1 minute' FROM ids;
SET ROLE authenticated;
SELECT pg_temp.become((SELECT a FROM ids), 'claude', 'sources:read');
SELECT pg_temp.check(pg_temp.state(format('SELECT public.group_sources(ARRAY[%L]::uuid[], NULL, ''Late'')', pg_temp.s('a2'))) = 'BGBLK'
                     AND pg_temp.state('SELECT public.log_source_read(''list_sources'')') = 'BGBLK',
  '7 a revoked tool can neither group nor read');

RESET ROLE;
ROLLBACK;
