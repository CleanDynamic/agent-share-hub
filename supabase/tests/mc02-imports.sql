-- =============================================================================
-- MC-02 — imports that hold
-- =============================================================================
-- Proves, in Postgres, what 20261225120000_mc02_imports_that_hold.sql claims:
--
--   1. begin: opens; a live fingerprint is reused; the target is bound to the caller (another's draft and a published
--      build are refused); a quarantined fingerprint is given up
--   2. append: same sequence number and bytes is success and counts nothing; different bytes is a conflict; totals
--      rise only for new chunks; the total, chunk-count and held-bytes ceilings refuse in the same transaction; B
--      cannot append to A's import
--   3. seal: missing chunks leave it waiting_for_chunks and still taking chunks; once complete it is sealed and appends
--      are refused; the lease is taken once; a lapsed lease is taken again; the third interrupted attempt quarantines
--   4. complete: only the lease holder writes; one result; a retried finish reads it; a missing stored chunk unseals
--   5. duplicates: by source session when there is one (same content a duplicate, new content revision 2), by the
--      redacted hash when there is none
--   6. the guard: outside the functions a caller may claim, discard, expire an overdue import and correct the model,
--      and nothing else; deleting an import is refused; a direct insert is an empty open import
--   7. the burst limit counts per builder and tool, and refuses past its limit
--   8. the nightly sweep expires every state that never finished arriving
--
-- Races between two sessions are supabase/tests/local/mc02-races.sh.
--
-- USAGE, on a local database only:
--   supabase/tests/local/replay.sh mc02
--   psql -X -v ON_ERROR_STOP=1 -d mc02 -f supabase/tests/mc02-imports.sql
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
  IF _ok IS NOT TRUE THEN RAISE EXCEPTION 'MC-02 FAILED: %', _label; END IF;
  RAISE NOTICE 'ok  %', _label;
END;
$$;

-- The SQLSTATE a statement raised, or 'none'.
CREATE FUNCTION pg_temp.state(_sql text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE _sql;
  RETURN 'none';
EXCEPTION WHEN OTHERS THEN
  RETURN SQLSTATE;
END;
$$;

-- The DETAIL it raised, or ''.
CREATE FUNCTION pg_temp.detail(_sql text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE
  _d text;
BEGIN
  EXECUTE _sql;
  RETURN '';
EXCEPTION WHEN OTHERS THEN
  GET STACKED DIAGNOSTICS _d = PG_EXCEPTION_DETAIL;
  RETURN coalesce(_d, '');
END;
$$;

CREATE FUNCTION pg_temp.jq(_sql text) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE
  _r jsonb;
BEGIN
  EXECUTE _sql INTO _r;
  RETURN _r;
END;
$$;

-- A 64-character hex digest standing in for a chunk's hash.
CREATE FUNCTION pg_temp.h(_s text) RETURNS text LANGUAGE sql AS $$ SELECT encode(sha256(convert_to(_s, 'UTF8')), 'hex') $$;

CREATE FUNCTION pg_temp.append(_import uuid, _seq int, _body text, _chars int DEFAULT 1000, _bytes int DEFAULT 1000)
RETURNS jsonb LANGUAGE sql AS $$
  SELECT public.import_append(_import, _seq, pg_temp.h(_body), pg_temp.h('stored:' || _body), _chars, _bytes, '[]'::jsonb)
$$;

DO $$ BEGIN EXECUTE format('GRANT USAGE ON SCHEMA %I TO anon, authenticated', pg_my_temp_schema()::regnamespace); END $$;

-- ---------------------------------------------------------------------------
-- Fixtures, as the owner
-- ---------------------------------------------------------------------------
CREATE TEMP TABLE ids AS SELECT
  'a0000000-0000-4000-8000-0000000000aa'::uuid AS a,
  'b0000000-0000-4000-8000-0000000000bb'::uuid AS b,
  'c0000000-0000-4000-8000-0000000000cc'::uuid AS c,
  'd0000000-0000-4000-8000-0000000000a1'::uuid AS a_draft,
  'd0000000-0000-4000-8000-0000000000a2'::uuid AS a_live,
  'd0000000-0000-4000-8000-0000000000b1'::uuid AS b_draft;
GRANT SELECT ON ids TO anon, authenticated;
CREATE TEMP TABLE got (k text PRIMARY KEY, v jsonb);
GRANT ALL ON got TO authenticated;

INSERT INTO auth.users (id, email, invited_at) SELECT a, 'mc02a@example.com', now() FROM ids ON CONFLICT DO NOTHING;
INSERT INTO auth.users (id, email, invited_at) SELECT b, 'mc02b@example.com', now() FROM ids ON CONFLICT DO NOTHING;
INSERT INTO public.profiles (id, username) SELECT a, 'mc02_a' FROM ids ON CONFLICT (id) DO NOTHING;
INSERT INTO public.profiles (id, username) SELECT b, 'mc02_b' FROM ids ON CONFLICT (id) DO NOTHING;
INSERT INTO auth.users (id, email, invited_at) SELECT c, 'mc02c@example.com', now() FROM ids ON CONFLICT DO NOTHING;
INSERT INTO public.profiles (id, username) SELECT c, 'mc02_c' FROM ids ON CONFLICT (id) DO NOTHING;
INSERT INTO public.builds (id, creator_id, slug, title, shape, status) SELECT a_draft, a, 'mc02-a-draft', 'A draft', 'app', 'draft' FROM ids;
INSERT INTO public.builds (id, creator_id, slug, title, shape, status, published_at)
  SELECT a_live, a, 'mc02-a-live', 'A live', 'app', 'published', now() FROM ids;
INSERT INTO public.builds (id, creator_id, slug, title, shape, status) SELECT b_draft, b, 'mc02-b-draft', 'B draft', 'app', 'draft' FROM ids;

SET ROLE authenticated;

-- ---------------------------------------------------------------------------
-- 1. begin
-- ---------------------------------------------------------------------------
SELECT pg_temp.become((SELECT a FROM ids), 'claude-client');
INSERT INTO got SELECT 'one', public.import_begin('claude', 'claude-test-1', NULL, 'conv-1', 10, 5000, (SELECT a_draft FROM ids));
SELECT pg_temp.check((SELECT v ->> 'reused' FROM got WHERE k = 'one') = 'false'
                 AND (SELECT v ->> 'target_build_id' FROM got WHERE k = 'one') = (SELECT a_draft::text FROM ids),
  '1 A opens an import bound to A''s draft');
SELECT pg_temp.check(pg_temp.jq($$SELECT public.import_begin('claude', NULL, NULL, 'conv-1')$$) ->> 'id'
                     = (SELECT v ->> 'id' FROM got WHERE k = 'one'),
  '1 the same live fingerprint is the same import');
SELECT pg_temp.check(pg_temp.state(format($$SELECT public.import_begin('claude', NULL, NULL, NULL, NULL, NULL, %L)$$, (SELECT b_draft FROM ids))) = 'BGDRF',
  '1 another builder''s draft is not a target');
SELECT pg_temp.check(pg_temp.state(format($$SELECT public.import_begin('claude', NULL, NULL, NULL, NULL, NULL, %L)$$, (SELECT a_live FROM ids))) = 'BGPUB',
  '1 a published build is not a target');
SELECT pg_temp.check(pg_temp.state($$SELECT public.import_begin('claude', NULL, repeat('x', 201))$$) = 'BGARG',
  '1 metadata past its length is refused');
SELECT pg_temp.check((SELECT status FROM public.import_sessions WHERE id = (SELECT (v ->> 'id')::uuid FROM got WHERE k = 'one')) = 'open'
                 AND (SELECT expires_at > now() + interval '6 days' FROM public.import_sessions WHERE id = (SELECT (v ->> 'id')::uuid FROM got WHERE k = 'one')),
  '1 it is open, and expires in 7 days');

-- ---------------------------------------------------------------------------
-- 2. append
-- ---------------------------------------------------------------------------
CREATE FUNCTION pg_temp.one() RETURNS uuid LANGUAGE sql AS $$ SELECT (v ->> 'id')::uuid FROM got WHERE k = 'one' $$;

SELECT pg_temp.check(pg_temp.append(pg_temp.one(), 1, 'chunk one') ->> 'outcome' = 'stored', '2 chunk 1 is stored');
SELECT pg_temp.check(pg_temp.append(pg_temp.one(), 1, 'chunk one') ->> 'outcome' = 'same', '2 chunk 1 again, same bytes: success');
SELECT pg_temp.check((SELECT chunk_count = 1 AND total_chars = 1000 AND total_bytes = 1000 FROM public.import_sessions WHERE id = pg_temp.one()),
  '2 ... and nothing was counted twice');
SELECT pg_temp.check(pg_temp.state($$SELECT pg_temp.append(pg_temp.one(), 1, 'chunk one, changed')$$) = 'BGCNF',
  '2 chunk 1 with different bytes is a conflict');
SELECT pg_temp.check(pg_temp.detail($$SELECT pg_temp.append(pg_temp.one(), 1, 'chunk one, changed')$$)::jsonb ->> 'seq' = '1',
  '2 ... naming the sequence number');
SELECT pg_temp.check(pg_temp.append(pg_temp.one(), 3, 'chunk three') ->> 'chunk_count' = '2', '2 chunk 3 is stored');
SELECT pg_temp.check(pg_temp.state($$SELECT pg_temp.append(pg_temp.one(), 4, 'too big', 40001, 100)$$) = 'BGARG',
  '2 a chunk over 40,000 characters is refused');
SELECT pg_temp.check(pg_temp.state($$SELECT pg_temp.append(pg_temp.one(), 4, 'too many bytes', 100, 50001)$$) = 'BGARG',
  '2 a chunk over 50,000 bytes is refused');
SELECT pg_temp.check(pg_temp.state($$SELECT pg_temp.append(pg_temp.one(), 201, 'beyond')$$) = 'BGCNT',
  '2 a sequence number past 200 is refused');

-- The total ceiling, in the same transaction as the insert.
INSERT INTO got SELECT 'big', public.import_begin('claude');
CREATE FUNCTION pg_temp.big() RETURNS uuid LANGUAGE sql AS $$ SELECT (v ->> 'id')::uuid FROM got WHERE k = 'big' $$;
DO $$ BEGIN
  FOR s IN 1..10 LOOP PERFORM pg_temp.append(pg_temp.big(), s, 'big ' || s, 40000, 40000); END LOOP;
END $$;
SELECT pg_temp.check(pg_temp.state($$SELECT pg_temp.append(pg_temp.big(), 11, 'one more', 1, 1)$$) = 'BGTOT',
  '2 the 400,001st character is refused');
SELECT pg_temp.check(pg_temp.detail($$SELECT pg_temp.append(pg_temp.big(), 11, 'one more', 1, 1)$$)::jsonb ->> 'projected_chars' = '400001',
  '2 ... with the projected total');
SELECT pg_temp.check((SELECT chunk_count FROM public.import_sessions WHERE id = pg_temp.big()) = 10,
  '2 ... and nothing of it was counted');

-- The held-bytes ceiling across the builder's open imports (2,000,000).
INSERT INTO got SELECT 'held1', public.import_begin('claude');
INSERT INTO got SELECT 'held2', public.import_begin('claude');
DO $$ BEGIN
  FOR s IN 1..24 LOOP
    PERFORM pg_temp.append((SELECT (v ->> 'id')::uuid FROM got WHERE k = 'held1'), s, 'h1 ' || s, 10000, 50000);
  END LOOP;
  FOR s IN 1..2 LOOP
    PERFORM pg_temp.append((SELECT (v ->> 'id')::uuid FROM got WHERE k = 'held2'), s, 'h2 ' || s, 10000, 50000);
  END LOOP;
END $$;
-- held: 1000+1000 (one) + 400000 (big) + 1,200,000 (held1) + 100,000 (held2) = 1,702,000
DO $$ BEGIN
  FOR s IN 3..7 LOOP
    PERFORM pg_temp.append((SELECT (v ->> 'id')::uuid FROM got WHERE k = 'held2'), s, 'h2 ' || s, 10000, 50000);
  END LOOP;
END $$;
SELECT pg_temp.check(pg_temp.state($$SELECT pg_temp.append((SELECT (v ->> 'id')::uuid FROM got WHERE k = 'held2'), 8, 'h2 8', 10000, 50000)$$) = 'BGHLD',
  '2 past 2,000,000 bytes held across open imports is refused');

SELECT pg_temp.become((SELECT b FROM ids), 'chatgpt-client');
SELECT pg_temp.check(pg_temp.state($$SELECT pg_temp.append(pg_temp.one(), 2, 'from b')$$) = 'BGNOF',
  '2 B cannot append to A''s import');
SELECT pg_temp.check(pg_temp.state($$SELECT public.import_seal(pg_temp.one(), 3)$$) = 'BGNOF',
  '2 B cannot seal A''s import');
SELECT pg_temp.become((SELECT a FROM ids), 'claude-client');

-- ---------------------------------------------------------------------------
-- 3. seal and the lease
-- ---------------------------------------------------------------------------
SELECT pg_temp.check(pg_temp.jq($$SELECT public.import_seal(pg_temp.one(), 3)$$) = '{"state":"waiting_for_chunks","missing":[2],"stored":2,"extra":false}'::jsonb,
  '3 chunk 2 is missing: not sealed, and it says which');
SELECT pg_temp.check((SELECT status FROM public.import_sessions WHERE id = pg_temp.one()) = 'waiting_for_chunks',
  '3 ... the import is waiting_for_chunks');
SELECT pg_temp.check(pg_temp.append(pg_temp.one(), 2, 'chunk two') ->> 'chunk_count' = '3', '3 ... and still takes chunk 2');
SELECT pg_temp.check(pg_temp.jq($$SELECT public.import_seal(pg_temp.one(), 2)$$) ->> 'extra' = 'true',
  '3 declaring fewer chunks than were sent is not sealed either');

INSERT INTO got SELECT 'lease1', public.import_seal(pg_temp.one(), 3);
SELECT pg_temp.check((SELECT v ->> 'state' FROM got WHERE k = 'lease1') = 'processing'
                 AND jsonb_array_length((SELECT v -> 'manifest' FROM got WHERE k = 'lease1')) = 3
                 AND (SELECT v ->> 'attempt' FROM got WHERE k = 'lease1') = '1',
  '3 complete: sealed, the lease taken, the manifest frozen');
SELECT pg_temp.check((SELECT sealed_at IS NOT NULL FROM public.import_sessions WHERE id = pg_temp.one()),
  '3 ... sealed_at is set');
SELECT pg_temp.check(pg_temp.state($$SELECT pg_temp.append(pg_temp.one(), 4, 'late')$$) = 'BGCLS',
  '3 a sealed import takes no more chunks');
SELECT pg_temp.check(pg_temp.jq($$SELECT public.import_seal(pg_temp.one(), 3)$$) = '{"state":"busy"}'::jsonb,
  '3 a second finish while the lease is live is told it is busy');

-- A finish killed mid-parse: the lease lapses and the next finish takes it again.
RESET ROLE;
UPDATE public.import_sessions SET lease_until = now() - interval '1 second' WHERE id = pg_temp.one();
SET ROLE authenticated;
SELECT pg_temp.check(pg_temp.state($$SELECT public.import_seal(pg_temp.one(), 4)$$) = 'BGCNF',
  '3 sealed with 3 chunks, a finish declaring 4 is a conflict');
INSERT INTO got SELECT 'lease2', public.import_seal(pg_temp.one(), 3);
SELECT pg_temp.check((SELECT v ->> 'state' FROM got WHERE k = 'lease2') = 'processing'
                 AND (SELECT v ->> 'attempt' FROM got WHERE k = 'lease2') = '2'
                 AND (SELECT v ->> 'lease' FROM got WHERE k = 'lease2') <> (SELECT v ->> 'lease' FROM got WHERE k = 'lease1'),
  '3 a lapsed lease is taken again, with a new token');

-- ---------------------------------------------------------------------------
-- 4. complete
-- ---------------------------------------------------------------------------
SELECT pg_temp.check(pg_temp.state(format($$SELECT public.import_complete(pg_temp.one(), %L, 'failed', '{}')$$, (SELECT v ->> 'lease' FROM got WHERE k = 'lease1'))) = 'BGLSE',
  '4 the finish that lost its lease cannot write a result');

-- The stored chunk 2 did not match: unsealed, its row gone, totals recounted.
SELECT pg_temp.check(pg_temp.jq(format($$SELECT public.import_complete(pg_temp.one(), %L, 'waiting_for_chunks', '{"missing":[2]}')$$, (SELECT v ->> 'lease' FROM got WHERE k = 'lease2'))) ->> 'state' = 'waiting_for_chunks',
  '4 a missing stored chunk unseals the import');
SELECT pg_temp.check((SELECT status = 'waiting_for_chunks' AND chunk_count = 2 AND sealed_at IS NULL AND lease_token IS NULL FROM public.import_sessions WHERE id = pg_temp.one()),
  '4 ... with chunk 2''s row gone and the totals recounted');
SELECT pg_temp.check(pg_temp.append(pg_temp.one(), 2, 'chunk two') ->> 'outcome' = 'stored', '4 ... and chunk 2 is taken again');
INSERT INTO got SELECT 'lease3', public.import_seal(pg_temp.one(), 3);

CREATE FUNCTION pg_temp.parsed(_hash text, _source text DEFAULT NULL) RETURNS jsonb LANGUAGE sql AS $$
  SELECT jsonb_build_object('total_chars', 3000, 'secret_findings', '[{"kind":"openai_key","count":1}]'::jsonb,
    'content_hash', _hash, 'reader_id', 'claude', 'detection_reason', '3 messages', 'proposal', '{"summary":{"turn_count":3}}'::jsonb)
    || CASE WHEN _source IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('source_session_id', _source) END
$$;

SELECT pg_temp.check(pg_temp.jq(format($$SELECT public.import_complete(pg_temp.one(), %L, 'parsed', pg_temp.parsed(pg_temp.h('one text')))$$, (SELECT v ->> 'lease' FROM got WHERE k = 'lease3'))) ->> 'state' = 'parsed',
  '4 the lease holder writes the result');
SELECT pg_temp.check((SELECT status = 'parsed' AND lease_token IS NULL AND proposal IS NOT NULL AND attempts = 3 FROM public.import_sessions WHERE id = pg_temp.one()),
  '4 ... parsed, the lease cleared');
SELECT pg_temp.check(pg_temp.state(format($$SELECT public.import_complete(pg_temp.one(), %L, 'parsed', pg_temp.parsed(pg_temp.h('one text')))$$, (SELECT v ->> 'lease' FROM got WHERE k = 'lease3'))) = 'BGLSE',
  '4 a second result is refused');
SELECT pg_temp.check(pg_temp.jq($$SELECT public.import_seal(pg_temp.one(), 3)$$) = '{"state":"parsed"}'::jsonb,
  '4 a retried finish reads the one result');

-- Three interrupted attempts quarantine an import.
INSERT INTO got SELECT 'q', public.import_begin('claude', NULL, NULL, 'conv-q');
CREATE FUNCTION pg_temp.q() RETURNS uuid LANGUAGE sql AS $$ SELECT (v ->> 'id')::uuid FROM got WHERE k = 'q' $$;
SELECT pg_temp.append(pg_temp.q(), 1, 'q1');
DO $$ BEGIN
  FOR i IN 1..3 LOOP
    PERFORM public.import_seal(pg_temp.q(), 1);
    EXECUTE 'RESET ROLE';
    UPDATE public.import_sessions SET lease_until = now() - interval '1 second' WHERE id = pg_temp.q();
    EXECUTE 'SET ROLE authenticated';
  END LOOP;
END $$;
SELECT pg_temp.check(pg_temp.jq($$SELECT public.import_seal(pg_temp.q(), 1)$$) = '{"state":"quarantined"}'::jsonb,
  '3 the fourth finish after three interrupted attempts quarantines it');
SELECT pg_temp.check(pg_temp.jq($$SELECT public.import_begin('claude', NULL, NULL, 'conv-q')$$) ->> 'id' <> pg_temp.q()::text,
  '1 a quarantined import gives its fingerprint up');

-- A failure the caller may retry.
INSERT INTO got SELECT 'r', public.import_begin('claude');
SELECT pg_temp.append((SELECT (v ->> 'id')::uuid FROM got WHERE k = 'r'), 1, 'r1');
INSERT INTO got SELECT 'rl', public.import_seal((SELECT (v ->> 'id')::uuid FROM got WHERE k = 'r'), 1);
SELECT public.import_complete((SELECT (v ->> 'id')::uuid FROM got WHERE k = 'r'), (SELECT (v ->> 'lease')::uuid FROM got WHERE k = 'rl'), 'failed_retryable', '{"error":"try again"}');
SELECT pg_temp.check(pg_temp.jq($$SELECT public.import_seal((SELECT (v ->> 'id')::uuid FROM got WHERE k = 'r'), 1)$$) ->> 'state' = 'processing',
  '4 failed_retryable is taken up again by the next finish');

-- ---------------------------------------------------------------------------
-- 5. duplicates
-- ---------------------------------------------------------------------------
CREATE FUNCTION pg_temp.finish_with(_key text, _hash text, _source text DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE
  _id uuid;
  _l jsonb;
BEGIN
  _id := (public.import_begin('claude') ->> 'id')::uuid;
  PERFORM pg_temp.append(_id, 1, _key);
  _l := public.import_seal(_id, 1);
  INSERT INTO got VALUES (_key, jsonb_build_object('id', _id));
  RETURN public.import_complete(_id, (_l ->> 'lease')::uuid, 'parsed', pg_temp.parsed(_hash, _source));
END;
$$;

-- A builder with open slots to spare. Duplicates are per builder, so C's are C's alone.
SELECT pg_temp.become((SELECT c FROM ids), 'claude-client');

-- No source session id: by the redacted hash.
SELECT pg_temp.check(pg_temp.finish_with('d1', pg_temp.h('same text')) ->> 'state' = 'parsed', '5 a first import of a text is parsed');
SELECT pg_temp.check(pg_temp.finish_with('d2', pg_temp.h('same text')) ->> 'state' = 'duplicate', '5 the same text again is a duplicate');
SELECT pg_temp.check((SELECT duplicate_of FROM public.import_sessions WHERE id = (SELECT (v ->> 'id')::uuid FROM got WHERE k = 'd2'))
                     = (SELECT (v ->> 'id')::uuid FROM got WHERE k = 'd1'),
  '5 ... pointing at the first');

-- A source session id: by the session, and a later version is a revision.
SELECT pg_temp.check(pg_temp.finish_with('s1', pg_temp.h('session v1'), 'sess-42') = '{"state":"parsed","source_revision":1,"revision_of":null}'::jsonb,
  '5 a session''s first copy is revision 1');
SELECT pg_temp.check(pg_temp.finish_with('s1b', pg_temp.h('session v1'), 'sess-42') ->> 'state' = 'duplicate',
  '5 the same session with the same content is a duplicate');
SELECT pg_temp.check(pg_temp.finish_with('s2', pg_temp.h('session v2'), 'sess-42') ->> 'source_revision' = '2',
  '5 the same session with new content is revision 2, not a duplicate');
SELECT pg_temp.check((SELECT revision_of FROM public.import_sessions WHERE id = (SELECT (v ->> 'id')::uuid FROM got WHERE k = 's2'))
                     = (SELECT (v ->> 'id')::uuid FROM got WHERE k = 's1'),
  '5 ... and names the revision before it');
SELECT pg_temp.check(pg_temp.finish_with('s3', pg_temp.h('other session'), 'sess-43') ->> 'source_revision' = '1',
  '5 another session is its own revision 1');
SELECT pg_temp.become((SELECT a FROM ids), 'claude-client');

-- ---------------------------------------------------------------------------
-- 6. the guard
-- ---------------------------------------------------------------------------
SELECT pg_temp.check(pg_temp.state(format($$UPDATE public.import_sessions SET status = 'open' WHERE id = %L$$, pg_temp.one())) = '42501',
  '6 a parsed import cannot be set back to open directly');
SELECT pg_temp.check(pg_temp.state(format($$UPDATE public.import_sessions SET chunk_count = 0, total_bytes = 0 WHERE id = %L$$, pg_temp.big())) = '42501',
  '6 the totals cannot be reset directly');
SELECT pg_temp.check(pg_temp.state(format($$UPDATE public.import_sessions SET proposal = '{}' WHERE id = %L$$, pg_temp.one())) = '42501',
  '6 a proposal cannot be written directly');
SELECT pg_temp.check(pg_temp.state(format($$UPDATE public.import_sessions SET model = 'claude-test-2' WHERE id = %L$$, pg_temp.one())) = 'none',
  '6 the model can be corrected');
SELECT pg_temp.check(pg_temp.state(format($$UPDATE public.import_sessions SET status = 'claimed', build_id = %L WHERE id = %L$$, (SELECT a_draft FROM ids), pg_temp.one())) = 'none',
  '6 a parsed import is claimed into a draft, as the browser does');
SELECT pg_temp.become((SELECT c FROM ids), 'claude-client');
UPDATE public.import_sessions SET status = 'expired' WHERE id = (SELECT (v ->> 'id')::uuid FROM got WHERE k = 's3');
SELECT pg_temp.check((SELECT status FROM public.import_sessions WHERE id = (SELECT (v ->> 'id')::uuid FROM got WHERE k = 's3')) = 'expired',
  '6 a parsed import is discarded, as the browser does');
SELECT pg_temp.become((SELECT a FROM ids), 'claude-client');
SELECT pg_temp.check(pg_temp.state(format($$UPDATE public.import_sessions SET status = 'expired' WHERE id = %L$$, pg_temp.big())) = '42501',
  '6 an open import that is not overdue cannot be expired directly');
SELECT pg_temp.check(pg_temp.state(format($$DELETE FROM public.import_sessions WHERE id = %L$$, pg_temp.big())) = '42501',
  '6 deleting an import is refused, so the daily allowance cannot be given back');
SELECT pg_temp.check(pg_temp.state(format($$INSERT INTO public.import_chunks (import_id, seq, user_id, sent_sha256, stored_sha256, chars, bytes) VALUES (%L, 9, %L, %L, %L, 1, 1)$$,
                       pg_temp.big(), (SELECT a FROM ids), pg_temp.h('x'), pg_temp.h('x'))) = '42501',
  '6 a chunk cannot be recorded directly');
SELECT pg_temp.check(pg_temp.state(format($$DELETE FROM public.import_chunks WHERE import_id = %L$$, pg_temp.big())) = '42501',
  '6 a chunk record cannot be removed directly');

-- As C, whose open slots are free.
SELECT pg_temp.become((SELECT c FROM ids), 'claude-client');
WITH s AS (
  INSERT INTO public.import_sessions (user_id, client, status, chunk_count, total_chars, proposal, expires_at)
  VALUES ((SELECT c FROM ids), 'claude', 'parsed', 9, 9, '{"x":1}', now() + interval '1 year') RETURNING id)
INSERT INTO got SELECT 'direct', jsonb_build_object('id', id) FROM s;
SELECT pg_temp.check((SELECT status = 'open' AND chunk_count = 0 AND total_chars = 0 AND proposal IS NULL AND expires_at < now() + interval '8 days'
                        FROM public.import_sessions WHERE id = (SELECT (v ->> 'id')::uuid FROM got WHERE k = 'direct')),
  '6 a direct insert is an empty open import, whatever it asked for');
SELECT pg_temp.become((SELECT a FROM ids), 'claude-client');

SELECT pg_temp.become((SELECT b FROM ids), 'chatgpt-client');
SELECT pg_temp.check((SELECT count(*) FROM public.import_chunks) = 0, '6 B reads none of A''s chunk records');
SELECT pg_temp.become((SELECT a FROM ids), 'claude-client');
SELECT pg_temp.check((SELECT count(*) > 0 FROM public.import_chunks), '6 A reads its own chunk records');

-- ---------------------------------------------------------------------------
-- 7. the burst limit
-- ---------------------------------------------------------------------------
SELECT pg_temp.check((SELECT bool_and(public.import_rate_hit('begin')) FROM generate_series(1, 10)), '7 ten begins a minute are allowed');
SELECT pg_temp.check(public.import_rate_hit('begin') = false, '7 the eleventh is refused');
SELECT pg_temp.become((SELECT a FROM ids), 'cursor-client');
SELECT pg_temp.check(public.import_rate_hit('begin'), '7 the same builder through another tool has its own count');
SELECT pg_temp.check(pg_temp.state($$SELECT public.import_rate_hit('publish')$$) = 'BGARG', '7 only begin, append and finish are counted');
SELECT pg_temp.check(pg_temp.state($$SELECT count(*) FROM public.edge_rate_limits$$) = '42501', '7 the counters cannot be read or reset');

-- ---------------------------------------------------------------------------
-- 8. the nightly sweep
-- ---------------------------------------------------------------------------
RESET ROLE;
UPDATE public.import_sessions SET expires_at = now() - interval '1 second'
 WHERE id IN (pg_temp.big(), (SELECT (v ->> 'id')::uuid FROM got WHERE k = 'r'), (SELECT (v ->> 'id')::uuid FROM got WHERE k = 'held2'));
UPDATE public.import_sessions SET lease_until = now() - interval '1 second' WHERE id = (SELECT (v ->> 'id')::uuid FROM got WHERE k = 'r');
SELECT public.expire_import_sessions();
SELECT pg_temp.check((SELECT count(*) FROM public.import_sessions
                       WHERE id IN (pg_temp.big(), (SELECT (v ->> 'id')::uuid FROM got WHERE k = 'r'), (SELECT (v ->> 'id')::uuid FROM got WHERE k = 'held2'))
                         AND status = 'expired') = 3,
  '8 open, and processing with a lapsed lease, are swept when overdue');
SELECT pg_temp.check((SELECT status FROM public.import_sessions WHERE id = (SELECT (v ->> 'id')::uuid FROM got WHERE k = 's2')) = 'parsed',
  '8 a parsed import is never swept');

ROLLBACK;
