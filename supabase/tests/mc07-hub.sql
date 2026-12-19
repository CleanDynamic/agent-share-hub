-- =============================================================================
-- MC-07 — the hub: groups of sources
-- =============================================================================
-- Proves, in Postgres, what 20261228120000_mc07_hub.sql claims:
--
--   1. suggest_source_groups() groups the caller's sources by metadata only: a shared repo, folder or project, or a
--      shared file hash (hints or manifest). Sources that share nothing stay out; times alone never group
--   2. each group carries its reasons as codes, and its name from the project, repo or folder it shares
--   3. it is stable: run again, the same groups stand with the same ids; a new source that shares a key changes the
--      group; a dismissed suggestion stays dismissed and is not suggested again
--   4. a group the builder made is never touched, and its sources are not suggested again
--   5. marking a source deleted removes it from every group
--   6. owner-only: B sees none of A's groups or members, cannot add A's source to B's group nor B's source to A's
--      group, cannot remove A's members; B's suggestion never reads A's sources
--   7. a connected tool cannot call it and cannot write a group or a member directly; a revoked one cannot read them
--
-- USAGE, on a local database only:
--   supabase/tests/local/replay.sh mc07 supabase/migrations/20261228120000_mc07_hub.sql
--   psql -X -v ON_ERROR_STOP=1 -d mc07 -f supabase/tests/mc07-hub.sql
--
-- Everything runs in one transaction and is rolled back.
-- =============================================================================
\set ON_ERROR_STOP on
BEGIN;

CREATE FUNCTION pg_temp.become(_sub uuid, _client text DEFAULT NULL) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE
  _claims jsonb := jsonb_build_object(
    'iss', 'https://zybdotagjwektucfdkri.supabase.co/auth/v1', 'aud', 'authenticated', 'sub', _sub,
    'role', 'authenticated', 'iat', extract(epoch FROM now())::bigint - 60,
    'exp', extract(epoch FROM now())::bigint + 3600);
BEGIN
  IF _client IS NOT NULL THEN
    _claims := _claims || jsonb_build_object('client_id', _client);
  END IF;
  PERFORM set_config('request.jwt.claims', _claims::text, true);
END;
$$;

CREATE FUNCTION pg_temp.check(_ok boolean, _label text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF _ok IS NOT TRUE THEN RAISE EXCEPTION 'MC-07 FAILED: %', _label; END IF;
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

CREATE FUNCTION pg_temp.touched(_sql text) RETURNS integer LANGUAGE plpgsql AS $$
DECLARE
  _n integer;
BEGIN
  EXECUTE _sql;
  GET DIAGNOSTICS _n = ROW_COUNT;
  RETURN _n;
EXCEPTION WHEN OTHERS THEN
  RETURN -1;
END;
$$;

CREATE FUNCTION pg_temp.h(_s text) RETURNS text LANGUAGE sql AS $$ SELECT encode(sha256(convert_to(_s, 'UTF8')), 'hex') $$;

DO $$ BEGIN EXECUTE format('GRANT USAGE ON SCHEMA %I TO anon, authenticated', pg_my_temp_schema()::regnamespace); END $$;

CREATE TEMP TABLE ids AS SELECT
  'a0000000-0000-4000-8000-0000000007aa'::uuid AS a,
  'b0000000-0000-4000-8000-0000000007bb'::uuid AS b;
GRANT SELECT ON ids TO anon, authenticated;

INSERT INTO auth.users (id, email, invited_at) SELECT a, 'mc07a@example.com', now() FROM ids ON CONFLICT DO NOTHING;
INSERT INTO auth.users (id, email, invited_at) SELECT b, 'mc07b@example.com', now() FROM ids ON CONFLICT DO NOTHING;
INSERT INTO public.profiles (id, username) SELECT a, 'mc07_a' FROM ids ON CONFLICT (id) DO NOTHING;
INSERT INTO public.profiles (id, username) SELECT b, 'mc07_b' FROM ids ON CONFLICT (id) DO NOTHING;

-- Sources are written by import_complete_source in life; here the table's owner writes the rows the test needs.
CREATE TEMP TABLE src (k text PRIMARY KEY, id uuid);
GRANT SELECT ON src TO authenticated;
CREATE FUNCTION pg_temp.put(_k text, _owner uuid, _title text, _hints jsonb, _entries jsonb DEFAULT '[]'::jsonb,
                            _at timestamptz DEFAULT now()) RETURNS uuid
LANGUAGE plpgsql AS $$
DECLARE
  _id uuid;
BEGIN
  INSERT INTO public.import_sources (user_id, tool, title, project_hints, entries, created_at, updated_at)
  VALUES (_owner, 'Claude Code', _title, _hints, _entries, _at, _at) RETURNING id INTO _id;
  INSERT INTO src VALUES (_k, _id);
  RETURN _id;
END;
$$;
CREATE FUNCTION pg_temp.s(_k text) RETURNS uuid LANGUAGE sql AS $$ SELECT id FROM src WHERE k = _k $$;
CREATE FUNCTION pg_temp.group_of(_k text) RETURNS uuid LANGUAGE sql AS $$
  SELECT m.group_id FROM public.source_group_members m WHERE m.source_id = pg_temp.s(_k) LIMIT 1 $$;

-- A's sources, as the reference's sample hub: an iht repo (three sessions, one only by a shared file), invoices by a
-- shared file in the manifest, a dance-studio pair by folder, and two that share nothing but overlapping times.
SELECT pg_temp.put('iht1', a, 'Build the IHT calculator engine',
  jsonb_build_object('repo', 'iht-desk', 'file_hashes', jsonb_build_array(pg_temp.h('engine/iht.ts'), pg_temp.h('estates-clean.csv')),
                     'started_at', '2026-11-26T10:00:00Z', 'ended_at', '2026-11-26T12:00:00Z'), '[]', now() - interval '20 days') FROM ids;
SELECT pg_temp.put('iht2', a, 'Fix the residence band taper',
  jsonb_build_object('repo', ' iht-desk ', 'file_hashes', jsonb_build_array(pg_temp.h('engine/iht.ts')),
                     'started_at', '2026-11-26T11:00:00Z', 'ended_at', '2026-11-26T13:00:00Z'), '[]', now() - interval '1 day') FROM ids;
SELECT pg_temp.put('iht3', a, 'Rules research, 2026/27 bands',
  jsonb_build_object('file_hashes', jsonb_build_array(pg_temp.h('estates-clean.csv'))), '[]', now() - interval '3 days') FROM ids;
SELECT pg_temp.put('inv1', a, 'Invoice fields to extract', '{}'::jsonb,
  jsonb_build_array(jsonb_build_object('name', 'invoices.pdf', 'media_type', 'application/pdf', 'size', 10, 'sha256', pg_temp.h('invoices.pdf'))),
  now() - interval '6 days') FROM ids;
SELECT pg_temp.put('inv2', a, 'Invoices to Sheets.json', '{}'::jsonb,
  jsonb_build_array(jsonb_build_object('name', 'invoices.pdf', 'media_type', 'application/pdf', 'size', 10, 'sha256', pg_temp.h('invoices.pdf'))),
  now() - interval '9 days') FROM ids;
SELECT pg_temp.put('dan1', a, 'dance-studio code download', '{"folder": "dance-studio"}'::jsonb) FROM ids;
SELECT pg_temp.put('dan2', a, 'Booking form checks', '{"folder": "dance-studio", "project": "Dance studio bookings"}'::jsonb) FROM ids;
SELECT pg_temp.put('lone1', a, 'Add dark mode', '{"started_at": "2026-12-02T10:00:00Z", "ended_at": "2026-12-02T12:00:00Z"}'::jsonb) FROM ids;
SELECT pg_temp.put('lone2', a, 'Portfolio image sizes', '{"started_at": "2026-12-02T11:00:00Z", "ended_at": "2026-12-02T13:00:00Z"}'::jsonb) FROM ids;
SELECT pg_temp.put('bad', a, 'Odd hints', '{"repo": 42, "file_hashes": "not-a-list"}'::jsonb) FROM ids;
-- B's: the same repo name and the same file as A's. Never grouped with A's.
SELECT pg_temp.put('b1', b, 'B one', jsonb_build_object('repo', 'iht-desk', 'file_hashes', jsonb_build_array(pg_temp.h('engine/iht.ts')))) FROM ids;
SELECT pg_temp.put('b2', b, 'B two', jsonb_build_object('repo', 'iht-desk')) FROM ids;

SET ROLE authenticated;

-- ---------------------------------------------------------------------------
-- 1 and 2. Grouped by metadata only, with reasons and a name
-- ---------------------------------------------------------------------------
SELECT pg_temp.become((SELECT a FROM ids));
SELECT pg_temp.check(public.suggest_source_groups() = 3, '1 A''s sources make three suggested groups');
SELECT pg_temp.check(pg_temp.group_of('iht1') = pg_temp.group_of('iht2') AND pg_temp.group_of('iht2') = pg_temp.group_of('iht3'),
  '1 ... a shared repo (spaces aside) and a shared file make one group of three, one of them through a file alone');
SELECT pg_temp.check(pg_temp.group_of('inv1') = pg_temp.group_of('inv2') AND pg_temp.group_of('inv1') <> pg_temp.group_of('iht1'),
  '1 ... a file hash in the manifest groups the invoices');
SELECT pg_temp.check(pg_temp.group_of('dan1') = pg_temp.group_of('dan2'), '1 ... a shared folder groups the dance studio');
SELECT pg_temp.check(pg_temp.group_of('lone1') IS NULL AND pg_temp.group_of('lone2') IS NULL AND pg_temp.group_of('bad') IS NULL,
  '1 ... overlapping times alone group nothing, and hints of the wrong type are ignored');

SELECT pg_temp.check((SELECT name = 'iht-desk' AND origin = 'suggested' AND signature IS NOT NULL
                         AND reasons @> '[{"code":"same_repo","value":"iht-desk","count":2}]'::jsonb
                         AND reasons @> '[{"code":"shared_files","count":2}]'::jsonb
                         AND reasons @> '[{"code":"overlapping_times","count":2}]'::jsonb
                    FROM public.source_groups WHERE id = pg_temp.group_of('iht1')),
  '2 the iht group: named by its repo, with same repo (2), 2 files in common and overlapping times (2)');
SELECT pg_temp.check((SELECT name = 'Invoices to Sheets.json' AND reasons = '[{"code":"shared_files","count":1}]'::jsonb
                    FROM public.source_groups WHERE id = pg_temp.group_of('inv1')),
  '2 the invoices: no name in the metadata, so the earliest source''s title; 1 file in common');
SELECT pg_temp.check((SELECT name = 'Dance studio bookings' AND reasons @> '[{"code":"same_folder","value":"dance-studio","count":2}]'::jsonb
                    FROM public.source_groups WHERE id = pg_temp.group_of('dan1')),
  '2 the dance studio: a project name wins over the folder, even held by one source');

-- ---------------------------------------------------------------------------
-- 3. Stable; changes follow the metadata; dismissed stays dismissed
-- ---------------------------------------------------------------------------
CREATE TEMP TABLE before AS SELECT k, pg_temp.group_of(k) AS g FROM src WHERE k IN ('iht1', 'inv1', 'dan1');
SELECT pg_temp.check(public.suggest_source_groups() = 3, '3 run again: still three');
SELECT pg_temp.check((SELECT bool_and(pg_temp.group_of(k) = g) FROM before), '3 ... the same groups, the same ids');

RESET ROLE;
SELECT pg_temp.put('iht4', a, 'Edge-case tests', '{"repo": "iht-desk"}'::jsonb) FROM ids;
SET ROLE authenticated;
SELECT pg_temp.become((SELECT a FROM ids));
SELECT pg_temp.check(public.suggest_source_groups() = 3, '3 a fourth iht source: still three groups');
SELECT pg_temp.check(pg_temp.group_of('iht4') = pg_temp.group_of('iht1')
                     AND pg_temp.group_of('iht1') <> (SELECT g FROM before WHERE k = 'iht1')
                     AND (SELECT count(*) FROM public.source_group_members WHERE group_id = pg_temp.group_of('iht1')) = 4,
  '3 ... the iht group is suggested again with four members, and the old one of three is gone');
SELECT pg_temp.check((SELECT count(*) FROM public.source_groups WHERE id = (SELECT g FROM before WHERE k = 'iht1')) = 0,
  '3 ... no stale suggestion left');

UPDATE public.source_groups SET dismissed_at = now() WHERE id = pg_temp.group_of('dan1');
SELECT pg_temp.check(public.suggest_source_groups() = 2, '3 the dance studio dismissed: two stand');
SELECT pg_temp.check((SELECT count(*) FROM public.source_groups WHERE dismissed_at IS NOT NULL) = 1
                     AND (SELECT count(*) FROM public.source_groups WHERE name = 'Dance studio bookings') = 1,
  '3 ... and it is not suggested again');

-- ---------------------------------------------------------------------------
-- 4. A builder's group is never touched
-- ---------------------------------------------------------------------------
INSERT INTO public.source_groups (user_id, name, origin) SELECT a, 'My invoices', 'builder' FROM ids;
DELETE FROM public.source_group_members WHERE source_id IN (pg_temp.s('inv1'), pg_temp.s('inv2'));
INSERT INTO public.source_group_members (group_id, source_id, user_id)
  SELECT g.id, s.id, (SELECT a FROM ids) FROM public.source_groups g, src s WHERE g.name = 'My invoices' AND s.k IN ('inv1', 'inv2');
SELECT pg_temp.check(public.suggest_source_groups() = 1, '4 the invoices in a builder''s group: one suggestion stands (iht)');
SELECT pg_temp.check((SELECT origin FROM public.source_groups WHERE id = pg_temp.group_of('inv1')) = 'builder'
                     AND (SELECT count(*) FROM public.source_group_members WHERE source_id = pg_temp.s('inv1')) = 1,
  '4 ... the builder''s group keeps its sources, and they are in no suggestion');

-- ---------------------------------------------------------------------------
-- 5. A deleted source leaves every group
-- ---------------------------------------------------------------------------
UPDATE public.import_sources SET deleted_at = now() WHERE id = pg_temp.s('inv2');
SELECT pg_temp.check((SELECT count(*) FROM public.source_group_members WHERE source_id = pg_temp.s('inv2')) = 0,
  '5 marking a source deleted removes it from its group');
SELECT pg_temp.check(pg_temp.state(format(
  'INSERT INTO public.source_group_members (group_id, source_id, user_id) VALUES (%L, %L, %L)',
  pg_temp.group_of('iht1'), pg_temp.s('inv2'), (SELECT a FROM ids))) = '42501',
  '5 ... and it cannot be added to a group again');

-- ---------------------------------------------------------------------------
-- 6. Owner-only
-- ---------------------------------------------------------------------------
SELECT pg_temp.become((SELECT b FROM ids));
SELECT pg_temp.check((SELECT count(*) FROM public.source_groups) = 0 AND (SELECT count(*) FROM public.source_group_members) = 0,
  '6 B sees none of A''s groups or members');
SELECT pg_temp.check(public.suggest_source_groups() = 1, '6 B''s suggestion: one group of B''s two');
SELECT pg_temp.check((SELECT count(*) FROM public.source_group_members) = 2
                     AND (SELECT bool_and(source_id IN (pg_temp.s('b1'), pg_temp.s('b2'))) FROM public.source_group_members),
  '6 ... made of B''s sources only, though A''s share its repo and its file');
SELECT pg_temp.check(pg_temp.state(format(
  'INSERT INTO public.source_group_members (group_id, source_id, user_id) SELECT id, %L, %L FROM public.source_groups LIMIT 1',
  pg_temp.s('iht1'), (SELECT b FROM ids))) = '42501', '6 B cannot add A''s source to B''s group');
SELECT pg_temp.check(pg_temp.state(format(
  'INSERT INTO public.source_group_members (group_id, source_id, user_id) VALUES (%L, %L, %L)',
  pg_temp.group_of('iht1'), pg_temp.s('b1'), (SELECT b FROM ids))) = '42501', '6 B cannot add a source to A''s group');
SELECT pg_temp.check(pg_temp.touched('DELETE FROM public.source_group_members WHERE user_id = ''a0000000-0000-4000-8000-0000000007aa''') = 0
                     AND pg_temp.touched('UPDATE public.source_groups SET name = ''x'' WHERE user_id = ''a0000000-0000-4000-8000-0000000007aa''') = 0,
  '6 B cannot remove A''s members or rename A''s groups');
SELECT pg_temp.check(pg_temp.state(format(
  'INSERT INTO public.source_groups (user_id, name) VALUES (%L, ''Theirs'')', (SELECT a FROM ids))) = '42501',
  '6 B cannot make a group for A');

-- ---------------------------------------------------------------------------
-- 7. Connected tools
-- ---------------------------------------------------------------------------
SELECT pg_temp.become((SELECT a FROM ids), 'claude-client');
SELECT pg_temp.check(pg_temp.state('SELECT public.suggest_source_groups()') = '42501', '7 a connected tool cannot suggest');
SELECT pg_temp.check(pg_temp.state(format('INSERT INTO public.source_groups (user_id, name) VALUES (%L, ''Tool'')', (SELECT a FROM ids))) = '42501',
  '7 ... nor make a group directly');
SELECT pg_temp.check(pg_temp.touched('DELETE FROM public.source_group_members') = 0
                     AND pg_temp.touched('UPDATE public.source_groups SET dismissed_at = now()') = 0,
  '7 ... nor remove a member or dismiss a group');
-- Since MC-08 a connected tool reads groups only with Read your Sources (sources:read on its token, and from MC-09 the
-- builder's switch for it, turned on here when MC-09's table is there).
RESET ROLE;
DO $$ BEGIN
  IF to_regclass('public.connector_permissions') IS NOT NULL THEN
    INSERT INTO public.connector_permissions (user_id, client_id, sources_read) SELECT a, 'claude-client', true FROM ids;
  END IF;
END $$;
SET ROLE authenticated;
SELECT set_config('request.jwt.claims', (current_setting('request.jwt.claims')::jsonb || '{"scope": "sources:read"}')::text, true);
SELECT pg_temp.check((SELECT count(*) FROM public.source_groups) > 0, '7 ... with Read your Sources it can read its builder''s groups');
RESET ROLE;
INSERT INTO public.blocked_grants (user_id, client_id, blocked_at) SELECT a, 'claude-client', now() + interval '1 minute' FROM ids;
SET ROLE authenticated;
SELECT pg_temp.become((SELECT a FROM ids), 'claude-client');
SELECT pg_temp.check((SELECT count(*) FROM public.source_groups) = 0 AND (SELECT count(*) FROM public.source_group_members) = 0,
  '7 a revoked tool reads nothing');

RESET ROLE;
ROLLBACK;
