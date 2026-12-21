-- =============================================================================
-- MC-06 — composed drafts
-- =============================================================================
-- Written for Miles to apply; never applied from a session. Safe to run twice. Additive: the only policies dropped are
-- this file's own, to be made again. Apply after 20261226120000_mc05_sources.sql (a draft's sources are import_sources
-- ids) and 20261226130000_mc01_storage_buckets.sql (the list of buckets a connector may write, which this file adds
-- draft-files to).
--
-- A connected tool can now write a draft, and only a draft (decision 2, design/reference/connector/README.md). MC-01
-- refuses a connector token every INSERT, UPDATE and DELETE on every table, so a composed draft is written through
-- these SECURITY DEFINER functions, which decide everything that matters themselves:
--
--   1. public.composed_drafts: one row per composed draft. Who composed it (client_id from the verified token), when,
--      from which sources and tools, where each of the build's own values came from, the checker's counts, the gaps,
--      the rebuilt prompts and what the builder decided about each, what could not be stored, and the secrets removed
--      (kinds and counts). Owner-only reads; written only by the functions here.
--   2. public.create_composed_draft: a draft build owned by auth.uid(), its sessions, steps, the pieces inside each step
--      and its links, from the rows supabase/functions/_shared/format/draft.ts makes of a checked openbuilds-build
--      document. status is 'draft' and published_at NULL, written here; nothing in the argument reaches either. Every
--      parent, maker, link and session named must be one of this draft's own; every node type must be in the registry.
--      It refuses unless the checker's result (passed by the edge function) has no errors. Ten a day, counted here.
--   3. public.update_composed_draft: changes steps and pieces by their key while the draft is the caller's and still a
--      draft. A stale base revision changes nothing and answers with the current one. A node the builder has changed
--      in the composer since it was composed is not overwritten.
--   4. public.settle_composed_rebuilt: the builder's Keep or Remove for a rebuilt prompt. Browser only.
--      composed_drafts.description_ai: the description is as the tool wrote it. A trigger on builds clears it when the
--      description changes by any other write, so "Written by <tool>" shows until the builder edits it (MC-03).
--   5. Files: public.draft_files, a private bucket draft-files (20 MiB a file), public.declare_draft_file and
--      public.check_draft_file. A connected tool uploads only to a path it declared, to its own draft. Nothing is in a
--      public bucket.
--
-- MC-01's loop (20261224120000_mc01_connector_writes.sql, part 4) puts refuse_connector() first in every SECURITY
-- DEFINER function that writes, and may be run again. These functions exist so a connected tool can write a draft, so
-- each body names refuse_connector in a comment: the loop leaves a body that names it alone. connector_blocked() is
-- called instead, first. MC-01's storage policies read public.connector_write_buckets and this file only adds a row to
-- it, so running MC-01's file again keeps draft-files, and running this one again leaves MC-01's policies alone.
--
-- Until this is applied, openbuilds_create_draft answers that composing is not available yet, and the composer shows
-- what it shows today.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. The record of a composed draft
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.composed_drafts (
  build_id        UUID        PRIMARY KEY REFERENCES public.builds(id) ON DELETE CASCADE,
  user_id         UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  client_id       TEXT        NULL CHECK (client_id IS NULL OR char_length(client_id) <= 200),
  composed_by     TEXT        NULL CHECK (composed_by IS NULL OR char_length(composed_by) <= 64),
  idempotency_key TEXT        NULL CHECK (idempotency_key IS NULL OR char_length(idempotency_key) BETWEEN 8 AND 200),
  revision        INTEGER     NOT NULL DEFAULT 1 CHECK (revision >= 1),
  source_ids      UUID[]      NOT NULL DEFAULT '{}' CHECK (cardinality(source_ids) <= 200),
  tools           TEXT[]      NOT NULL DEFAULT '{}' CHECK (cardinality(tools) <= 100),
  counts          JSONB       NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(counts) = 'object'),
  "values"        JSONB       NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof("values") = 'object'),
  gaps            JSONB       NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(gaps) = 'array'),
  rebuilt         JSONB       NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(rebuilt) = 'array'),
  ai_written      JSONB       NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(ai_written) = 'array'),
  description_ai  BOOLEAN     NOT NULL DEFAULT false,
  skipped         JSONB       NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(skipped) = 'array'),
  secrets         JSONB       NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(secrets) = 'array'),
  classification  JSONB       NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(classification) = 'object'),
  composed_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT composed_drafts_record_size CHECK (
    octet_length(counts::text) + octet_length("values"::text) + octet_length(gaps::text) + octet_length(rebuilt::text)
    + octet_length(ai_written::text) + octet_length(skipped::text) + octet_length(classification::text) <= 400000)
);

COMMENT ON TABLE public.composed_drafts IS
  'MC-06. One row per draft a connected tool composed: who, when, from which sources, where its values came from, its gaps and rebuilt prompts. Written only by create_composed_draft, update_composed_draft and settle_composed_rebuilt.';
COMMENT ON COLUMN public.composed_drafts.client_id IS 'The connected tool''s OAuth client_id, from the verified token. Null when the browser composed it.';
COMMENT ON COLUMN public.composed_drafts.composed_by IS 'The connected tool by name ("Claude"), as the send named it.';
COMMENT ON COLUMN public.composed_drafts.rebuilt IS '[{ key, node_id, settled }]: prompts the AI wrote from memory; settled is null, kept or removed (the builder''s choice).';
COMMENT ON COLUMN public.composed_drafts.description_ai IS 'The build''s description is as the tool wrote it (ai_written). Cleared when the description changes by any other write, so the composer shows "Written by <tool>" only until the builder edits it.';
COMMENT ON COLUMN public.composed_drafts.secrets IS 'Secrets removed before anything was kept: [{ kind, count }]. Never a value.';

CREATE UNIQUE INDEX IF NOT EXISTS composed_drafts_user_key
  ON public.composed_drafts (user_id, idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_composed_drafts_user_composed
  ON public.composed_drafts (user_id, composed_at DESC);

ALTER TABLE public.composed_drafts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.composed_drafts FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.composed_drafts TO authenticated;
GRANT ALL ON public.composed_drafts TO service_role;

DROP POLICY IF EXISTS "Composed drafts are readable by their owner" ON public.composed_drafts;
DROP POLICY IF EXISTS "MC-01 revoked connector tokens are refused" ON public.composed_drafts;
CREATE POLICY "Composed drafts are readable by their owner" ON public.composed_drafts
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY "MC-01 revoked connector tokens are refused" ON public.composed_drafts
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (NOT (SELECT public.connector_blocked())) WITH CHECK (NOT (SELECT public.connector_blocked()));

-- ---------------------------------------------------------------------------
-- 2. Files a connected tool sends with a draft
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.draft_files (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  build_id    UUID        NOT NULL REFERENCES public.builds(id) ON DELETE CASCADE,
  name        TEXT        NOT NULL CHECK (char_length(name) BETWEEN 1 AND 200),
  media_type  TEXT        NOT NULL CHECK (char_length(media_type) BETWEEN 3 AND 100),
  size        BIGINT      NOT NULL CHECK (size BETWEEN 1 AND 20971520),   -- MAX_FILE_BYTES, 20 MiB
  sha256      TEXT        NOT NULL CHECK (sha256 ~ '^[0-9a-f]{64}$'),
  path        TEXT        NOT NULL,
  state       TEXT        NOT NULL DEFAULT 'declared' CHECK (state IN ('declared', 'checked', 'refused')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  checked_at  TIMESTAMPTZ NULL,
  UNIQUE (build_id, sha256),
  CONSTRAINT draft_files_path_check CHECK (path = user_id::text || '/' || build_id::text || '/' || sha256)
);

COMMENT ON TABLE public.draft_files IS
  'MC-06. Files a connected tool declared for one of its builder''s drafts, in the private draft-files bucket at {user}/{draft}/{sha256}. Checked by size and hash once uploaded. Nothing here is public.';

ALTER TABLE public.draft_files ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.draft_files FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.draft_files TO authenticated;
GRANT ALL ON public.draft_files TO service_role;

DROP POLICY IF EXISTS "Draft files are readable by their owner" ON public.draft_files;
DROP POLICY IF EXISTS "MC-01 revoked connector tokens are refused" ON public.draft_files;
CREATE POLICY "Draft files are readable by their owner" ON public.draft_files
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY "MC-01 revoked connector tokens are refused" ON public.draft_files
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (NOT (SELECT public.connector_blocked())) WITH CHECK (NOT (SELECT public.connector_blocked()));

-- The bucket, draft-files: private, 20 MiB a file (20,971,520 bytes). Made with Lovable's bucket tool BEFORE this file
-- is applied, not here: the migration and run_sql tools reject any change to a bucket's settings (supabase/BUCKETS.md).

DROP POLICY IF EXISTS "Draft files: owners read their own" ON storage.objects;
DROP POLICY IF EXISTS "Draft files: owners write their own" ON storage.objects;
DROP POLICY IF EXISTS "Draft files: owners replace their own" ON storage.objects;
DROP POLICY IF EXISTS "Draft files: owners remove their own" ON storage.objects;
DROP POLICY IF EXISTS "Draft files: only where declared" ON storage.objects;
DROP POLICY IF EXISTS "Draft files: only where declared, again" ON storage.objects;

CREATE POLICY "Draft files: owners read their own" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'draft-files' AND split_part(name, '/', 1) = (SELECT auth.uid())::text);
CREATE POLICY "Draft files: owners write their own" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'draft-files' AND split_part(name, '/', 1) = (SELECT auth.uid())::text);
CREATE POLICY "Draft files: owners replace their own" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'draft-files' AND split_part(name, '/', 1) = (SELECT auth.uid())::text)
  WITH CHECK (bucket_id = 'draft-files' AND split_part(name, '/', 1) = (SELECT auth.uid())::text);
CREATE POLICY "Draft files: owners remove their own" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'draft-files' AND split_part(name, '/', 1) = (SELECT auth.uid())::text);

-- Only to a path declared, and not yet checked: an upload target is narrow.
CREATE POLICY "Draft files: only where declared" ON storage.objects
  AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (bucket_id <> 'draft-files' OR EXISTS (
    SELECT 1 FROM public.draft_files f
     WHERE f.path = storage.objects.name AND f.user_id = (SELECT auth.uid()) AND f.state = 'declared'));
CREATE POLICY "Draft files: only where declared, again" ON storage.objects
  AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (bucket_id <> 'draft-files' OR EXISTS (
    SELECT 1 FROM public.draft_files f
     WHERE f.path = storage.objects.name AND f.user_id = (SELECT auth.uid()) AND f.state = 'declared'))
  WITH CHECK (bucket_id <> 'draft-files' OR EXISTS (
    SELECT 1 FROM public.draft_files f
     WHERE f.path = storage.objects.name AND f.user_id = (SELECT auth.uid()) AND f.state = 'declared'));

-- A connector token may write draft-files too. MC-01's three storage policies read connector_write_buckets
-- (MC-01, and 20261226130000_mc01_storage_buckets.sql for the live database); this migration adds its own row and
-- leaves those policies alone, so running either file again cannot undo the other.
INSERT INTO public.connector_write_buckets (bucket_id, added_by) VALUES ('draft-files', 'MC-06')
ON CONFLICT (bucket_id) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 3. Writing a composed draft
-- ---------------------------------------------------------------------------
-- _rows is draftOf's output (supabase/functions/_shared/format/draft.ts) plus secrets_removed; _check is checkBuild's
-- result. Errors raise with a five-letter code the edge function reads, and numbers in DETAIL, never content:
--   BGBLK blocked · BGAUT not signed in · BGCHK the check did not pass · BGBIG too large · BGDAY ten today
--   BGKEY a key used twice or named but not held · BGTYP a node type the registry lacks · BGARG a malformed row
CREATE OR REPLACE FUNCTION public.create_composed_draft(
  _rows jsonb,
  _check jsonb,
  _idempotency_key text DEFAULT NULL,
  _source_ids uuid[] DEFAULT '{}',
  _composed_by text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _uid      uuid := (SELECT auth.uid());
  _build    uuid;
  _old      public.composed_drafts%ROWTYPE;
  _today    int;
  _s        jsonb;
  _n        jsonb;
  _e        jsonb;
  _u        jsonb;
  _skeys    jsonb := '{}'::jsonb;    -- the document's session key -> typed-<uuid>
  _ids      jsonb := '{}'::jsonb;    -- the document's node key -> uuid
  _order    jsonb := '[]'::jsonb;
  _meta     jsonb := '{}'::jsonb;
  _payload  jsonb;
  _uses     jsonb;
  _pos      int := 0;
  _ord      int := 0;
  _sources  uuid[] := '{}';
  _key      text;
  _rebuilt  jsonb := '[]'::jsonb;
  _written  jsonb := '[]'::jsonb;
  _gaps     jsonb := '[]'::jsonb;
  _slug     text;
BEGIN
  -- Not refuse_connector(): this function is how a connected tool writes a draft, and only a draft (MC-06). MC-01's
  -- loop leaves a body that names it alone. A revoked tool is refused here, first.
  IF public.connector_blocked() THEN
    RAISE EXCEPTION 'This connection was revoked.' USING ERRCODE = 'BGBLK';
  END IF;
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'not signed in' USING ERRCODE = 'BGAUT';
  END IF;

  -- The checker's word, from the edge function. What this function relies on it checks again below.
  IF jsonb_typeof(_check -> 'errors') IS DISTINCT FROM 'array' OR jsonb_array_length(_check -> 'errors') > 0 THEN
    RAISE EXCEPTION 'the document did not pass the check' USING ERRCODE = 'BGCHK';
  END IF;
  IF jsonb_typeof(_rows) IS DISTINCT FROM 'object'
     OR jsonb_typeof(_rows -> 'sessions') IS DISTINCT FROM 'array'
     OR jsonb_typeof(_rows -> 'nodes') IS DISTINCT FROM 'array'
     OR jsonb_typeof(_rows -> 'title') IS DISTINCT FROM 'string'
     OR btrim(_rows ->> 'title') = '' THEN
    RAISE EXCEPTION 'malformed rows' USING ERRCODE = 'BGARG';
  END IF;
  -- Twice MAX_REQUEST_BYTES: the rows are the document under other keys, plus a source per value.
  IF octet_length(_rows::text) > 5242880 OR jsonb_array_length(_rows -> 'nodes') > 2000 OR jsonb_array_length(_rows -> 'sessions') > 100 THEN
    RAISE EXCEPTION 'too large' USING ERRCODE = 'BGBIG',
      DETAIL = json_build_object('nodes', jsonb_array_length(_rows -> 'nodes'), 'sessions', jsonb_array_length(_rows -> 'sessions'))::text;
  END IF;

  -- The same send again is the same draft.
  IF _idempotency_key IS NOT NULL THEN
    SELECT * INTO _old FROM public.composed_drafts WHERE user_id = _uid AND idempotency_key = _idempotency_key;
    IF FOUND THEN
      RETURN jsonb_build_object('build_id', _old.build_id, 'revision', _old.revision, 'reused', true, 'skipped', _old.skipped);
    END IF;
  END IF;

  -- Ten a day (MAX_COMPOSED_PER_DAY), counted here, reset at midnight UTC. One builder's sends queue on this lock.
  PERFORM pg_advisory_xact_lock(hashtextextended('composed_drafts:' || _uid::text, 0));
  SELECT count(*) INTO _today FROM public.composed_drafts
   WHERE user_id = _uid AND composed_at >= (date_trunc('day', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC');
  IF _today >= 10 THEN
    RAISE EXCEPTION 'daily limit' USING ERRCODE = 'BGDAY', DETAIL = json_build_object('limit', 10)::text;
  END IF;

  -- Sessions: a typed-<uuid> each, as the composer makes one; their facts are making.sessions_meta.
  FOR _s IN SELECT value FROM jsonb_array_elements(_rows -> 'sessions') LOOP
    _key := _s ->> 'key';
    IF _key IS NULL OR _skeys ? _key THEN
      RAISE EXCEPTION 'session key' USING ERRCODE = 'BGKEY';
    END IF;
    _skeys := _skeys || jsonb_build_object(_key, 'typed-' || gen_random_uuid()::text);
    _order := _order || to_jsonb(_skeys ->> _key);
    _meta := _meta || jsonb_build_object(_skeys ->> _key, coalesce(_s -> 'meta', '{}'::jsonb) - 'workstream'
      || CASE WHEN (_s -> 'meta') ? 'workstream' THEN jsonb_build_object('workstream', _s -> 'meta' -> 'workstream') ELSE '{}'::jsonb END);
  END LOOP;

  -- Nodes: a uuid each, every key once, every type in the registry.
  FOR _n IN SELECT value FROM jsonb_array_elements(_rows -> 'nodes') LOOP
    _key := _n ->> 'key';
    IF _key IS NULL OR _ids ? _key THEN
      RAISE EXCEPTION 'node key' USING ERRCODE = 'BGKEY';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.node_types t WHERE t.key = _n ->> 'type') THEN
      RAISE EXCEPTION 'node type' USING ERRCODE = 'BGTYP';
    END IF;
    IF jsonb_typeof(_n -> 'payload') IS DISTINCT FROM 'object' THEN
      RAISE EXCEPTION 'payload' USING ERRCODE = 'BGARG';
    END IF;
    _ids := _ids || jsonb_build_object(_key, gen_random_uuid()::text);
  END LOOP;

  -- Every name a node gives is this draft's own: its session, the step it sits in or that made it, what it uses.
  FOR _n IN SELECT value FROM jsonb_array_elements(_rows -> 'nodes') LOOP
    IF (_n ->> 'session') IS NOT NULL AND NOT _skeys ? (_n ->> 'session') THEN RAISE EXCEPTION 'session named' USING ERRCODE = 'BGKEY'; END IF;
    IF (_n ->> 'parent') IS NOT NULL AND NOT _ids ? (_n ->> 'parent') THEN RAISE EXCEPTION 'parent named' USING ERRCODE = 'BGKEY'; END IF;
    IF (_n ->> 'made_by') IS NOT NULL AND NOT _ids ? (_n ->> 'made_by') THEN RAISE EXCEPTION 'maker named' USING ERRCODE = 'BGKEY'; END IF;
    IF EXISTS (SELECT 1 FROM jsonb_array_elements(coalesce(_n -> 'uses', '[]'::jsonb)) u WHERE NOT _ids ? (u ->> 'key'))
       OR EXISTS (SELECT 1 FROM jsonb_array_elements_text(coalesce(_n -> 'tried_with', '[]'::jsonb)) k WHERE NOT _ids ? k) THEN
      RAISE EXCEPTION 'link named' USING ERRCODE = 'BGKEY';
    END IF;
    -- A step the piece was sent with is a top-level node: nesting is one level, as SW-02 stores it.
    IF (_n ->> 'parent') IS NOT NULL AND EXISTS (
      SELECT 1 FROM jsonb_array_elements(_rows -> 'nodes') p WHERE p ->> 'key' = _n ->> 'parent' AND (p ->> 'parent') IS NOT NULL) THEN
      RAISE EXCEPTION 'nested twice' USING ERRCODE = 'BGARG';
    END IF;
  END LOOP;

  -- The caller's own sources, still kept. Before MC-05 is applied there are none to name.
  IF cardinality(coalesce(_source_ids, '{}')) > 0 AND to_regclass('public.import_sources') IS NOT NULL THEN
    EXECUTE 'SELECT coalesce(array_agg(id ORDER BY id), ''{}'') FROM public.import_sources
              WHERE id = ANY($1) AND user_id = $2 AND deleted_at IS NULL'
      INTO _sources USING _source_ids, _uid;
  END IF;

  -- The build: a draft, the caller's. Nothing in _rows reaches status, published_at or creator_id.
  _slug := coalesce(nullif(left(regexp_replace(regexp_replace(lower(_rows ->> 'title'), '[^a-z0-9]+', '-', 'g'), '^-+|-+$', '', 'g'), 60), ''), 'build')
           || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
  INSERT INTO public.builds (creator_id, slug, title, outcome, shape, status, published_at, made_for, made_with, live_url, making)
  VALUES (
    _uid, _slug, left(btrim(_rows ->> 'title'), 200), left(_rows ->> 'outcome', 4000), 'other', 'draft', NULL,
    ARRAY(SELECT left(v, 200) FROM jsonb_array_elements_text(coalesce(_rows -> 'made_for', '[]'::jsonb)) v LIMIT 20),
    ARRAY(SELECT left(v, 64) FROM jsonb_array_elements_text(coalesce(_rows -> 'made_with', '[]'::jsonb)) v LIMIT 20),
    left(_rows ->> 'live_url', 2000),
    jsonb_build_object(
      'sessions', '[]'::jsonb,
      'workstreams', coalesce(_rows -> 'workstreams', '[]'::jsonb),
      'part_labels', 'numbers',
      'session_order', _order,
      'sessions_meta', _meta))
  RETURNING id INTO _build;

  INSERT INTO public.build_sessions (build_id, session_key, import_id, position, collapsed)
  SELECT _build, s.value #>> '{}', NULL, (s.ordinality - 1)::int, false
    FROM jsonb_array_elements(_order) WITH ORDINALITY s;

  -- Top-level nodes first, then the pieces sent with them.
  FOR _n IN
    SELECT value FROM jsonb_array_elements(_rows -> 'nodes') WITH ORDINALITY n
     ORDER BY (value ->> 'parent') IS NOT NULL, ordinality
  LOOP
    _uses := (SELECT coalesce(jsonb_agg(jsonb_build_object('kind', coalesce(u ->> 'kind', 'output'), 'node_id', _ids ->> (u ->> 'key'))), '[]'::jsonb)
                FROM jsonb_array_elements(coalesce(_n -> 'uses', '[]'::jsonb)) u);
    _payload := (_n -> 'payload') - ARRAY['session', 'made_by', 'uses', 'setup', 'tried_with']
      || CASE WHEN (_n ->> 'session') IS NOT NULL THEN jsonb_build_object('session', _skeys ->> (_n ->> 'session')) ELSE '{}'::jsonb END
      || CASE WHEN (_n ->> 'made_by') IS NOT NULL THEN jsonb_build_object('made_by', _ids ->> (_n ->> 'made_by')) ELSE '{}'::jsonb END
      || CASE WHEN jsonb_array_length(_uses) > 0 THEN jsonb_build_object('uses', _uses) ELSE '{}'::jsonb END
      || CASE WHEN jsonb_array_length(coalesce(_n -> 'tried_with', '[]'::jsonb)) > 0
              THEN jsonb_build_object('tried_with', (SELECT jsonb_agg(_ids ->> k) FROM jsonb_array_elements_text(_n -> 'tried_with') k))
              ELSE '{}'::jsonb END
      || CASE WHEN (_n ->> 'setup') IS NOT NULL
              THEN jsonb_build_object('setup', jsonb_build_object('session', _skeys ->> (_n ->> 'session'), 'kind', _n ->> 'setup'))
              ELSE '{}'::jsonb END;
    INSERT INTO public.build_nodes (id, build_id, parent_id, position, type, title, payload, source_ref)
    VALUES (
      (_ids ->> (_n ->> 'key'))::uuid, _build,
      CASE WHEN (_n ->> 'parent') IS NOT NULL THEN (_ids ->> (_n ->> 'parent'))::uuid END,
      CASE WHEN (_n ->> 'parent') IS NOT NULL THEN coalesce((_n ->> 'position')::int, 0) ELSE _pos END,
      _n ->> 'type', left(_n ->> 'title', 500), _payload,
      jsonb_build_object('composed', jsonb_build_object(
        'key', _n ->> 'key', 'values', coalesce(_n -> 'values', '{}'::jsonb), 'sha', md5(_payload::text))));
    IF (_n ->> 'parent') IS NULL THEN _pos := _pos + 1; END IF;
  END LOOP;

  -- What happened at each step, in order.
  FOR _e IN SELECT value FROM jsonb_array_elements(coalesce(_rows -> 'events', '[]'::jsonb)) LOOP
    IF (_e ->> 'kind') NOT IN ('milestone', 'breakage', 'deploy', 'note') OR NOT _ids ? (_e ->> 'step') THEN
      RAISE EXCEPTION 'event' USING ERRCODE = 'BGARG';
    END IF;
    _ord := _ord + 1;
    INSERT INTO public.build_events (build_id, ordinal, kind, payload, visibility)
    VALUES (_build, _ord, _e ->> 'kind', jsonb_build_object('text', left(_e ->> 'text', 4000), 'node_id', _ids ->> (_e ->> 'step')), 'kept');
  END LOOP;

  _rebuilt := (SELECT coalesce(jsonb_agg(jsonb_build_object('key', k, 'node_id', _ids ->> k, 'settled', NULL)), '[]'::jsonb)
                 FROM jsonb_array_elements_text(coalesce(_rows -> 'rebuilt', '[]'::jsonb)) k WHERE _ids ? k);
  _written := (SELECT coalesce(jsonb_agg(_ids ->> k), '[]'::jsonb)
                 FROM jsonb_array_elements_text(coalesce(_rows -> 'ai_written', '[]'::jsonb)) k WHERE _ids ? k);
  _gaps := (SELECT coalesce(jsonb_agg(jsonb_build_object('text', left(g ->> 'text', 1000), 'node_id', _ids ->> (g ->> 'where'))), '[]'::jsonb)
              FROM jsonb_array_elements(coalesce(_rows -> 'gaps', '[]'::jsonb)) g);

  INSERT INTO public.composed_drafts (
    build_id, user_id, client_id, composed_by, idempotency_key, source_ids, tools, counts, "values", gaps, rebuilt,
    ai_written, description_ai, skipped, secrets, classification)
  VALUES (
    _build, _uid, nullif((SELECT auth.jwt()) ->> 'client_id', ''), left(_composed_by, 64), _idempotency_key, _sources,
    ARRAY(SELECT DISTINCT left(v, 64) FROM jsonb_array_elements_text(coalesce(_rows -> 'made_with', '[]'::jsonb)) v),
    coalesce(_check -> 'counts', '{}'::jsonb), coalesce(_rows -> 'values', '{}'::jsonb), _gaps, _rebuilt, _written,
    coalesce(_rows -> 'values' -> 'description' ->> 'source', '') = 'ai_written' AND coalesce(_rows ->> 'outcome', '') <> '',
    coalesce(_rows -> 'skipped', '[]'::jsonb), coalesce(_rows -> 'secrets_removed', '[]'::jsonb),
    coalesce(_check -> 'classification', '{}'::jsonb));

  RETURN jsonb_build_object('build_id', _build, 'revision', 1, 'reused', false, 'skipped', coalesce(_rows -> 'skipped', '[]'::jsonb),
    'sources', to_jsonb(_sources));
END;
$$;

COMMENT ON FUNCTION public.create_composed_draft(jsonb, jsonb, text, uuid[], text) IS
  'MC-06. Writes a draft owned by the caller from draftOf''s rows of a checked openbuilds-build document. Never publishes; ten a day.';

REVOKE ALL ON FUNCTION public.create_composed_draft(jsonb, jsonb, text, uuid[], text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_composed_draft(jsonb, jsonb, text, uuid[], text) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 4. Changing a composed draft
-- ---------------------------------------------------------------------------
-- _patches is patchesOf's output. All or nothing. Raises BGNOF (no such draft of the caller's), BGPUB (it is no longer a
-- draft), BGKEY (a key the draft does not hold), BGTYP (a replacement of another kind), BGEDT (the builder changed it).
CREATE OR REPLACE FUNCTION public.update_composed_draft(_draft_id uuid, _base_revision integer, _patches jsonb)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _uid     uuid := (SELECT auth.uid());
  _rec     public.composed_drafts%ROWTYPE;
  _p       jsonb;
  _node    public.build_nodes%ROWTYPE;
  _payload jsonb;
  _changed int := 0;
  _at      int := -1;
  _desc_ai boolean := NULL;
BEGIN
  -- Not refuse_connector(): a connected tool changes the drafts it composed (MC-06). Revoked tools are refused here.
  IF public.connector_blocked() THEN
    RAISE EXCEPTION 'This connection was revoked.' USING ERRCODE = 'BGBLK';
  END IF;
  IF _uid IS NULL THEN RAISE EXCEPTION 'not signed in' USING ERRCODE = 'BGAUT'; END IF;
  IF jsonb_typeof(_patches) IS DISTINCT FROM 'array' OR jsonb_array_length(_patches) > 200 OR octet_length(_patches::text) > 5242880 THEN
    RAISE EXCEPTION 'malformed patches' USING ERRCODE = 'BGARG';
  END IF;

  SELECT * INTO _rec FROM public.composed_drafts WHERE build_id = _draft_id AND user_id = _uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'no such draft' USING ERRCODE = 'BGNOF'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.builds b WHERE b.id = _draft_id AND b.creator_id = _uid AND b.status = 'draft') THEN
    RAISE EXCEPTION 'not a draft' USING ERRCODE = 'BGPUB';
  END IF;

  -- A stale base changes nothing and says where the draft is now.
  IF _base_revision IS DISTINCT FROM _rec.revision THEN
    RETURN jsonb_build_object('build_id', _draft_id, 'revision', _rec.revision, 'stale', true, 'changed', 0);
  END IF;

  FOR _p IN SELECT value FROM jsonb_array_elements(_patches) LOOP
    _at := _at + 1;
    IF (_p ->> 'op') = 'set_title' THEN
      IF btrim(coalesce(_p ->> 'value', '')) = '' THEN RAISE EXCEPTION 'title' USING ERRCODE = 'BGARG'; END IF;
      UPDATE public.builds SET title = left(btrim(_p ->> 'value'), 200) WHERE id = _draft_id;
      _rec."values" := _rec."values" || jsonb_build_object('title', coalesce(_p -> 'origin', '{}'::jsonb));
    ELSIF (_p ->> 'op') = 'set_description' THEN
      UPDATE public.builds SET outcome = left(_p ->> 'value', 4000) WHERE id = _draft_id;
      _rec."values" := _rec."values" || jsonb_build_object('description', coalesce(_p -> 'origin', '{}'::jsonb));
      _desc_ai := coalesce(_p -> 'origin' ->> 'source', '') = 'ai_written' AND coalesce(_p ->> 'value', '') <> '';
    ELSIF (_p ->> 'op') IN ('replace', 'remove') THEN
      SELECT * INTO _node FROM public.build_nodes n
       WHERE n.build_id = _draft_id AND n.source_ref -> 'composed' ->> 'key' = _p ->> 'key'
       FOR UPDATE;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'key' USING ERRCODE = 'BGKEY', DETAIL = json_build_object('index', _at)::text;
      END IF;
      -- What the builder changed in the composer is theirs: a composed node changed since it was written is left alone.
      IF md5(_node.payload::text) IS DISTINCT FROM (_node.source_ref -> 'composed' ->> 'sha') THEN
        RAISE EXCEPTION 'changed by the builder' USING ERRCODE = 'BGEDT', DETAIL = json_build_object('index', _at)::text;
      END IF;
      IF (_p ->> 'op') = 'remove' THEN
        DELETE FROM public.build_nodes WHERE id = _node.id;
        _rec.rebuilt := (SELECT coalesce(jsonb_agg(r), '[]'::jsonb) FROM jsonb_array_elements(_rec.rebuilt) r WHERE r ->> 'node_id' <> _node.id::text);
      ELSE
        IF (_p ->> 'type') IS DISTINCT FROM _node.type OR jsonb_typeof(_p -> 'payload') IS DISTINCT FROM 'object' THEN
          RAISE EXCEPTION 'type' USING ERRCODE = 'BGTYP', DETAIL = json_build_object('index', _at)::text;
        END IF;
        -- Content changes; where it sits does not.
        _payload := (_p -> 'payload') - ARRAY['session', 'made_by', 'uses', 'setup', 'tried_with', 'order', 'step']
          || (SELECT coalesce(jsonb_object_agg(k, v), '{}'::jsonb) FROM jsonb_each(_node.payload) AS e(k, v)
               WHERE k IN ('session', 'made_by', 'uses', 'setup', 'tried_with', 'order', 'step'));
        UPDATE public.build_nodes
           SET payload = _payload,
               title = CASE WHEN _p ? 'title' THEN left(_p ->> 'title', 500) ELSE title END,
               source_ref = jsonb_build_object('composed', jsonb_build_object(
                 'key', _p ->> 'key', 'values', coalesce(_p -> 'values', '{}'::jsonb), 'sha', md5(_payload::text)))
         WHERE id = _node.id;
        -- A prompt that is now quoted is no longer rebuilt.
        IF coalesce(_p -> 'values' -> 'text' ->> 'source', '') <> 'rebuilt' THEN
          _rec.rebuilt := (SELECT coalesce(jsonb_agg(r), '[]'::jsonb) FROM jsonb_array_elements(_rec.rebuilt) r WHERE r ->> 'node_id' <> _node.id::text);
        END IF;
      END IF;
    ELSE
      RAISE EXCEPTION 'op' USING ERRCODE = 'BGARG', DETAIL = json_build_object('index', _at)::text;
    END IF;
    _changed := _changed + 1;
  END LOOP;

  UPDATE public.composed_drafts
     SET revision = _rec.revision + 1, "values" = _rec."values", rebuilt = _rec.rebuilt, updated_at = now(),
         -- The description the tool set now (after the trigger below cleared the old tag), else as it stands.
         description_ai = coalesce(_desc_ai, description_ai)
   WHERE build_id = _draft_id;

  RETURN jsonb_build_object('build_id', _draft_id, 'revision', _rec.revision + 1, 'stale', false, 'changed', _changed);
END;
$$;

COMMENT ON FUNCTION public.update_composed_draft(uuid, integer, jsonb) IS
  'MC-06. Changes steps and pieces of a composed draft by key, all or nothing, while it is the caller''s draft. A stale revision changes nothing.';

REVOKE ALL ON FUNCTION public.update_composed_draft(uuid, integer, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_composed_draft(uuid, integer, jsonb) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 4b. The description's tag goes when anything else changes the description
-- ---------------------------------------------------------------------------
-- MC-03: what the tool wrote says so until the builder changes it. Any change to builds.outcome clears the tag;
-- update_composed_draft sets it again afterwards when the tool itself wrote the new description.
CREATE OR REPLACE FUNCTION public.composed_description_edited()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  UPDATE public.composed_drafts SET description_ai = false WHERE build_id = NEW.id AND description_ai;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.composed_description_edited() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS composed_description_edited ON public.builds;
CREATE TRIGGER composed_description_edited
  AFTER UPDATE OF outcome ON public.builds
  FOR EACH ROW
  WHEN (OLD.outcome IS DISTINCT FROM NEW.outcome)
  EXECUTE FUNCTION public.composed_description_edited();

-- ---------------------------------------------------------------------------
-- 5. The builder's choice about a rebuilt prompt: Keep, marked rebuilt, or Remove. Browser only.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.settle_composed_rebuilt(_draft_id uuid, _node_id uuid, _choice text)
RETURNS void
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _uid uuid := (SELECT auth.uid());
BEGIN
  PERFORM public.refuse_connector();
  IF _choice NOT IN ('kept', 'removed') THEN RAISE EXCEPTION 'choice' USING ERRCODE = 'BGARG'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.composed_drafts d JOIN public.builds b ON b.id = d.build_id
     WHERE d.build_id = _draft_id AND d.user_id = _uid AND b.status = 'draft'
       AND EXISTS (SELECT 1 FROM jsonb_array_elements(d.rebuilt) r WHERE r ->> 'node_id' = _node_id::text)) THEN
    RAISE EXCEPTION 'no such rebuilt prompt' USING ERRCODE = 'BGNOF';
  END IF;
  IF _choice = 'removed' THEN
    DELETE FROM public.build_nodes WHERE id = _node_id AND build_id = _draft_id;
  END IF;
  UPDATE public.composed_drafts
     SET rebuilt = (SELECT jsonb_agg(CASE WHEN r ->> 'node_id' = _node_id::text THEN r || jsonb_build_object('settled', _choice) ELSE r END)
                      FROM jsonb_array_elements(rebuilt) r),
         updated_at = now()
   WHERE build_id = _draft_id;
END;
$$;

COMMENT ON FUNCTION public.settle_composed_rebuilt(uuid, uuid, text) IS
  'MC-06. The builder keeps a rebuilt prompt, marked rebuilt, or removes it. Refuses a connected tool.';

REVOKE ALL ON FUNCTION public.settle_composed_rebuilt(uuid, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.settle_composed_rebuilt(uuid, uuid, text) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 6. Files: declare, then check once uploaded
-- ---------------------------------------------------------------------------
-- BGNOF no such draft of the caller's · BGPUB not a draft · BGFIL twenty files already · BGARG out of bounds
CREATE OR REPLACE FUNCTION public.declare_draft_file(_draft_id uuid, _name text, _media_type text, _size bigint, _sha256 text)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _uid uuid := (SELECT auth.uid());
  _row public.draft_files%ROWTYPE;
BEGIN
  -- Not refuse_connector(): a connected tool sends the files of the drafts it composes (MC-06).
  IF public.connector_blocked() THEN RAISE EXCEPTION 'This connection was revoked.' USING ERRCODE = 'BGBLK'; END IF;
  IF _uid IS NULL THEN RAISE EXCEPTION 'not signed in' USING ERRCODE = 'BGAUT'; END IF;
  IF _size IS NULL OR _size < 1 OR _size > 20971520 OR _sha256 !~ '^[0-9a-f]{64}$'
     OR char_length(coalesce(_name, '')) NOT BETWEEN 1 AND 200 OR char_length(coalesce(_media_type, '')) NOT BETWEEN 3 AND 100 THEN
    RAISE EXCEPTION 'out of bounds' USING ERRCODE = 'BGARG';
  END IF;
  PERFORM 1 FROM public.builds b WHERE b.id = _draft_id AND b.creator_id = _uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'no such draft' USING ERRCODE = 'BGNOF'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.builds b WHERE b.id = _draft_id AND b.status = 'draft') THEN
    RAISE EXCEPTION 'not a draft' USING ERRCODE = 'BGPUB';
  END IF;

  SELECT * INTO _row FROM public.draft_files WHERE build_id = _draft_id AND sha256 = _sha256;
  IF FOUND THEN
    RETURN jsonb_build_object('id', _row.id, 'path', _row.path, 'state', _row.state, 'size', _row.size);
  END IF;
  IF (SELECT count(*) FROM public.draft_files WHERE build_id = _draft_id AND state <> 'refused') >= 20 THEN
    RAISE EXCEPTION 'too many files' USING ERRCODE = 'BGFIL', DETAIL = json_build_object('limit', 20)::text;
  END IF;
  INSERT INTO public.draft_files (user_id, build_id, name, media_type, size, sha256, path)
  VALUES (_uid, _draft_id, _name, _media_type, _size, _sha256, _uid::text || '/' || _draft_id::text || '/' || _sha256)
  RETURNING * INTO _row;
  RETURN jsonb_build_object('id', _row.id, 'path', _row.path, 'state', _row.state, 'size', _row.size);
END;
$$;

REVOKE ALL ON FUNCTION public.declare_draft_file(uuid, text, text, bigint, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.declare_draft_file(uuid, text, text, bigint, text) TO authenticated, service_role;

-- The edge function downloads the object, hashes it and says whether it matched. The size is checked here too, from the
-- object's own metadata; a file whose object is missing stays declared.
CREATE OR REPLACE FUNCTION public.check_draft_file(_draft_id uuid, _sha256 text, _matched boolean)
RETURNS text
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _uid  uuid := (SELECT auth.uid());
  _row  public.draft_files%ROWTYPE;
  _size bigint;
BEGIN
  -- Not refuse_connector(): see declare_draft_file.
  IF public.connector_blocked() THEN RAISE EXCEPTION 'This connection was revoked.' USING ERRCODE = 'BGBLK'; END IF;
  SELECT * INTO _row FROM public.draft_files WHERE build_id = _draft_id AND sha256 = _sha256 AND user_id = _uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'no such file' USING ERRCODE = 'BGNOF'; END IF;
  IF _row.state <> 'declared' THEN RETURN _row.state; END IF;
  SELECT (o.metadata ->> 'size')::bigint INTO _size FROM storage.objects o WHERE o.bucket_id = 'draft-files' AND o.name = _row.path;
  IF NOT FOUND THEN RETURN 'declared'; END IF;
  UPDATE public.draft_files
     SET state = CASE WHEN _matched AND _size IS NOT DISTINCT FROM _row.size THEN 'checked' ELSE 'refused' END, checked_at = now()
   WHERE id = _row.id
  RETURNING state INTO _row.state;
  RETURN _row.state;
END;
$$;

REVOKE ALL ON FUNCTION public.check_draft_file(uuid, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.check_draft_file(uuid, text, boolean) TO authenticated, service_role;
