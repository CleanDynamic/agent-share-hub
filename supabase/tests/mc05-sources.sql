-- =============================================================================
-- MC-05 — sources
-- =============================================================================
-- Proves, in Postgres, what 20261226120000_mc05_sources.sql claims:
--
--   1. a raw send produces exactly one source, with client_id from the token, the tool and title the connector gave,
--      the findings, how it arrived and the losses from the import, and the import points at it
--   2. a resend of the same session with new content is a new revision of the same source; the same content again is
--      a duplicate that points at the same source; a send with no session id is a source of its own
--   3. the connector's path is checked: a redacted path outside the caller's own sources/{import}.txt is refused, and
--      a failure writes no source
--   4. deleting: the owner's browser marks it deleted and then clears the path; deleted stays deleted (deleting again
--      keeps the first time); nothing else
--      can be changed; a connected tool cannot delete; a row cannot be inserted or deleted directly; a later revision
--      of a deleted source is a new source; source_id on an import cannot be written directly
--   5. RLS keeps B out of A's sources by every route: select, update, insert, delete, the function with A's import,
--      storage paths through import_raw_overdue
--   6. import_raw_overdue lists the caller's own chunk objects of finished or overdue imports, never sources/ and
--      never another builder's
--
-- USAGE, on a local database only:
--   supabase/tests/local/replay.sh mc05 supabase/migrations/20261226120000_mc05_sources.sql
--   psql -X -v ON_ERROR_STOP=1 -d mc05 -f supabase/tests/mc05-sources.sql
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
  IF _ok IS NOT TRUE THEN RAISE EXCEPTION 'MC-05 FAILED: %', _label; END IF;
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

-- Rows a statement touched, or -1 when it raised.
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
  'a0000000-0000-4000-8000-0000000005aa'::uuid AS a,
  'b0000000-0000-4000-8000-0000000005bb'::uuid AS b;
GRANT SELECT ON ids TO anon, authenticated;
CREATE TEMP TABLE got (k text PRIMARY KEY, v jsonb);
GRANT ALL ON got TO authenticated;

INSERT INTO auth.users (id, email, invited_at) SELECT a, 'mc05a@example.com', now() FROM ids ON CONFLICT DO NOTHING;
INSERT INTO auth.users (id, email, invited_at) SELECT b, 'mc05b@example.com', now() FROM ids ON CONFLICT DO NOTHING;
INSERT INTO public.profiles (id, username) SELECT a, 'mc05_a' FROM ids ON CONFLICT (id) DO NOTHING;
INSERT INTO public.profiles (id, username) SELECT b, 'mc05_b' FROM ids ON CONFLICT (id) DO NOTHING;

-- One send, through MC-02's functions and MC-05's: begin, one chunk, seal, complete with its source.
CREATE FUNCTION pg_temp.send(_key text, _text text, _session text DEFAULT NULL, _path text DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql AS $$
DECLARE
  _id uuid;
  _l jsonb;
  _r jsonb;
BEGIN
  _id := (public.import_begin('claude-code', NULL, 'notes.jsonl') ->> 'id')::uuid;
  PERFORM public.import_append(_id, 1, pg_temp.h(_text), pg_temp.h('stored:' || _text), 1000, 1000,
                               '[{"kind":"openai_key","count":1}]'::jsonb);
  _l := public.import_seal(_id, 1);
  INSERT INTO got VALUES (_key, jsonb_build_object('id', _id)) ON CONFLICT (k) DO UPDATE SET v = excluded.v;
  _r := public.import_complete_source(_id, (_l ->> 'lease')::uuid, 'parsed',
    jsonb_build_object('total_chars', 1000, 'secret_findings', '[{"kind":"openai_key","count":1}]'::jsonb,
      'content_hash', pg_temp.h(_text), 'reader_id', 'claude', 'detection_reason', '3 messages',
      'proposal', '{"summary":{"turn_count":3},"provenance":{"source_kind":"session_log","declared_coverage":"whole","source_coverage":"whole","transport_complete":true,"known_losses":["secrets_removed","not_a_code"]}}'::jsonb)
      || CASE WHEN _session IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('source_session_id', _session) END,
    jsonb_build_object('title', 'Build the IHT calculator engine ' || _key, 'tool', 'Claude Code',
      'entries', jsonb_build_array(jsonb_build_object('name', 'notes.jsonl', 'media_type', 'text/plain', 'size', 1000, 'sha256', pg_temp.h(_text))),
      'redacted_path', coalesce(_path, (SELECT auth.uid())::text || '/sources/' || _id::text || '.txt')));
  UPDATE got SET v = v || _r WHERE k = _key;
  RETURN _r;
END;
$$;

CREATE FUNCTION pg_temp.id(_key text) RETURNS uuid LANGUAGE sql AS $$ SELECT (v ->> 'id')::uuid FROM got WHERE k = _key $$;
CREATE FUNCTION pg_temp.src(_key text) RETURNS uuid LANGUAGE sql AS $$ SELECT (v ->> 'source_id')::uuid FROM got WHERE k = _key $$;

SET ROLE authenticated;

-- ---------------------------------------------------------------------------
-- 1. A raw send is exactly one source
-- ---------------------------------------------------------------------------
SELECT pg_temp.become((SELECT a FROM ids), 'claude-code-client');
SELECT pg_temp.check(pg_temp.send('one', 'first text', 'sess-1') ->> 'state' = 'parsed', '1 A''s send is parsed');
SELECT pg_temp.check((SELECT count(*) FROM public.import_sources) = 1, '1 ... and is exactly one source');
SELECT pg_temp.check((SELECT source_id FROM public.import_sessions WHERE id = pg_temp.id('one')) = pg_temp.src('one'),
  '1 ... and the import points at it');
SELECT pg_temp.check((SELECT client_id = 'claude-code-client' AND tool = 'Claude Code' AND source_kind = 'session_log'
                         AND source_session_id = 'sess-1' AND revision = 1 AND title = 'Build the IHT calculator engine one'
                         AND secret_findings = '[{"kind":"openai_key","count":1}]'::jsonb
                         AND known_losses = '["secrets_removed"]'::jsonb
                         AND jsonb_array_length(entries) = 1 AND project_hints = '{}'::jsonb
                         AND redacted_path = (SELECT a FROM ids)::text || '/sources/' || pg_temp.id('one')::text || '.txt'
                         AND raw_expires_at = (SELECT expires_at FROM public.import_sessions WHERE id = pg_temp.id('one'))
                         AND deleted_at IS NULL
                    FROM public.import_sources WHERE id = pg_temp.src('one')),
  '1 ... client_id from the token, the tool, how it arrived, the session, findings by kind, known codes only, the manifest, the path, the raw expiry');

-- ---------------------------------------------------------------------------
-- 2. Revisions and duplicates
-- ---------------------------------------------------------------------------
SELECT pg_temp.check(pg_temp.send('two', 'second text', 'sess-1') ->> 'source_revision' = '2', '2 the same session with new content is revision 2');
SELECT pg_temp.check(pg_temp.src('two') = pg_temp.src('one'), '2 ... of the same source');
SELECT pg_temp.check((SELECT count(*) FROM public.import_sources) = 1, '2 ... still one source');
SELECT pg_temp.check((SELECT revision = 2 AND redacted_path LIKE '%' || pg_temp.id('two')::text || '.txt' AND title LIKE '%two'
                       FROM public.import_sources WHERE id = pg_temp.src('one')),
  '2 ... which now names revision 2 and its own copy');
SELECT pg_temp.check(pg_temp.send('again', 'second text', 'sess-1') ->> 'state' = 'duplicate', '2 the same content again is a duplicate');
SELECT pg_temp.check(pg_temp.src('again') = pg_temp.src('one')
                 AND (SELECT source_id FROM public.import_sessions WHERE id = pg_temp.id('again')) = pg_temp.src('one'),
  '2 ... pointing at the same source');
SELECT pg_temp.check(pg_temp.send('loose', 'text with no session') ->> 'state' = 'parsed', '2 a send with no session id is parsed');
SELECT pg_temp.check(pg_temp.src('loose') <> pg_temp.src('one')
                 AND (SELECT revision FROM public.import_sources WHERE id = pg_temp.src('loose')) = 1,
  '2 a send with no session id is a source of its own, revision 1');
SELECT pg_temp.check((SELECT count(*) FROM public.import_sources) = 2, '2 two sends of two sources: two sources');

-- ---------------------------------------------------------------------------
-- 3. The connector's arguments are checked; a failure writes nothing
-- ---------------------------------------------------------------------------
SELECT pg_temp.check(pg_temp.state($$SELECT pg_temp.send('elsewhere', 'path text', NULL, (SELECT b FROM ids)::text || '/sources/x.txt')$$) = 'BGARG',
  '3 a path outside the caller''s own sources/{import}.txt is refused');
SELECT pg_temp.check(pg_temp.state($$SELECT pg_temp.send('chunkpath', 'path text 2', NULL, (SELECT a FROM ids)::text || '/' || gen_random_uuid() || '/1.txt')$$) = 'BGARG',
  '3 ... as is a chunk path');
SELECT pg_temp.check((SELECT count(*) FROM public.import_sources) = 2, '3 ... and neither wrote a source');
DO $$
DECLARE _id uuid; _l jsonb;
BEGIN
  _id := (public.import_begin('claude-code') ->> 'id')::uuid;
  PERFORM public.import_append(_id, 1, pg_temp.h('f'), pg_temp.h('stored:f'), 10, 10, '[]'::jsonb);
  _l := public.import_seal(_id, 1);
  INSERT INTO got VALUES ('failed', jsonb_build_object('id', _id) || public.import_complete_source(_id, (_l ->> 'lease')::uuid, 'failed', '{"error":"no"}'));
END $$;
SELECT pg_temp.check((SELECT v ->> 'state' FROM got WHERE k = 'failed') = 'failed'
                 AND (SELECT source_id IS NULL FROM public.import_sessions WHERE id = pg_temp.id('failed'))
                 AND (SELECT count(*) FROM public.import_sources) = 2,
  '3 a failed finish writes no source');

-- ---------------------------------------------------------------------------
-- 4. Deleting
-- ---------------------------------------------------------------------------
-- The connected tool: nothing.
SELECT pg_temp.check(pg_temp.state(format($$UPDATE public.import_sources SET deleted_at = now() WHERE id = %L$$, pg_temp.src('loose'))) = '42501',
  '4 a connected tool cannot delete a source');
SELECT pg_temp.check(pg_temp.state(format($$INSERT INTO public.import_sources (user_id, title) VALUES (%L, 'made up')$$, (SELECT a FROM ids))) = '42501',
  '4 a source cannot be inserted directly');
SELECT pg_temp.check(pg_temp.touched(format($$DELETE FROM public.import_sources WHERE id = %L$$, pg_temp.src('loose'))) = -1,
  '4 a source row cannot be deleted');
SELECT pg_temp.check(pg_temp.state(format($$UPDATE public.import_sessions SET source_id = NULL WHERE id = %L$$, pg_temp.id('one'))) = '42501',
  '4 an import''s source_id cannot be written directly');

-- The builder's browser: mark, then clear the path.
SELECT pg_temp.become((SELECT a FROM ids));
SELECT pg_temp.check(pg_temp.state(format($$UPDATE public.import_sources SET title = 'renamed' WHERE id = %L$$, pg_temp.src('loose'))) = '42501',
  '4 nothing but deleting can be changed');
SELECT pg_temp.check(pg_temp.state(format($$UPDATE public.import_sources SET redacted_path = NULL WHERE id = %L$$, pg_temp.src('loose'))) = '42501',
  '4 the path is not cleared from a source still kept');
SELECT pg_temp.check(pg_temp.touched(format($$UPDATE public.import_sources SET deleted_at = '2000-01-01' WHERE id = %L$$, pg_temp.src('loose'))) = 1,
  '4 the owner marks it deleted');
SELECT pg_temp.check((SELECT deleted_at > now() - interval '1 minute' FROM public.import_sources WHERE id = pg_temp.src('loose')),
  '4 ... at the server''s time, not the caller''s');
SELECT pg_temp.check(pg_temp.touched(format($$UPDATE public.import_sources SET redacted_path = NULL WHERE id = %L$$, pg_temp.src('loose'))) = 1,
  '4 ... and clears the path once the object is gone');
SELECT pg_temp.check(pg_temp.state(format($$UPDATE public.import_sources SET deleted_at = NULL WHERE id = %L$$, pg_temp.src('loose'))) = '42501',
  '4 deleted stays deleted');
INSERT INTO got SELECT 'loose-at', to_jsonb(deleted_at) FROM public.import_sources WHERE id = pg_temp.src('loose');
SELECT pg_temp.check(pg_temp.touched(format($$UPDATE public.import_sources SET deleted_at = '2001-01-01' WHERE id = %L$$, pg_temp.src('loose'))) = 1,
  '4 deleting again is allowed (a retry that removes copies left behind)');
SELECT pg_temp.check((SELECT to_jsonb(deleted_at) FROM public.import_sources WHERE id = pg_temp.src('loose')) = (SELECT v FROM got WHERE k = 'loose-at'),
  '4 ... and keeps the first time');
SELECT pg_temp.check(pg_temp.state(format($$UPDATE public.import_sources SET redacted_path = %L WHERE id = %L$$,
                                        (SELECT a FROM ids)::text || '/sources/' || pg_temp.id('one')::text || '.txt', pg_temp.src('loose'))) = '42501',
  '4 a path cannot be put back');
-- The import that made it keeps its proposal: a draft made from it keeps its text.
SELECT pg_temp.check((SELECT proposal IS NOT NULL AND source_id = pg_temp.src('loose') FROM public.import_sessions WHERE id = pg_temp.id('loose')),
  '4 the import keeps its proposal and still names the deleted source');

-- A later revision of a deleted source is a new source.
SELECT pg_temp.check(pg_temp.touched(format($$UPDATE public.import_sources SET deleted_at = now() WHERE id = %L$$, pg_temp.src('one'))) = 1,
  '4 the session''s source is deleted');
SELECT pg_temp.become((SELECT a FROM ids), 'claude-code-client');
SELECT pg_temp.check(pg_temp.send('three', 'third text', 'sess-1') ->> 'source_revision' = '3', '4 the session sent again is revision 3');

SELECT pg_temp.check(pg_temp.src('three') <> pg_temp.src('one')
                 AND (SELECT revision = 3 AND deleted_at IS NULL FROM public.import_sources WHERE id = pg_temp.src('three')),
  '4 ... of a new source, not the deleted one');

-- ---------------------------------------------------------------------------
-- 5. B never reaches A's sources
-- ---------------------------------------------------------------------------
SELECT pg_temp.become((SELECT b FROM ids));
SELECT pg_temp.check((SELECT count(*) FROM public.import_sources) = 0, '5 B''s browser lists none of A''s sources');
SELECT pg_temp.check((SELECT count(*) FROM public.import_sources WHERE id = pg_temp.src('three')) = 0, '5 ... nor reads one by id');
SELECT pg_temp.check(pg_temp.touched(format($$UPDATE public.import_sources SET deleted_at = now() WHERE id = %L$$, pg_temp.src('three'))) = 0,
  '5 ... nor deletes one');
SELECT pg_temp.check(pg_temp.state(format($$INSERT INTO public.import_sources (user_id) VALUES (%L)$$, (SELECT a FROM ids))) = '42501',
  '5 ... nor writes one as A');
SELECT pg_temp.become((SELECT b FROM ids), 'b-client');
SELECT pg_temp.check((SELECT count(*) FROM public.import_sources) = 0, '5 B''s connected tool lists none');
SELECT pg_temp.check(pg_temp.state(format($$SELECT public.import_complete_source(%L, gen_random_uuid(), 'parsed', '{}', jsonb_build_object('redacted_path', %L || '/sources/' || %L || '.txt'))$$,
                                        pg_temp.id('three'), (SELECT b FROM ids), pg_temp.id('three'))) = 'BGNOF',
  '5 ... and cannot complete A''s import into a source');
SELECT pg_temp.check(pg_temp.send('b-own', 'b text') ->> 'state' = 'parsed', '5 B''s own send is parsed');
SELECT pg_temp.check((SELECT count(*) FROM public.import_sources) = 1, '5 ... and is B''s one source');
SELECT pg_temp.become((SELECT a FROM ids));
SELECT pg_temp.check((SELECT count(*) FROM public.import_sources WHERE user_id = (SELECT b FROM ids)) = 0, '5 and A sees none of B''s');

-- ---------------------------------------------------------------------------
-- 6. Raw bytes that should be gone
-- ---------------------------------------------------------------------------
RESET ROLE;
INSERT INTO storage.objects (bucket_id, name, owner, created_at)
SELECT 'imports', x.name, (SELECT a FROM ids), now() - x.age
  FROM (VALUES
    ((SELECT a FROM ids)::text || '/' || pg_temp.id('one')::text || '/1.txt', interval '1 hour'),      -- parsed: overdue
    ((SELECT a FROM ids)::text || '/sources/' || pg_temp.id('one')::text || '.txt', interval '1 hour'), -- a copy: kept
    ((SELECT b FROM ids)::text || '/' || pg_temp.id('b-own')::text || '/1.txt', interval '1 hour')     -- B's: not A's
  ) AS x(name, age);
INSERT INTO public.import_sessions (id, user_id, client) VALUES ('e0000000-0000-4000-8000-0000000005e1', (SELECT a FROM ids), 'claude-code');
INSERT INTO storage.objects (bucket_id, name, owner)
VALUES ('imports', (SELECT a FROM ids)::text || '/e0000000-0000-4000-8000-0000000005e1/1.txt', (SELECT a FROM ids));      -- open, in time: kept
SET ROLE authenticated;
SELECT pg_temp.become((SELECT a FROM ids), 'claude-code-client');
SELECT pg_temp.check((SELECT array_agg(n) FROM public.import_raw_overdue() n)
                     = ARRAY[(SELECT a FROM ids)::text || '/' || pg_temp.id('one')::text || '/1.txt'],
  '6 A''s overdue raw is the parsed import''s chunk: not the copy, not an open import''s, not B''s');
RESET ROLE;
UPDATE public.import_sessions SET expires_at = now() - interval '1 second' WHERE id = 'e0000000-0000-4000-8000-0000000005e1';
SET ROLE authenticated;
SELECT pg_temp.check((SELECT count(*) FROM public.import_raw_overdue()) = 2, '6 an open import past its seven days is overdue too');
SELECT pg_temp.become((SELECT b FROM ids));
SELECT pg_temp.check((SELECT count(*) FROM public.import_raw_overdue()) = 1, '6 B sees only B''s');

ROLLBACK;
