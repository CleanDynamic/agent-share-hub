-- =============================================================================
-- MC-05 — sources: every send kept as a source
-- =============================================================================
-- Written for Miles to apply; never applied from a session. Safe to run twice. Additive: no column, table, index or
-- row is dropped. Apply after 20261225120000_mc02_imports_that_hold.sql, whose functions this one calls.
--
-- Today a finish parses the joined, redacted text into a proposal and then removes every chunk: no copy of what was
-- sent survives (design/audits/mc/mc-05-before.md). This keeps one:
--
--   1. public.import_sources: one row per source a builder sent. Owner-only. What it holds is metadata: who sent it
--      (client_id from the verified token, never the caller's say-so), the tool, how it arrived, its session id and
--      revision, a title, project hints, a manifest of entries (name, media type, size, hash), secret findings as
--      counts by kind, known losses as codes, and the path of the redacted copy in the private imports bucket.
--   2. import_sessions.source_id: every import that became (or repeated) a source points at it. A later revision of
--      the same source session updates the same source row; each revision's copy keeps its own object.
--   3. import_complete_source: import_complete (MC-02) and the source row in ONE transaction, so a proposal is never
--      written without its source, nor a source without its proposal.
--   4. The guards. Outside that function a client may only mark its own source deleted (and then clear the path once
--      the object is gone), from the browser. A connected tool deletes nothing.
--   5. The imports bucket takes objects up to 1,200,000 bytes (MAX_TOTAL_BYTES), the largest redacted copy. Chunks
--      stay at 50,000 bytes in import_append and in the connector.
--   6. import_raw_overdue: the caller's own chunk objects that should be gone (their import finished, or ran past its
--      seven days). The connector removes them at the next begin and reports the count when there were any.
--
-- Retention (design/reference/connector/README.md, Retention): raw chunks 7 days or until processed; the redacted
-- copy until the builder deletes the source.
--
-- MC-07's group membership table must reference import_sources(id) and drop a deleted source's membership: there are
-- no groups yet, so there is nothing here to remove.
--
-- Until this is applied, supabase/functions/mcp keeps its MC-02 path: it probes for import_sources and, when PostgREST
-- answers that there is no such table, finishes as before and keeps no copy. The Drafts page shows sessions as before.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. The source record
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.import_sources (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  client_id         TEXT        NULL CHECK (client_id IS NULL OR char_length(client_id) <= 200),
  tool              TEXT        NULL CHECK (tool IS NULL OR char_length(tool) <= 64),
  source_kind       TEXT        NULL CHECK (source_kind IS NULL OR source_kind IN ('export_file', 'session_log', 'paste', 'model_supplied')),
  source_session_id TEXT        NULL CHECK (source_session_id IS NULL OR char_length(source_session_id) <= 200),
  revision          INTEGER     NOT NULL DEFAULT 1 CHECK (revision >= 1),
  title             TEXT        NULL CHECK (title IS NULL OR char_length(title) <= 200),
  project_hints     JSONB       NOT NULL DEFAULT '{}'::jsonb
                                CHECK (jsonb_typeof(project_hints) = 'object' AND octet_length(project_hints::text) <= 8000),
  entries           JSONB       NOT NULL DEFAULT '[]'::jsonb
                                CHECK (jsonb_typeof(entries) = 'array' AND jsonb_array_length(entries) <= 200),
  secret_findings   JSONB       NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(secret_findings) = 'array'),
  known_losses      JSONB       NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(known_losses) = 'array'),
  redacted_path     TEXT        NULL,
  raw_expires_at    TIMESTAMPTZ NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at        TIMESTAMPTZ NULL,
  -- The copy sits in its owner's folder, under sources/, named by the import that wrote it.
  CONSTRAINT import_sources_redacted_path_check CHECK (
    redacted_path IS NULL
    OR redacted_path ~ ('^' || user_id::text || '/sources/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.txt$'))
);

COMMENT ON TABLE public.import_sources IS
  'MC-05. One row per source a builder sent: metadata and the path of the copy with secrets removed, never text. Written only through import_complete_source; the owner''s browser may mark it deleted. Kept until the builder deletes it.';
COMMENT ON COLUMN public.import_sources.client_id IS 'The connected tool''s OAuth client_id, from the verified token. Null for a send from the browser.';
COMMENT ON COLUMN public.import_sources.tool IS 'The harness or app that made the source: the reader''s harness when it names one, else the connected tool the send named.';
COMMENT ON COLUMN public.import_sources.revision IS 'The latest revision of this source session (MC-02''s source_revision); 1 for a source with no session id.';
COMMENT ON COLUMN public.import_sources.redacted_path IS 'The latest revision''s copy, secrets removed, in the private imports bucket. Null once the source is deleted and its objects removed.';
COMMENT ON COLUMN public.import_sources.raw_expires_at IS 'When the latest revision''s raw chunks must be gone: its import''s expires_at (7 days). They are removed at finish.';

CREATE INDEX IF NOT EXISTS idx_import_sources_user_created
  ON public.import_sources (user_id, created_at DESC) WHERE deleted_at IS NULL;

ALTER TABLE public.import_sources ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.import_sources FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.import_sources TO authenticated;

DROP POLICY IF EXISTS "Import sources are readable by their owner" ON public.import_sources;
DROP POLICY IF EXISTS "Import sources are written by their owner" ON public.import_sources;
DROP POLICY IF EXISTS "Import sources are marked by their owner" ON public.import_sources;
DROP POLICY IF EXISTS "MC-01 revoked connector tokens are refused" ON public.import_sources;
CREATE POLICY "Import sources are readable by their owner" ON public.import_sources
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY "Import sources are written by their owner" ON public.import_sources
  FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "Import sources are marked by their owner" ON public.import_sources
  FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
-- MC-01's block list, as on every other table.
CREATE POLICY "MC-01 revoked connector tokens are refused" ON public.import_sources
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (NOT (SELECT public.connector_blocked())) WITH CHECK (NOT (SELECT public.connector_blocked()));

-- ---------------------------------------------------------------------------
-- 2. import_sessions.source_id
-- ---------------------------------------------------------------------------
ALTER TABLE public.import_sessions
  ADD COLUMN IF NOT EXISTS source_id UUID NULL REFERENCES public.import_sources(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_import_sessions_source ON public.import_sessions (source_id) WHERE source_id IS NOT NULL;

COMMENT ON COLUMN public.import_sessions.source_id IS
  'MC-05. The source this import became, or repeated (a duplicate points at its twin''s source). Written only by import_complete_source.';

-- MC-02's guard, with source_id among the columns only the import functions write. The rest is unchanged.
CREATE OR REPLACE FUNCTION public.guard_import_sessions()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  -- The owner of the table, the service role and the nightly job are not clients.
  IF current_user NOT IN ('authenticated', 'anon') OR public.import_pipe_on() THEN
    RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
  END IF;

  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'An import is discarded, not deleted. Open the Drafts page to discard it.'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF TG_OP = 'INSERT' THEN
    -- An empty open import, as import_begin makes one. Everything that counts is fixed here.
    NEW.status := 'open';
    NEW.chunk_count := 0;
    NEW.total_chars := 0;
    NEW.total_bytes := 0;
    NEW.expected_chunks := NULL;
    NEW.content_hash := NULL;
    NEW.reader_id := NULL;
    NEW.detection_reason := NULL;
    NEW.proposal := NULL;
    NEW.secret_findings := NULL;
    NEW.error := NULL;
    NEW.build_id := NULL;
    NEW.sealed_at := NULL;
    NEW.lease_token := NULL;
    NEW.lease_until := NULL;
    NEW.attempts := 0;
    NEW.source_session_id := NULL;
    NEW.source_revision := NULL;
    NEW.revision_of := NULL;
    NEW.duplicate_of := NULL;
    NEW.source_id := NULL;
    NEW.created_at := now();
    NEW.expires_at := now() + interval '7 days';
    RETURN NEW;
  END IF;

  -- UPDATE. What the browser does: claim a parsed import into a draft, discard it, expire an overdue one, correct
  -- the model. Every other column belongs to the pipe.
  IF (NEW.id, NEW.user_id, NEW.client, NEW.source_hint, NEW.fingerprint, NEW.content_hash, NEW.chunk_count,
      NEW.expected_chunks, NEW.total_chars, NEW.total_bytes, NEW.declared_turns, NEW.declared_chars, NEW.reader_id,
      NEW.detection_reason, NEW.secret_findings, NEW.error, NEW.target_build_id, NEW.created_at, NEW.expires_at,
      NEW.sealed_at, NEW.lease_token, NEW.lease_until, NEW.attempts, NEW.source_session_id, NEW.source_revision,
      NEW.revision_of, NEW.duplicate_of, NEW.source_id)
     IS DISTINCT FROM
     (OLD.id, OLD.user_id, OLD.client, OLD.source_hint, OLD.fingerprint, OLD.content_hash, OLD.chunk_count,
      OLD.expected_chunks, OLD.total_chars, OLD.total_bytes, OLD.declared_turns, OLD.declared_chars, OLD.reader_id,
      OLD.detection_reason, OLD.secret_findings, OLD.error, OLD.target_build_id, OLD.created_at, OLD.expires_at,
      OLD.sealed_at, OLD.lease_token, OLD.lease_until, OLD.attempts, OLD.source_session_id, OLD.source_revision,
      OLD.revision_of, OLD.duplicate_of, OLD.source_id)
     OR NEW.proposal IS DISTINCT FROM OLD.proposal
  THEN
    RAISE EXCEPTION 'Imports change only through the connector''s import functions.'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF NEW.build_id IS DISTINCT FROM OLD.build_id AND NOT (OLD.status = 'parsed' AND NEW.status = 'claimed') THEN
    RAISE EXCEPTION 'Imports change only through the connector''s import functions.'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status AND NOT (
       (OLD.status = 'parsed' AND NEW.status IN ('claimed', 'expired'))
    OR (OLD.status IN ('open', 'waiting_for_chunks', 'assembling', 'sealed', 'processing', 'failed_retryable')
        AND OLD.expires_at < now() AND NEW.status = 'expired')
  ) THEN
    RAISE EXCEPTION 'Imports change only through the connector''s import functions.'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  RETURN NEW;
END
$$;

REVOKE ALL ON FUNCTION public.guard_import_sessions() FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. The guard on sources
-- ---------------------------------------------------------------------------
-- Outside import_complete_source, a signed-in caller may do one thing: its browser marks its own source deleted, and
-- once the objects are removed clears the path. A connected tool may do nothing here: deleting is the builder's.
CREATE OR REPLACE FUNCTION public.guard_import_sources()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') OR public.import_pipe_on() THEN
    RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
  END IF;

  IF TG_OP <> 'UPDATE' THEN
    RAISE EXCEPTION 'Sources are kept by the connector''s import functions and deleted from the Drafts page.'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF public.is_connector() THEN
    RAISE EXCEPTION 'A connected tool cannot delete a source. Open OpenBuilds in your browser to do it.'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF (NEW.id, NEW.user_id, NEW.client_id, NEW.tool, NEW.source_kind, NEW.source_session_id, NEW.revision, NEW.title,
      NEW.project_hints, NEW.entries, NEW.secret_findings, NEW.known_losses, NEW.raw_expires_at, NEW.created_at)
     IS DISTINCT FROM
     (OLD.id, OLD.user_id, OLD.client_id, OLD.tool, OLD.source_kind, OLD.source_session_id, OLD.revision, OLD.title,
      OLD.project_hints, OLD.entries, OLD.secret_findings, OLD.known_losses, OLD.raw_expires_at, OLD.created_at)
     -- Deleted stays deleted.
     OR (OLD.deleted_at IS NOT NULL AND NEW.deleted_at IS NULL)
     OR (NEW.deleted_at IS NULL AND OLD.deleted_at IS NULL AND NEW.redacted_path IS DISTINCT FROM OLD.redacted_path)
     -- The path only ever goes away, and only from a deleted source.
     OR (NEW.redacted_path IS NOT NULL AND NEW.redacted_path IS DISTINCT FROM OLD.redacted_path)
  THEN
    RAISE EXCEPTION 'A source can only be deleted.'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  -- The server's time, once. Deleting again (a retry that removes the copies left behind) keeps the first.
  NEW.deleted_at := CASE WHEN OLD.deleted_at IS NOT NULL THEN OLD.deleted_at
                         WHEN NEW.deleted_at IS NOT NULL THEN now() END;
  NEW.updated_at := now();
  RETURN NEW;
END
$$;

REVOKE ALL ON FUNCTION public.guard_import_sources() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS guard_import_sources ON public.import_sources;
CREATE TRIGGER guard_import_sources
  BEFORE INSERT OR UPDATE OR DELETE ON public.import_sources
  FOR EACH ROW EXECUTE FUNCTION public.guard_import_sources();

-- ---------------------------------------------------------------------------
-- 5. The bucket takes a whole redacted copy
-- ---------------------------------------------------------------------------
-- Set with Lovable's bucket tool, not here: the migration and run_sql tools reject any change to a bucket's settings. The
-- imports bucket's file size limit is raised to 1,200,000 bytes BEFORE this file is applied (supabase/BUCKETS.md).

-- ---------------------------------------------------------------------------
-- 3. import_complete_source
-- ---------------------------------------------------------------------------
-- import_complete, then, for a parsed import, its source; for a duplicate, the twin's source. One transaction.
--
-- _source carries what only the connector knows: title, tool, entries, project_hints, and redacted_path, which must be
-- the caller's own {user}/sources/{import}.txt. Everything else is the server's: client_id from the token, the
-- secret findings and the revision from the import row, how it arrived and the known losses from the proposal's
-- provenance (MC-03), raw_expires_at from the import's expires_at. Text values are cut to their column's length.
--
-- A later revision of a source session (MC-02's revision_of) updates the source its earlier revision made, unless that
-- source was deleted; then it is a new source.
--
-- Answers import_complete's answer, plus source_id for parsed and duplicate. BGARG _source is not one; anything
-- import_complete raises is raised unchanged.
CREATE OR REPLACE FUNCTION public.import_complete_source(
  _import_id uuid, _lease uuid, _outcome text, _result jsonb DEFAULT '{}'::jsonb, _source jsonb DEFAULT '{}'::jsonb)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  _uid      uuid := (SELECT auth.uid());
  _client   text := nullif(left(coalesce((SELECT auth.jwt()) ->> 'client_id', ''), 200), '');
  _done     jsonb;
  _row      public.import_sessions%ROWTYPE;
  _path     text;
  _kind     text;
  _losses   jsonb;
  _entries  jsonb;
  _hints    jsonb;
  _previous uuid;
  _sid      uuid;
BEGIN
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'not signed in' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF _source IS NULL OR jsonb_typeof(_source) <> 'object' THEN
    RAISE EXCEPTION 'argument out of bounds' USING ERRCODE = 'BGARG';
  END IF;
  IF _outcome = 'parsed' THEN
    _path := _uid::text || '/sources/' || _import_id::text || '.txt';
    IF _source ->> 'redacted_path' IS DISTINCT FROM _path THEN
      RAISE EXCEPTION 'argument out of bounds' USING ERRCODE = 'BGARG';
    END IF;
  END IF;

  _done := public.import_complete(_import_id, _lease, _outcome, _result);
  IF _done ->> 'state' NOT IN ('parsed', 'duplicate') THEN
    RETURN _done;
  END IF;

  PERFORM set_config('openbuilds.import_pipe', 'on', true);

  IF _done ->> 'state' = 'duplicate' THEN
    SELECT source_id INTO _sid FROM public.import_sessions
     WHERE id = (_done ->> 'twin_id')::uuid AND user_id = _uid;
    UPDATE public.import_sessions SET source_id = _sid WHERE id = _import_id;
    PERFORM set_config('openbuilds.import_pipe', '', true);
    RETURN _done || jsonb_build_object('source_id', _sid);
  END IF;

  SELECT * INTO _row FROM public.import_sessions WHERE id = _import_id AND user_id = _uid;

  _kind := _row.proposal -> 'provenance' ->> 'source_kind';
  IF _kind IS NULL OR _kind NOT IN ('export_file', 'session_log', 'paste', 'model_supplied') THEN
    _kind := NULL;
  END IF;
  SELECT coalesce(jsonb_agg(v), '[]'::jsonb) INTO _losses
    FROM jsonb_array_elements_text(
           CASE WHEN jsonb_typeof(_row.proposal -> 'provenance' -> 'known_losses') = 'array'
                THEN _row.proposal -> 'provenance' -> 'known_losses' ELSE '[]'::jsonb END) v
   WHERE v IN ('secrets_removed', 'chars_short_of_declared', 'turns_short_of_declared');
  _entries := CASE WHEN jsonb_typeof(_source -> 'entries') = 'array' AND jsonb_array_length(_source -> 'entries') <= 200
                   THEN _source -> 'entries' ELSE '[]'::jsonb END;
  _hints := CASE WHEN jsonb_typeof(_source -> 'project_hints') = 'object'
                  AND octet_length((_source -> 'project_hints')::text) <= 8000
                 THEN _source -> 'project_hints' ELSE '{}'::jsonb END;

  -- The source the earlier revision made, if it is still there.
  IF _row.revision_of IS NOT NULL THEN
    SELECT s.id INTO _previous
      FROM public.import_sessions i JOIN public.import_sources s ON s.id = i.source_id
     WHERE i.id = _row.revision_of AND i.user_id = _uid AND s.user_id = _uid AND s.deleted_at IS NULL;
  END IF;

  IF _previous IS NOT NULL THEN
    UPDATE public.import_sources
       SET revision = greatest(revision + 1, coalesce(_row.source_revision, 0)),
           client_id = _client,
           tool = coalesce(nullif(left(_source ->> 'tool', 64), ''), tool),
           source_kind = coalesce(_kind, source_kind),
           title = coalesce(nullif(left(_source ->> 'title', 200), ''), title),
           project_hints = _hints,
           entries = _entries,
           secret_findings = coalesce(_row.secret_findings, '[]'::jsonb),
           known_losses = _losses,
           redacted_path = _path,
           raw_expires_at = _row.expires_at,
           updated_at = now()
     WHERE id = _previous
    RETURNING id INTO _sid;
  ELSE
    INSERT INTO public.import_sources
      (user_id, client_id, tool, source_kind, source_session_id, revision, title, project_hints, entries,
       secret_findings, known_losses, redacted_path, raw_expires_at)
    VALUES
      (_uid, _client, nullif(left(_source ->> 'tool', 64), ''), _kind, _row.source_session_id,
       greatest(coalesce(_row.source_revision, 1), 1), nullif(left(_source ->> 'title', 200), ''), _hints, _entries,
       coalesce(_row.secret_findings, '[]'::jsonb), _losses, _path, _row.expires_at)
    RETURNING id INTO _sid;
  END IF;

  UPDATE public.import_sessions SET source_id = _sid WHERE id = _import_id;
  PERFORM set_config('openbuilds.import_pipe', '', true);
  RETURN _done || jsonb_build_object('source_id', _sid);
END
$$;

COMMENT ON FUNCTION public.import_complete_source(uuid, uuid, text, jsonb, jsonb) IS
  'MC-05. import_complete and the source row in one transaction: a parsed import becomes a source (or the next revision of its source session''s source), a duplicate points at its twin''s source. client_id from the token. Invoker.';

REVOKE ALL ON FUNCTION public.import_complete_source(uuid, uuid, text, jsonb, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.import_complete_source(uuid, uuid, text, jsonb, jsonb) TO authenticated;

-- ---------------------------------------------------------------------------
-- 6. Raw bytes that should be gone
-- ---------------------------------------------------------------------------
-- The caller's own chunk objects whose import finished (they are removed at finish; one still here means a removal
-- failed) or ran past its seven days. Paths only: a path is the builder's id, the import's id and a number. Read under
-- the caller's own row level security on storage.objects and import_sessions; the oldest 200.
CREATE OR REPLACE FUNCTION public.import_raw_overdue()
RETURNS SETOF text
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT o.name
    FROM storage.objects o
    JOIN public.import_sessions s
      ON s.id::text = split_part(o.name, '/', 2) AND s.user_id = (SELECT auth.uid())
   WHERE o.bucket_id = 'imports'
     AND split_part(o.name, '/', 1) = (SELECT auth.uid())::text
     AND split_part(o.name, '/', 2) <> 'sources'
     AND o.name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9]{1,3}\.txt$'
     AND (s.expires_at < now()
          OR s.status IN ('parsed', 'claimed', 'duplicate', 'failed', 'expired', 'quarantined'))
   ORDER BY o.created_at
   LIMIT 200;
$$;

COMMENT ON FUNCTION public.import_raw_overdue() IS
  'MC-05. The caller''s chunk objects that should already be gone: their import finished or is past expires_at. Paths only, oldest 200. The connector removes them at begin and reports the count. Invoker.';

REVOKE ALL ON FUNCTION public.import_raw_overdue() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.import_raw_overdue() TO authenticated;
