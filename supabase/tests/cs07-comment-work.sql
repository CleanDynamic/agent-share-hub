-- =============================================================================
-- OpenBuilds — comments carry work: acceptance checks (CS-07)
-- =============================================================================
-- Proves what is a fact about Postgres rather than TypeScript, for
-- supabase/migrations/20261203120000_cs07_comment_work.sql. The client's own copy of the same rules is
-- src/lib/social/work.test.ts; the two are written to agree.
--
--   1. the nine columns are there; reading and the column grants are unchanged
--   2. one CHECK per kind: a quote and a suggestion need a snapshot, an output needs media_path and media_kind
--   3. the snapshot is size-checked (256 KiB)
--   4. validate_build_comment: a quote needs a piece; a suggestion is for ONE piece; an output's media path must be the author's own
--   5. used_at and used_by are the builder's alone
--   6. delete_build_comment: a comment with replies is kept as "Comment deleted" with its words and work cleared and its replies
--      standing; one with none is deleted; a stranger is refused
--   7. builds.comment_count stops counting a comment once it is deleted but kept
--   8. an admin's removal (the DELETE policy) still cascades to the replies
--
-- USAGE (never against the live project's data: it ends in ROLLBACK, but run it on a copy)
--   psql "$DATABASE_URL" -v builder_id=<a profiles.id> -v reader_id=<another profiles.id> -f supabase/tests/cs07-comment-work.sql
--
-- Locally: supabase/tests/local/run.sh <migrations...> 20261203120000_cs07_comment_work.sql -- supabase/tests/cs07-comment-work.sql
-- (a database with builds, build_nodes and build_comments in it, as the migrations replayed in order leave one).
--
-- Every check raises on failure, so a run that reaches "ALL CHECKS PASSED" has passed all of them.
-- =============================================================================

\if :{?builder_id}
\else
  \echo 'ERROR: pass -v builder_id=<uuid> -v reader_id=<uuid>'
  \quit
\endif
\if :{?reader_id}
\else
  \echo 'ERROR: pass -v builder_id=<uuid> -v reader_id=<uuid>'
  \quit
\endif

BEGIN;
\set ON_ERROR_STOP on

SELECT set_config('cs07.builder', :'builder_id', true), set_config('cs07.reader', :'reader_id', true);

CREATE TEMP TABLE _cs07 (name text PRIMARY KEY, id uuid NOT NULL) ON COMMIT DROP;
GRANT ALL ON _cs07 TO authenticated;

DO $$
DECLARE
  _build uuid := gen_random_uuid();
  _node  uuid := gen_random_uuid();
BEGIN
  INSERT INTO public.builds (id, creator_id, status) VALUES (_build, current_setting('cs07.builder')::uuid, 'published');
  INSERT INTO public.build_nodes (id, build_id) VALUES (_node, _build);
  INSERT INTO _cs07 VALUES ('build', _build), ('node', _node);
END $$;

-- Acts as one of the two people for the rest of the transaction's next statement(s).
CREATE OR REPLACE FUNCTION pg_temp.act_as(_who text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  RESET ROLE;
  IF _who = 'service' THEN
    PERFORM set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);
    EXECUTE 'SET LOCAL ROLE service_role';
  ELSE
    PERFORM set_config('request.jwt.claims', json_build_object('sub', current_setting('cs07.' || _who), 'role', 'authenticated')::text, true);
    EXECUTE 'SET LOCAL ROLE authenticated';
  END IF;
END $$;
GRANT EXECUTE ON FUNCTION pg_temp.act_as(text) TO PUBLIC;

-- Runs _sql expecting it to raise; _code is the SQLSTATE it must raise with (or null for any).
CREATE OR REPLACE FUNCTION pg_temp.refused(_label text, _sql text, _code text DEFAULT NULL) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  BEGIN
    EXECUTE _sql;
  EXCEPTION WHEN OTHERS THEN
    IF _code IS NOT NULL AND SQLSTATE <> _code THEN
      RAISE EXCEPTION 'FAIL %: raised % (%), wanted %', _label, SQLSTATE, SQLERRM, _code;
    END IF;
    RAISE NOTICE 'ok   % (refused: %)', _label, SQLSTATE;
    RETURN;
  END;
  RAISE EXCEPTION 'FAIL %: was accepted', _label;
END $$;
GRANT EXECUTE ON FUNCTION pg_temp.refused(text, text, text) TO PUBLIC;

-- 1. columns, reading, grants -------------------------------------------------------------------------------------------------

DO $$
DECLARE _missing text;
BEGIN
  SELECT string_agg(c, ', ') INTO _missing
    FROM unnest(ARRAY['work_kind','session_key','part_key','snapshot','media_path','media_kind','used_at','used_by','deleted_at']) AS c
   WHERE NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'build_comments' AND column_name = c);
  IF _missing IS NOT NULL THEN RAISE EXCEPTION 'FAIL 1: missing columns: %', _missing; END IF;
  IF has_column_privilege('authenticated', 'public.build_comments', 'used_at', 'UPDATE') THEN RAISE EXCEPTION 'FAIL 1: authenticated may update used_at'; END IF;
  IF has_column_privilege('authenticated', 'public.build_comments', 'deleted_at', 'UPDATE') THEN RAISE EXCEPTION 'FAIL 1: authenticated may update deleted_at'; END IF;
  IF NOT has_column_privilege('authenticated', 'public.build_comments', 'body', 'UPDATE') THEN RAISE EXCEPTION 'FAIL 1: body is no longer editable'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polrelid = 'public.build_comments'::regclass AND polname = 'Comments follow build readability') THEN
    RAISE EXCEPTION 'FAIL 1: the read policy is gone';
  END IF;
  RAISE NOTICE 'ok   1 columns are there; grants and the read policy are as they were';
END $$;

-- 2 to 4. kinds ---------------------------------------------------------------------------------------------------------------

SELECT pg_temp.act_as('reader');

SELECT pg_temp.refused('2a a quote with no snapshot',
  format($q$INSERT INTO public.build_comments (build_id, author_id, body, work_kind, node_id) SELECT id, %L::uuid, 'q', 'quote', (SELECT id FROM _cs07 WHERE name='node') FROM _cs07 WHERE name='build'$q$, current_setting('cs07.reader')), '23514');
SELECT pg_temp.refused('2b a suggestion with no snapshot',
  format($q$INSERT INTO public.build_comments (build_id, author_id, body, work_kind, node_id) SELECT id, %L::uuid, 's', 'suggestion', (SELECT id FROM _cs07 WHERE name='node') FROM _cs07 WHERE name='build'$q$, current_setting('cs07.reader')), '23514');
SELECT pg_temp.refused('2c an output with no media',
  format($q$INSERT INTO public.build_comments (build_id, author_id, body, work_kind) SELECT id, %L::uuid, 'o', 'output' FROM _cs07 WHERE name='build'$q$, current_setting('cs07.reader')), '23514');
SELECT pg_temp.refused('2d an unknown kind',
  format($q$INSERT INTO public.build_comments (build_id, author_id, body, work_kind) SELECT id, %L::uuid, 'o', 'poll' FROM _cs07 WHERE name='build'$q$, current_setting('cs07.reader')), '23514');
SELECT pg_temp.refused('2e an unknown media kind',
  format($q$INSERT INTO public.build_comments (build_id, author_id, body, work_kind, media_path, media_kind) SELECT id, %L::uuid, 'o', 'output', 'entries/%s/a.png', 'sound' FROM _cs07 WHERE name='build'$q$, current_setting('cs07.reader'), current_setting('cs07.reader')), '23514');
SELECT pg_temp.refused('2f a snapshot on a comment with no work',
  format($q$INSERT INTO public.build_comments (build_id, author_id, body, snapshot) SELECT id, %L::uuid, 'x', '{}'::jsonb FROM _cs07 WHERE name='build'$q$, current_setting('cs07.reader')), '23514');
SELECT pg_temp.refused('3 a snapshot over 256 KiB',
  format($q$INSERT INTO public.build_comments (build_id, author_id, body, work_kind, node_id, snapshot) SELECT id, %L::uuid, 'big', 'quote', (SELECT id FROM _cs07 WHERE name='node'),
    jsonb_build_object('text', (SELECT string_agg(md5(i::text), '') FROM generate_series(1, 20000) i)) FROM _cs07 WHERE name='build'$q$, current_setting('cs07.reader')), '23514');
SELECT pg_temp.refused('4a a quote with no piece',
  format($q$INSERT INTO public.build_comments (build_id, author_id, body, work_kind, snapshot) SELECT id, %L::uuid, 'q', 'quote', '{"title":"x"}'::jsonb FROM _cs07 WHERE name='build'$q$, current_setting('cs07.reader')), '23514');
SELECT pg_temp.refused('4b a suggestion for two pieces',
  format($q$INSERT INTO public.build_comments (build_id, author_id, body, work_kind, node_id, session_key, snapshot) SELECT id, %L::uuid, 's', 'suggestion', (SELECT id FROM _cs07 WHERE name='node'), 's1', '{"title":"x"}'::jsonb FROM _cs07 WHERE name='build'$q$, current_setting('cs07.reader')), '23514');
SELECT pg_temp.refused('4c an output under somebody else''s prefix',
  format($q$INSERT INTO public.build_comments (build_id, author_id, body, work_kind, media_path, media_kind) SELECT id, %L::uuid, 'o', 'output', 'entries/%s/a.png', 'image' FROM _cs07 WHERE name='build'$q$, current_setting('cs07.reader'), current_setting('cs07.builder')), '23514');

-- The accepted shapes, as the reader.
INSERT INTO public.build_comments (build_id, author_id, body, work_kind, node_id, snapshot)
SELECT id, current_setting('cs07.reader')::uuid, 'quote', 'quote', (SELECT id FROM _cs07 WHERE name = 'node'), '{"title":"Step 4"}'::jsonb FROM _cs07 WHERE name = 'build';
INSERT INTO public.build_comments (build_id, author_id, body, work_kind, session_key, snapshot)
SELECT id, current_setting('cs07.reader')::uuid, 'suggestion on a session', 'suggestion', 's1', '{"title":"Session 1"}'::jsonb FROM _cs07 WHERE name = 'build';
INSERT INTO public.build_comments (build_id, author_id, body, work_kind, part_key, snapshot)
SELECT id, current_setting('cs07.reader')::uuid, 'quote of a part', 'quote', 'a', '{"title":"Part A"}'::jsonb FROM _cs07 WHERE name = 'build';
INSERT INTO public.build_comments (build_id, author_id, body, work_kind, media_path, media_kind)
SELECT id, current_setting('cs07.reader')::uuid, 'an output', 'output', 'entries/' || current_setting('cs07.reader') || '/a.png', 'image' FROM _cs07 WHERE name = 'build';
INSERT INTO public.build_comments (build_id, author_id, body, work_kind, media_path, media_kind)
SELECT id, current_setting('cs07.reader')::uuid, '', 'output', 'entries/' || current_setting('cs07.reader') || '/b.txt', 'file' FROM _cs07 WHERE name = 'build';
INSERT INTO public.build_comments (build_id, author_id, body)
SELECT id, current_setting('cs07.reader')::uuid, 'plain' FROM _cs07 WHERE name = 'build';

DO $$ BEGIN RAISE NOTICE 'ok   2-4 a quote, a suggestion (node and session), a part quote, two outputs and a plain comment are accepted'; END $$;

-- 5. used_at and used_by ------------------------------------------------------------------------------------------------------

SELECT pg_temp.refused('5a a reader inserts a comment already used',
  format($q$INSERT INTO public.build_comments (build_id, author_id, body, work_kind, node_id, snapshot, used_at, used_by) SELECT id, %L::uuid, 's', 'suggestion', (SELECT id FROM _cs07 WHERE name='node'), '{}'::jsonb, now(), %L::uuid FROM _cs07 WHERE name='build'$q$, current_setting('cs07.reader'), current_setting('cs07.reader')), '23514');

SELECT pg_temp.act_as('service');
-- A suggestion to mark, and the marks, made by whoever the request says it is. The superuser role is used for the UPDATE itself, so
-- that the column grants do not answer before the trigger does: what is under test is the trigger, which CS-08's function relies on.
RESET ROLE;
INSERT INTO public.build_comments (id, build_id, author_id, body, work_kind, node_id, snapshot)
SELECT gen_random_uuid(), id, current_setting('cs07.reader')::uuid, 'to use', 'suggestion', (SELECT id FROM _cs07 WHERE name = 'node'), '{"title":"x"}'::jsonb FROM _cs07 WHERE name = 'build';
INSERT INTO _cs07 SELECT 'to_use', id FROM public.build_comments WHERE body = 'to use';

SELECT set_config('request.jwt.claims', json_build_object('sub', current_setting('cs07.reader'), 'role', 'authenticated')::text, true);
SELECT pg_temp.refused('5b the commenter marks their own suggestion used',
  format($q$UPDATE public.build_comments SET used_at = now(), used_by = %L::uuid WHERE id = (SELECT id FROM _cs07 WHERE name = 'to_use')$q$, current_setting('cs07.reader')), '23514');

SELECT set_config('request.jwt.claims', json_build_object('sub', current_setting('cs07.builder'), 'role', 'authenticated')::text, true);
UPDATE public.build_comments SET used_at = now(), used_by = current_setting('cs07.builder')::uuid WHERE id = (SELECT id FROM _cs07 WHERE name = 'to_use');
DO $$ BEGIN RAISE NOTICE 'ok   5c the builder marks it used'; END $$;

SELECT set_config('request.jwt.claims', json_build_object('sub', current_setting('cs07.reader'), 'role', 'authenticated')::text, true);
SELECT pg_temp.refused('5d only a suggestion is ever used',
  format($q$UPDATE public.build_comments SET used_at = now(), used_by = %L::uuid WHERE body = 'quote'$q$, current_setting('cs07.builder')), '23514');

-- 6 and 7. delete_build_comment, and the count ---------------------------------------------------------------------------------

SELECT pg_temp.act_as('builder');
-- The builder replies to the reader's suggestion on a session, then the reader deletes it.
INSERT INTO public.build_comments (build_id, author_id, body, parent_id)
SELECT c.build_id, current_setting('cs07.builder')::uuid, 'a reply that must stay', c.id FROM public.build_comments c WHERE c.body = 'suggestion on a session';

DO $$
DECLARE _before int; _after int; _id uuid; _row public.build_comments%ROWTYPE; _result text;
BEGIN
  SELECT comment_count INTO _before FROM public.builds WHERE id = (SELECT id FROM _cs07 WHERE name = 'build');
  SELECT id INTO _id FROM public.build_comments WHERE body = 'suggestion on a session';

  -- A stranger (the builder is not the author) is refused, and the refusal is the same for a comment that is not there.
  PERFORM pg_temp.refused('6a somebody else''s comment', format('SELECT public.delete_build_comment(%L)', _id), '42501');
  PERFORM pg_temp.refused('6b a comment that is not there', format('SELECT public.delete_build_comment(%L)', gen_random_uuid()), '42501');

  PERFORM pg_temp.act_as('reader');
  SELECT public.delete_build_comment(_id) INTO _result;
  IF _result <> 'kept' THEN RAISE EXCEPTION 'FAIL 6c: a comment with replies came back %', _result; END IF;

  SELECT * INTO _row FROM public.build_comments WHERE id = _id;
  IF NOT FOUND THEN RAISE EXCEPTION 'FAIL 6c: a comment with replies was deleted'; END IF;
  IF _row.deleted_at IS NULL OR _row.body <> '' OR _row.work_kind IS NOT NULL OR _row.snapshot IS NOT NULL OR _row.session_key IS NOT NULL
     OR _row.node_id IS NOT NULL OR _row.media_path IS NOT NULL OR _row.used_at IS NOT NULL THEN
    RAISE EXCEPTION 'FAIL 6c: words or work were not cleared: %', to_jsonb(_row);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.build_comments WHERE parent_id = _id AND body = 'a reply that must stay') THEN
    RAISE EXCEPTION 'FAIL 6c: the reply went with it';
  END IF;
  RAISE NOTICE 'ok   6c a comment with replies is kept as "Comment deleted"; the reply stands';

  -- Row security filters the row out of the UPDATE, so nothing is raised: the words stay gone.
  UPDATE public.build_comments SET body = 'back' WHERE id = _id;
  IF (SELECT body FROM public.build_comments WHERE id = _id) <> '' THEN RAISE EXCEPTION 'FAIL 6d: the kept comment was edited'; END IF;
  RAISE NOTICE 'ok   6d the author cannot edit words that are gone';

  -- Deleting it again changes nothing.
  SELECT public.delete_build_comment(_id) INTO _result;
  IF _result <> 'kept' THEN RAISE EXCEPTION 'FAIL 6e: the second delete came back %', _result; END IF;

  RESET ROLE;
  SELECT comment_count INTO _after FROM public.builds WHERE id = (SELECT id FROM _cs07 WHERE name = 'build');
  IF _after <> _before - 1 THEN RAISE EXCEPTION 'FAIL 7: comment_count went % -> %, wanted %', _before, _after, _before - 1; END IF;
  RAISE NOTICE 'ok   7 comment_count fell by one for the kept comment, and by no more on a second delete';

  PERFORM pg_temp.act_as('reader');
  SELECT id INTO _id FROM public.build_comments WHERE body = 'plain';
  SELECT public.delete_build_comment(_id) INTO _result;
  IF _result <> 'deleted' OR EXISTS (SELECT 1 FROM public.build_comments WHERE id = _id) THEN
    RAISE EXCEPTION 'FAIL 6f: a comment with no replies was %, row still there: %', _result, EXISTS (SELECT 1 FROM public.build_comments WHERE id = _id);
  END IF;
  RAISE NOTICE 'ok   6f a comment with no replies is deleted';
END $$;

-- 8. an admin's removal still cascades -----------------------------------------------------------------------------------------

RESET ROLE;
DO $$
DECLARE _parent uuid; _reply uuid;
BEGIN
  INSERT INTO public.build_comments (build_id, author_id, body)
  SELECT id, current_setting('cs07.reader')::uuid, 'parent for cascade' FROM _cs07 WHERE name = 'build' RETURNING id INTO _parent;
  INSERT INTO public.build_comments (build_id, author_id, body, parent_id)
  SELECT id, current_setting('cs07.builder')::uuid, 'reply for cascade', _parent FROM _cs07 WHERE name = 'build' RETURNING id INTO _reply;
  DELETE FROM public.build_comments WHERE id = _parent;
  IF EXISTS (SELECT 1 FROM public.build_comments WHERE id = _reply) THEN RAISE EXCEPTION 'FAIL 8: parent_id no longer cascades'; END IF;
  RAISE NOTICE 'ok   8 parent_id still ON DELETE CASCADE (admin removal)';
END $$;

ROLLBACK;
\echo 'ALL CHECKS PASSED'
