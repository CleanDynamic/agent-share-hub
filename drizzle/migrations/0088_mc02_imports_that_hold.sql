-- =============================================================================
-- MC-02 — imports that hold: begin, append and finish each in one transaction
-- =============================================================================
-- Written for Miles to apply; never applied from a session. Safe to run twice. Additive: no column, table, index or
-- row is dropped. The one constraint replaced, import_sessions_status_check, is replaced by a wider one that admits
-- every value the old one did.
--
-- What it adds (design/audits/mc/mc-02-before.md says why each is needed):
--
--   1. import_sessions gains total_bytes, the seal and the lease (sealed_at, lease_token, lease_until, attempts), and
--      the source's identity (source_session_id, source_revision, revision_of, duplicate_of).
--   2. The states a client can read: open, waiting_for_chunks, sealed, processing, parsed, failed_retryable, failed,
--      expired, quarantined. Today's assembling, claimed and duplicate stay valid and readable.
--   3. import_chunks: the manifest, one row per (import_id, seq), with the hash of what was sent and of what was
--      stored. The bytes stay in the private imports bucket, secrets already removed.
--   4. Four invoker functions the connector calls instead of writing the table itself:
--        import_begin     expire the caller's overdue imports, reuse a fingerprint, bind the target draft, open
--        import_append    record one chunk: same bytes is success, different bytes a conflict; totals and every
--                         ceiling in the same transaction
--        import_seal      freeze the manifest (no more appends), or say which chunks are missing; take the lease once
--        import_complete  write the one result under the lease: parsed, a duplicate or a new revision, or a failure
--   5. Guard triggers. Outside those four functions a signed-in caller may only do what the browser does: claim or
--      discard a parsed import, expire an overdue one, correct the model, open an empty import. Deleting an import row
--      is refused, so the daily allowance cannot be given back by deleting today's rows.
--   6. The ceiling trigger counts every state that still holds chunks; the nightly sweep expires them all.
--   7. import_rate_hit: the short-window burst limit per builder and connected tool, in the database.
--
-- The numbers mirror supabase/functions/mcp/constants.ts; a Deno test reads both.
--   MAX_CHUNK_CHARS 40000   MAX_TOTAL_CHARS 400000   MAX_CHUNK_BYTES 50000   MAX_TOTAL_BYTES 1200000
--   MAX_CHUNKS 200   MAX_HELD_IMPORT_BYTES 2000000   MAX_SOURCE_ID_CHARS 200   IMPORT_LEASE_SECONDS 90
--   MAX_FINISH_ATTEMPTS 3   IMPORT_TTL_DAYS 7   MAX_IMPORTS_PER_DAY 20   MAX_OPEN_IMPORTS 5
--   IMPORT_BURST_RULES begin 10/60s, append 240/60s, finish 30/60s
--
-- Every function is SECURITY INVOKER with search_path '', so row level security and MC-01's block list decide who
-- reaches which row, as they did when the edge function wrote the table itself. The one exception is
-- import_rate_hit: the counters live in edge_rate_limits, which only the service role may touch, so that a builder
-- cannot reset their own limit. It reads the caller from the verified token and takes nothing else that could
-- choose a bucket or a limit.
--
-- Until this is applied, supabase/functions/mcp keeps its current path: it asks for import_begin and, when PostgREST
-- answers that there is no such function, writes the table as it does today.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. Columns
-- ---------------------------------------------------------------------------
ALTER TABLE public.import_sessions
  ADD COLUMN IF NOT EXISTS total_bytes       BIGINT      NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sealed_at         TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS lease_token       UUID        NULL,
  ADD COLUMN IF NOT EXISTS lease_until       TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS attempts          INTEGER     NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS source_session_id TEXT        NULL,
  ADD COLUMN IF NOT EXISTS source_revision   INTEGER     NULL,
  ADD COLUMN IF NOT EXISTS revision_of       UUID        NULL REFERENCES public.import_sessions(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS duplicate_of      UUID        NULL REFERENCES public.import_sessions(id) ON DELETE SET NULL;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.import_sessions'::regclass
                  AND conname = 'import_sessions_source_session_id_length_check') THEN
    ALTER TABLE public.import_sessions ADD CONSTRAINT import_sessions_source_session_id_length_check
      CHECK (source_session_id IS NULL OR char_length(source_session_id) <= 200);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.import_sessions'::regclass
                  AND conname = 'import_sessions_total_bytes_check') THEN
    ALTER TABLE public.import_sessions ADD CONSTRAINT import_sessions_total_bytes_check
      CHECK (total_bytes >= 0 AND total_bytes <= 1200000);
  END IF;
  -- Metadata the caller writes is bounded where it is stored, not only by the edge function's schema.
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.import_sessions'::regclass
                  AND conname = 'import_sessions_metadata_length_check') THEN
    ALTER TABLE public.import_sessions ADD CONSTRAINT import_sessions_metadata_length_check
      CHECK ((source_hint IS NULL OR char_length(source_hint) <= 200)
         AND (fingerprint IS NULL OR char_length(fingerprint) <= 200)) NOT VALID;
  END IF;
END
$$;

-- ---------------------------------------------------------------------------
-- 2. The states. Wider than before: every old value is still admitted.
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.import_sessions'::regclass
                  AND conname = 'import_sessions_status_check'
                  AND pg_get_constraintdef(oid) LIKE '%quarantined%') THEN
    ALTER TABLE public.import_sessions DROP CONSTRAINT IF EXISTS import_sessions_status_check;
    ALTER TABLE public.import_sessions ADD CONSTRAINT import_sessions_status_check
      CHECK (status IN ('open', 'waiting_for_chunks', 'sealed', 'processing', 'parsed', 'failed_retryable', 'failed',
                        'expired', 'quarantined', 'assembling', 'claimed', 'duplicate'));
  END IF;
END
$$;

COMMENT ON COLUMN public.import_sessions.status IS
  'MC-02. open: taking chunks. waiting_for_chunks: finish found chunks missing; still taking them. sealed: the chunk list is frozen. processing: one finish holds the lease. parsed: the proposal is waiting. failed_retryable: finish failed and may be called again. failed, expired, quarantined: final. assembling (before MC-02), claimed and duplicate keep their meanings.';
COMMENT ON COLUMN public.import_sessions.total_bytes IS 'MC-02. UTF-8 bytes received, counted once per new chunk.';
COMMENT ON COLUMN public.import_sessions.lease_token IS 'MC-02. The finish call that may write the result. Never returned to anyone else.';
COMMENT ON COLUMN public.import_sessions.source_session_id IS
  'MC-02. The session id the source itself carries, as the reader found it. Duplicates are found by (user_id, reader_id, source_session_id); the redacted hash only when this is NULL.';
COMMENT ON COLUMN public.import_sessions.source_revision IS 'MC-02. 1 for the first copy of a source session, then 2, 3 ... for each later version.';

CREATE INDEX IF NOT EXISTS idx_import_sessions_source_session
  ON public.import_sessions (user_id, reader_id, source_session_id)
  WHERE source_session_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uniq_import_sessions_source_revision
  ON public.import_sessions (user_id, reader_id, source_session_id, source_revision)
  WHERE source_session_id IS NOT NULL AND source_revision IS NOT NULL;

-- ---------------------------------------------------------------------------
-- 3. The manifest
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.import_chunks (
  import_id     UUID        NOT NULL REFERENCES public.import_sessions(id) ON DELETE CASCADE,
  seq           INTEGER     NOT NULL CHECK (seq BETWEEN 1 AND 200),
  user_id       UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  sent_sha256   TEXT        NOT NULL CHECK (sent_sha256 ~ '^[0-9a-f]{64}$'),
  stored_sha256 TEXT        NOT NULL CHECK (stored_sha256 ~ '^[0-9a-f]{64}$'),
  chars         INTEGER     NOT NULL CHECK (chars BETWEEN 0 AND 40000),
  bytes         INTEGER     NOT NULL CHECK (bytes BETWEEN 0 AND 50000),
  findings      JSONB       NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(findings) = 'array'),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (import_id, seq)
);

COMMENT ON TABLE public.import_chunks IS
  'MC-02. One row per chunk an import received: hashes, sizes and secret-finding counts, never text. sent_sha256 is what the caller sent (a retry with the same bytes is the same chunk); stored_sha256 is what the bucket holds, secrets removed. Written only through import_append and import_complete.';

CREATE INDEX IF NOT EXISTS idx_import_chunks_user ON public.import_chunks (user_id);

ALTER TABLE public.import_chunks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.import_chunks FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.import_chunks TO authenticated;

DROP POLICY IF EXISTS "Import chunks are readable by their owner" ON public.import_chunks;
DROP POLICY IF EXISTS "Import chunks are written by their owner" ON public.import_chunks;
DROP POLICY IF EXISTS "Import chunks are removed by their owner" ON public.import_chunks;
DROP POLICY IF EXISTS "MC-01 revoked connector tokens are refused" ON public.import_chunks;
CREATE POLICY "Import chunks are readable by their owner" ON public.import_chunks
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY "Import chunks are written by their owner" ON public.import_chunks
  FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "Import chunks are removed by their owner" ON public.import_chunks
  FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));
-- MC-01's block list, as on every other table. The connector's own tables are the ones MC-01's "do not write"
-- policies leave out, as they leave out import_sessions.
CREATE POLICY "MC-01 revoked connector tokens are refused" ON public.import_chunks
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (NOT (SELECT public.connector_blocked())) WITH CHECK (NOT (SELECT public.connector_blocked()));

-- ---------------------------------------------------------------------------
-- 5. The guards. The four functions set openbuilds.import_pipe for their own transaction; nothing a client can send
--    sets it (PostgREST maps headers to request.* only, and set_config is not exposed).
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.import_pipe_on()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT coalesce(current_setting('openbuilds.import_pipe', true), '') = 'on';
$$;

REVOKE ALL ON FUNCTION public.import_pipe_on() FROM PUBLIC, anon, authenticated;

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
      NEW.revision_of, NEW.duplicate_of)
     IS DISTINCT FROM
     (OLD.id, OLD.user_id, OLD.client, OLD.source_hint, OLD.fingerprint, OLD.content_hash, OLD.chunk_count,
      OLD.expected_chunks, OLD.total_chars, OLD.total_bytes, OLD.declared_turns, OLD.declared_chars, OLD.reader_id,
      OLD.detection_reason, OLD.secret_findings, OLD.error, OLD.target_build_id, OLD.created_at, OLD.expires_at,
      OLD.sealed_at, OLD.lease_token, OLD.lease_until, OLD.attempts, OLD.source_session_id, OLD.source_revision,
      OLD.revision_of, OLD.duplicate_of)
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

DROP TRIGGER IF EXISTS guard_import_sessions ON public.import_sessions;
CREATE TRIGGER guard_import_sessions
  BEFORE INSERT OR UPDATE OR DELETE ON public.import_sessions
  FOR EACH ROW EXECUTE FUNCTION public.guard_import_sessions();

CREATE OR REPLACE FUNCTION public.guard_import_chunks()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') OR public.import_pipe_on() THEN
    RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
  END IF;
  RAISE EXCEPTION 'Import chunks change only through the connector''s import functions.'
    USING ERRCODE = 'insufficient_privilege';
END
$$;

REVOKE ALL ON FUNCTION public.guard_import_chunks() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS guard_import_chunks ON public.import_chunks;
CREATE TRIGGER guard_import_chunks
  BEFORE INSERT OR UPDATE OR DELETE ON public.import_chunks
  FOR EACH ROW EXECUTE FUNCTION public.guard_import_chunks();

-- ---------------------------------------------------------------------------
-- 6. The ceiling counts every state that still holds chunks.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_import_ceilings()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  _max_per_day  CONSTANT INTEGER := 20;  -- MAX_IMPORTS_PER_DAY
  _max_open     CONSTANT INTEGER := 5;   -- MAX_OPEN_IMPORTS
  _ttl_days     CONSTANT INTEGER := 7;   -- IMPORT_TTL_DAYS, for the wording only
  _day_start    TIMESTAMPTZ;
  _today        INTEGER;
  _open         INTEGER;
BEGIN
  PERFORM pg_advisory_xact_lock(
    hashtext('public.import_sessions:ceiling'),
    hashtext(NEW.user_id::text)
  );

  _day_start := date_trunc('day', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC';

  SELECT
    count(*) FILTER (WHERE created_at >= _day_start),
    count(*) FILTER (WHERE status IN ('open', 'waiting_for_chunks', 'assembling', 'sealed', 'processing',
                                      'failed_retryable'))
  INTO _today, _open
  FROM public.import_sessions
  WHERE user_id = NEW.user_id;

  IF _today >= _max_per_day THEN
    RAISE EXCEPTION
      'You have opened % imports today, which is the limit. It resets at midnight UTC. Existing waiting imports are unaffected.',
      _today
      USING ERRCODE = 'BGCAP';
  END IF;

  IF _open >= _max_open THEN
    RAISE EXCEPTION
      'You have % imports still open. Finish or abandon one before starting another; open imports expire after % days.',
      _open, _ttl_days
      USING ERRCODE = 'BGCAP';
  END IF;

  RETURN NEW;
END
$$;

CREATE OR REPLACE FUNCTION public.expire_import_sessions()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  _expired INTEGER;
BEGIN
  UPDATE public.import_sessions
  SET status      = 'expired',
      lease_token = NULL,
      lease_until = NULL,
      updated_at  = now()
  WHERE expires_at < now()
    AND status IN ('open', 'waiting_for_chunks', 'assembling', 'sealed', 'failed_retryable')
     OR (expires_at < now() AND status = 'processing' AND (lease_until IS NULL OR lease_until < now()));
  GET DIAGNOSTICS _expired = ROW_COUNT;
  RETURN _expired;
END
$$;

COMMENT ON FUNCTION public.expire_import_sessions() IS
  'Nightly sweep: flips public.import_sessions past expires_at from every state that never finished arriving (open, waiting_for_chunks, assembling, sealed, failed_retryable, and processing whose lease has lapsed) to expired. A parsed session is never swept. Status only — it touches no storage. Returns the number of rows flipped.';

REVOKE ALL ON FUNCTION public.expire_import_sessions() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.expire_import_sessions() FROM anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 4a. import_begin
-- ---------------------------------------------------------------------------
-- Errors, each a SQLSTATE the edge function turns into the contract's wording (never passed through, except BGCAP,
-- whose message is the wording): BGCAP a ceiling; BGDRF no such draft of the caller's; BGPUB the target is published;
-- BGARG an argument outside its bounds.
CREATE OR REPLACE FUNCTION public.import_begin(
  _client          text    DEFAULT NULL,
  _model           text    DEFAULT NULL,
  _source_hint     text    DEFAULT NULL,
  _fingerprint     text    DEFAULT NULL,
  _declared_turns  integer DEFAULT NULL,
  _declared_chars  integer DEFAULT NULL,
  _target_build_id uuid    DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  _uid    uuid := (SELECT auth.uid());
  _status text;
  _row    public.import_sessions%ROWTYPE;
BEGIN
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'not signed in' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF char_length(coalesce(_source_hint, '')) > 200 OR char_length(coalesce(_fingerprint, '')) > 200
     OR char_length(coalesce(_model, '')) > 64 OR char_length(coalesce(_client, '')) > 64
     OR coalesce(_declared_turns, 0) < 0 OR coalesce(_declared_chars, 0) < 0 THEN
    RAISE EXCEPTION 'argument out of bounds' USING ERRCODE = 'BGARG';
  END IF;

  PERFORM set_config('openbuilds.import_pipe', 'on', true);
  -- One begin at a time per builder: the same lock the ceiling trigger takes, so the count, the reuse and the insert
  -- below see one picture.
  PERFORM pg_advisory_xact_lock(hashtext('public.import_sessions:ceiling'), hashtext(_uid::text));

  -- Overdue imports first, so the ceiling counts a current picture.
  UPDATE public.import_sessions
     SET status = 'expired', lease_token = NULL, lease_until = NULL, updated_at = now()
   WHERE user_id = _uid AND expires_at < now()
     AND (status IN ('open', 'waiting_for_chunks', 'assembling', 'sealed', 'failed_retryable')
          OR (status = 'processing' AND (lease_until IS NULL OR lease_until < now())));

  -- The same fingerprint, still live, is the same import. A quarantined one gives its fingerprint up.
  IF _fingerprint IS NOT NULL THEN
    UPDATE public.import_sessions SET fingerprint = NULL, updated_at = now()
     WHERE user_id = _uid AND fingerprint = _fingerprint AND status = 'quarantined';
    SELECT * INTO _row FROM public.import_sessions
     WHERE user_id = _uid AND fingerprint = _fingerprint
       AND status NOT IN ('claimed', 'expired', 'duplicate', 'failed', 'quarantined')
     ORDER BY created_at DESC LIMIT 1;
    IF FOUND THEN
      PERFORM set_config('openbuilds.import_pipe', '', true);
      RETURN jsonb_build_object('id', _row.id, 'target_build_id', _row.target_build_id,
                                'created_at', _row.created_at, 'reused', true);
    END IF;
  END IF;

  -- The target is bound to the caller here, in the same transaction that opens the import.
  IF _target_build_id IS NOT NULL THEN
    SELECT b.status INTO _status FROM public.builds b
     WHERE b.id = _target_build_id AND b.creator_id = _uid;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'no such draft' USING ERRCODE = 'BGDRF';
    END IF;
    IF _status IS DISTINCT FROM 'draft' THEN
      RAISE EXCEPTION 'target is published' USING ERRCODE = 'BGPUB';
    END IF;
  END IF;

  -- The ceiling trigger counts and refuses (BGCAP) on this insert.
  INSERT INTO public.import_sessions
    (user_id, client, model, source_hint, fingerprint, declared_turns, declared_chars, target_build_id, status,
     expires_at)
  VALUES
    (_uid, _client, nullif(btrim(coalesce(_model, '')), ''), _source_hint, _fingerprint, _declared_turns,
     _declared_chars, _target_build_id, 'open', now() + interval '7 days')
  RETURNING * INTO _row;

  PERFORM set_config('openbuilds.import_pipe', '', true);
  RETURN jsonb_build_object('id', _row.id, 'target_build_id', _row.target_build_id,
                            'created_at', _row.created_at, 'reused', false);
END
$$;

COMMENT ON FUNCTION public.import_begin(text, text, text, text, integer, integer, uuid) IS
  'MC-02. Opens an import in one transaction: expires the caller''s overdue imports, returns the live import with this fingerprint if there is one, binds the target draft to the caller, and inserts under the ceiling trigger. Invoker.';

-- ---------------------------------------------------------------------------
-- 4b. import_append
-- ---------------------------------------------------------------------------
-- The edge function measures the text, removes secrets from it, hashes both, calls this, and only then stores the
-- object. BGNOF no such import; BGCLS it no longer takes chunks (DETAIL {"status": ...}); BGARG bad numbers;
-- BGCNF the sequence number already holds different bytes (DETAIL {"seq": n}); BGTOT the total would pass a ceiling
-- (DETAIL {"projected_chars": n, "projected_bytes": n}); BGCNT too many chunks (DETAIL {"max": n});
-- BGHLD the builder's open imports would hold too many bytes (DETAIL {"held": n, "max": n}).
CREATE OR REPLACE FUNCTION public.import_append(
  _import_id     uuid,
  _seq           integer,
  _sent_sha256   text,
  _stored_sha256 text,
  _chars         integer,
  _bytes         integer,
  _findings      jsonb DEFAULT '[]'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  _max_chunk_chars CONSTANT integer := 40000;    -- MAX_CHUNK_CHARS
  _max_total_chars CONSTANT integer := 400000;   -- MAX_TOTAL_CHARS
  _max_chunk_bytes CONSTANT integer := 50000;    -- MAX_CHUNK_BYTES
  _max_total_bytes CONSTANT bigint  := 1200000;  -- MAX_TOTAL_BYTES
  _max_chunks      CONSTANT integer := 200;      -- MAX_CHUNKS
  _max_held        CONSTANT bigint  := 2000000;  -- MAX_HELD_IMPORT_BYTES
  _uid   uuid := (SELECT auth.uid());
  _row   public.import_sessions%ROWTYPE;
  _prior public.import_chunks%ROWTYPE;
  _held  bigint;
BEGIN
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'not signed in' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF _seq IS NULL OR _seq < 1 OR _chars IS NULL OR _chars < 0 OR _bytes IS NULL OR _bytes < 0
     OR _sent_sha256 !~ '^[0-9a-f]{64}$' OR _stored_sha256 !~ '^[0-9a-f]{64}$'
     OR _findings IS NULL OR jsonb_typeof(_findings) <> 'array' OR octet_length(_findings::text) > 4000 THEN
    RAISE EXCEPTION 'argument out of bounds' USING ERRCODE = 'BGARG';
  END IF;
  IF _chars > _max_chunk_chars OR _bytes > _max_chunk_bytes THEN
    RAISE EXCEPTION 'chunk too large' USING ERRCODE = 'BGARG';
  END IF;

  PERFORM set_config('openbuilds.import_pipe', 'on', true);

  -- The row is locked for the rest of the transaction: a second append, a seal or a finish waits here.
  SELECT * INTO _row FROM public.import_sessions WHERE id = _import_id AND user_id = _uid FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'no such import' USING ERRCODE = 'BGNOF';
  END IF;
  IF _row.status NOT IN ('open', 'waiting_for_chunks') THEN
    RAISE EXCEPTION 'import closed' USING ERRCODE = 'BGCLS', DETAIL = jsonb_build_object('status', _row.status)::text;
  END IF;
  IF _seq > _max_chunks THEN
    RAISE EXCEPTION 'too many chunks' USING ERRCODE = 'BGCNT', DETAIL = jsonb_build_object('max', _max_chunks)::text;
  END IF;

  SELECT * INTO _prior FROM public.import_chunks WHERE import_id = _import_id AND seq = _seq;
  IF FOUND THEN
    IF _prior.sent_sha256 = _sent_sha256 THEN
      -- The same bytes again: success, and nothing is counted twice.
      PERFORM set_config('openbuilds.import_pipe', '', true);
      RETURN jsonb_build_object('outcome', 'same', 'chunk_count', _row.chunk_count,
                                'total_chars', _row.total_chars, 'total_bytes', _row.total_bytes);
    END IF;
    RAISE EXCEPTION 'chunk conflict' USING ERRCODE = 'BGCNF', DETAIL = jsonb_build_object('seq', _seq)::text;
  END IF;

  IF _row.chunk_count + 1 > _max_chunks THEN
    RAISE EXCEPTION 'too many chunks' USING ERRCODE = 'BGCNT', DETAIL = jsonb_build_object('max', _max_chunks)::text;
  END IF;
  IF _row.total_chars + _chars > _max_total_chars OR _row.total_bytes + _bytes > _max_total_bytes THEN
    RAISE EXCEPTION 'total exceeded' USING ERRCODE = 'BGTOT',
      DETAIL = jsonb_build_object('projected_chars', _row.total_chars + _chars,
                                  'projected_bytes', _row.total_bytes + _bytes)::text;
  END IF;

  -- Everything the builder's unfinished imports hold, this one included.
  SELECT coalesce(sum(total_bytes), 0) INTO _held FROM public.import_sessions
   WHERE user_id = _uid
     AND status IN ('open', 'waiting_for_chunks', 'assembling', 'sealed', 'processing', 'failed_retryable');
  IF _held + _bytes > _max_held THEN
    RAISE EXCEPTION 'held bytes exceeded' USING ERRCODE = 'BGHLD',
      DETAIL = jsonb_build_object('held', _held, 'max', _max_held)::text;
  END IF;

  INSERT INTO public.import_chunks (import_id, seq, user_id, sent_sha256, stored_sha256, chars, bytes, findings)
  VALUES (_import_id, _seq, _uid, _sent_sha256, _stored_sha256, _chars, _bytes, _findings);

  UPDATE public.import_sessions
     SET chunk_count = chunk_count + 1,
         total_chars = total_chars + _chars,
         total_bytes = total_bytes + _bytes,
         updated_at  = now()
   WHERE id = _import_id
  RETURNING * INTO _row;

  PERFORM set_config('openbuilds.import_pipe', '', true);
  RETURN jsonb_build_object('outcome', 'stored', 'chunk_count', _row.chunk_count,
                            'total_chars', _row.total_chars, 'total_bytes', _row.total_bytes);
END
$$;

COMMENT ON FUNCTION public.import_append(uuid, integer, text, text, integer, integer, jsonb) IS
  'MC-02. Records one chunk under a lock on its import: the same sequence number with the same bytes is success and counts nothing; with different bytes it is a conflict. Totals rise only for new chunks, and every ceiling is checked in the same transaction. Invoker.';

-- ---------------------------------------------------------------------------
-- 4c. import_seal
-- ---------------------------------------------------------------------------
-- Answers with one of:
--   {"state":"parsed"}                                   already done; the caller repeats its summary
--   {"state":"closed","status":s}                        failed, duplicate, expired, claimed: nothing to do
--   {"state":"busy"}                                     another finish holds a live lease
--   {"state":"waiting_for_chunks","missing":[..],"stored":n,"extra":bool}
--   {"state":"quarantined"}                              too many interrupted attempts
--   {"state":"processing","lease":uuid,"attempt":n,"manifest":[{"seq","stored_sha256","chars","bytes","findings"}]}
-- BGNOF no such import; BGCNF sealed already with a different expected count (DETAIL {"expected": n}).
CREATE OR REPLACE FUNCTION public.import_seal(_import_id uuid, _expected_chunks integer)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  _lease_seconds CONSTANT integer := 90;  -- IMPORT_LEASE_SECONDS
  _max_attempts  CONSTANT integer := 3;   -- MAX_FINISH_ATTEMPTS
  _uid      uuid := (SELECT auth.uid());
  _row      public.import_sessions%ROWTYPE;
  _missing  integer[];
  _stored   integer;
  _beyond   integer;
  _lease    uuid;
  _manifest jsonb;
BEGIN
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'not signed in' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF _expected_chunks IS NULL OR _expected_chunks < 1 OR _expected_chunks > 200 THEN
    RAISE EXCEPTION 'argument out of bounds' USING ERRCODE = 'BGARG';
  END IF;

  PERFORM set_config('openbuilds.import_pipe', 'on', true);

  SELECT * INTO _row FROM public.import_sessions WHERE id = _import_id AND user_id = _uid FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'no such import' USING ERRCODE = 'BGNOF';
  END IF;

  IF _row.status = 'parsed' THEN
    PERFORM set_config('openbuilds.import_pipe', '', true);
    RETURN jsonb_build_object('state', 'parsed');
  END IF;
  IF _row.status IN ('failed', 'duplicate', 'expired', 'claimed') THEN
    PERFORM set_config('openbuilds.import_pipe', '', true);
    RETURN jsonb_build_object('state', 'closed', 'status', _row.status);
  END IF;
  IF _row.status = 'quarantined' THEN
    PERFORM set_config('openbuilds.import_pipe', '', true);
    RETURN jsonb_build_object('state', 'quarantined');
  END IF;
  IF _row.status IN ('processing', 'assembling') AND _row.lease_until IS NOT NULL AND _row.lease_until >= now() THEN
    PERFORM set_config('openbuilds.import_pipe', '', true);
    RETURN jsonb_build_object('state', 'busy');
  END IF;
  -- A pre-MC-02 assembling row has no lease. It is busy until it is overdue, and then the sweep expires it.
  IF _row.status = 'assembling' THEN
    PERFORM set_config('openbuilds.import_pipe', '', true);
    RETURN jsonb_build_object('state', 'busy');
  END IF;

  IF _row.status IN ('open', 'waiting_for_chunks') THEN
    SELECT coalesce(array_agg(s ORDER BY s), '{}') INTO _missing
      FROM generate_series(1, _expected_chunks) s
     WHERE NOT EXISTS (SELECT 1 FROM public.import_chunks c WHERE c.import_id = _import_id AND c.seq = s);
    SELECT count(*), count(*) FILTER (WHERE seq > _expected_chunks) INTO _stored, _beyond
      FROM public.import_chunks WHERE import_id = _import_id;

    IF cardinality(_missing) > 0 OR _beyond > 0 THEN
      -- Not sealed: the caller resends what is missing and calls finish again.
      UPDATE public.import_sessions
         SET status = 'waiting_for_chunks', expected_chunks = _expected_chunks, updated_at = now()
       WHERE id = _import_id;
      PERFORM set_config('openbuilds.import_pipe', '', true);
      RETURN jsonb_build_object('state', 'waiting_for_chunks', 'missing', to_jsonb(_missing),
                                'stored', _stored, 'extra', _beyond > 0);
    END IF;

    UPDATE public.import_sessions
       SET status = 'sealed', expected_chunks = _expected_chunks, sealed_at = now(), error = NULL, updated_at = now()
     WHERE id = _import_id
    RETURNING * INTO _row;
  ELSIF _row.expected_chunks IS DISTINCT FROM _expected_chunks THEN
    RAISE EXCEPTION 'sealed with another count' USING ERRCODE = 'BGCNF',
      DETAIL = jsonb_build_object('expected', _row.expected_chunks)::text;
  END IF;

  -- sealed, failed_retryable, or processing whose lease lapsed: take the lease, once.
  IF _row.attempts >= _max_attempts THEN
    UPDATE public.import_sessions
       SET status = 'quarantined', lease_token = NULL, lease_until = NULL, updated_at = now()
     WHERE id = _import_id;
    PERFORM set_config('openbuilds.import_pipe', '', true);
    RETURN jsonb_build_object('state', 'quarantined');
  END IF;

  _lease := gen_random_uuid();
  UPDATE public.import_sessions
     SET status = 'processing', lease_token = _lease, lease_until = now() + make_interval(secs => _lease_seconds),
         attempts = attempts + 1, updated_at = now()
   WHERE id = _import_id
  RETURNING * INTO _row;

  SELECT coalesce(jsonb_agg(jsonb_build_object('seq', seq, 'stored_sha256', stored_sha256, 'chars', chars,
                                               'bytes', bytes, 'findings', findings) ORDER BY seq), '[]'::jsonb)
    INTO _manifest
    FROM public.import_chunks WHERE import_id = _import_id;

  PERFORM set_config('openbuilds.import_pipe', '', true);
  RETURN jsonb_build_object('state', 'processing', 'lease', _lease, 'attempt', _row.attempts,
                            'manifest', _manifest);
END
$$;

COMMENT ON FUNCTION public.import_seal(uuid, integer) IS
  'MC-02. Freezes an import''s chunk list once every declared chunk is recorded (after which appends are refused), or says which are missing. Then takes the processing lease, once: a second finish is told the import is busy until the lease lapses, and after three interrupted attempts the import is quarantined. Invoker.';

-- ---------------------------------------------------------------------------
-- 4d. import_complete
-- ---------------------------------------------------------------------------
-- _outcome is parsed, failed, failed_retryable, quarantined or waiting_for_chunks. For parsed, _result carries
-- total_chars, secret_findings, content_hash, reader_id, detection_reason, proposal and, when the source has one,
-- source_session_id. For waiting_for_chunks, _result.missing lists the sequence numbers whose stored object was
-- missing or did not match the manifest: their rows go, the import is unsealed, and a resend records them anew.
-- For failed and failed_retryable, _result.error is the wording the caller was given.
-- Answers {"state": ...} and, for a duplicate, {"twin_id","twin_created_at"}, for a new revision
-- {"source_revision","revision_of"}. BGLSE the lease is not this call's any more; BGNOF no such import.
CREATE OR REPLACE FUNCTION public.import_complete(_import_id uuid, _lease uuid, _outcome text, _result jsonb DEFAULT '{}'::jsonb)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  _uid       uuid := (SELECT auth.uid());
  _row       public.import_sessions%ROWTYPE;
  _twin      public.import_sessions%ROWTYPE;
  _hash      text := _result ->> 'content_hash';
  _reader    text := _result ->> 'reader_id';
  _source_id text := nullif(left(coalesce(_result ->> 'source_session_id', ''), 200), '');
  _revision  integer;
  _previous  uuid;
  _missing   integer[];
BEGIN
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'not signed in' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF _outcome NOT IN ('parsed', 'failed', 'failed_retryable', 'quarantined', 'waiting_for_chunks')
     OR _result IS NULL OR jsonb_typeof(_result) <> 'object' THEN
    RAISE EXCEPTION 'argument out of bounds' USING ERRCODE = 'BGARG';
  END IF;

  PERFORM set_config('openbuilds.import_pipe', 'on', true);

  SELECT * INTO _row FROM public.import_sessions WHERE id = _import_id AND user_id = _uid FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'no such import' USING ERRCODE = 'BGNOF';
  END IF;
  IF _row.status <> 'processing' OR _row.lease_token IS DISTINCT FROM _lease THEN
    RAISE EXCEPTION 'lease lost' USING ERRCODE = 'BGLSE';
  END IF;

  IF _outcome = 'waiting_for_chunks' THEN
    SELECT coalesce(array_agg(DISTINCT v::integer), '{}') INTO _missing
      FROM jsonb_array_elements_text(coalesce(_result -> 'missing', '[]'::jsonb)) v
     WHERE v ~ '^[0-9]{1,3}$';
    DELETE FROM public.import_chunks WHERE import_id = _import_id AND seq = ANY (_missing);
    UPDATE public.import_sessions s
       SET status = 'waiting_for_chunks', sealed_at = NULL, lease_token = NULL, lease_until = NULL,
           chunk_count = c.n, total_chars = c.chars, total_bytes = c.bytes, updated_at = now()
      FROM (SELECT count(*)::integer AS n, coalesce(sum(chars), 0)::integer AS chars,
                   coalesce(sum(bytes), 0)::bigint AS bytes
              FROM public.import_chunks WHERE import_id = _import_id) c
     WHERE s.id = _import_id;
    PERFORM set_config('openbuilds.import_pipe', '', true);
    RETURN jsonb_build_object('state', 'waiting_for_chunks', 'missing', to_jsonb(_missing));
  END IF;

  IF _outcome IN ('failed', 'failed_retryable', 'quarantined') THEN
    UPDATE public.import_sessions
       SET status = _outcome, lease_token = NULL, lease_until = NULL,
           error = left(_result ->> 'error', 1000),
           total_chars = coalesce((_result ->> 'total_chars')::integer, total_chars),
           secret_findings = coalesce(_result -> 'secret_findings', secret_findings),
           content_hash = coalesce(_hash, content_hash),
           reader_id = coalesce(_reader, reader_id),
           detection_reason = coalesce(_result ->> 'detection_reason', detection_reason),
           updated_at = now()
     WHERE id = _import_id;
    PERFORM set_config('openbuilds.import_pipe', '', true);
    RETURN jsonb_build_object('state', _outcome);
  END IF;

  -- parsed. A duplicate is the same source again; a later version of a source session is a new revision.
  IF _hash IS NULL OR _hash !~ '^[0-9a-f]{64}$' OR _reader IS NULL OR _result -> 'proposal' IS NULL THEN
    RAISE EXCEPTION 'argument out of bounds' USING ERRCODE = 'BGARG';
  END IF;

  -- One result at a time per builder, so two imports of one session cannot both take revision 2.
  PERFORM pg_advisory_xact_lock(hashtext('public.import_sessions:result'), hashtext(_uid::text));

  IF _source_id IS NOT NULL THEN
    SELECT * INTO _twin FROM public.import_sessions
     WHERE user_id = _uid AND reader_id = _reader AND source_session_id = _source_id AND id <> _import_id
       AND status IN ('parsed', 'claimed') AND content_hash = _hash
     ORDER BY created_at DESC LIMIT 1;
    IF NOT FOUND THEN
      SELECT max(source_revision), (array_agg(id ORDER BY source_revision DESC NULLS LAST))[1]
        INTO _revision, _previous
        FROM public.import_sessions
       WHERE user_id = _uid AND reader_id = _reader AND source_session_id = _source_id AND id <> _import_id
         AND source_revision IS NOT NULL;
      _revision := coalesce(_revision, 0) + 1;
    END IF;
  ELSE
    SELECT * INTO _twin FROM public.import_sessions
     WHERE user_id = _uid AND content_hash = _hash AND status = 'parsed' AND id <> _import_id
       AND source_session_id IS NULL
     ORDER BY created_at DESC LIMIT 1;
  END IF;

  IF _twin.id IS NULL THEN
    BEGIN
      UPDATE public.import_sessions
         SET status = 'parsed', lease_token = NULL, lease_until = NULL, error = NULL,
             total_chars = coalesce((_result ->> 'total_chars')::integer, total_chars),
             secret_findings = coalesce(_result -> 'secret_findings', '[]'::jsonb),
             content_hash = _hash, reader_id = _reader,
             detection_reason = _result ->> 'detection_reason',
             proposal = _result -> 'proposal',
             source_session_id = _source_id,
             source_revision = CASE WHEN _source_id IS NULL THEN NULL ELSE _revision END,
             revision_of = CASE WHEN _source_id IS NULL THEN NULL ELSE _previous END,
             updated_at = now()
       WHERE id = _import_id;
      PERFORM set_config('openbuilds.import_pipe', '', true);
      RETURN jsonb_build_object('state', 'parsed',
                                'source_revision', CASE WHEN _source_id IS NULL THEN NULL ELSE _revision END,
                                'revision_of', CASE WHEN _source_id IS NULL THEN NULL ELSE _previous END);
    EXCEPTION WHEN unique_violation THEN
      -- The redacted text is already waiting under another import (uniq_import_sessions_user_content_hash, which
      -- predates source ids and is kept). That one is the twin.
      SELECT * INTO _twin FROM public.import_sessions
       WHERE user_id = _uid AND content_hash = _hash AND status = 'parsed' AND id <> _import_id
       ORDER BY created_at DESC LIMIT 1;
    END;
  END IF;

  UPDATE public.import_sessions
     SET status = 'duplicate', lease_token = NULL, lease_until = NULL, error = NULL,
         total_chars = coalesce((_result ->> 'total_chars')::integer, total_chars),
         secret_findings = coalesce(_result -> 'secret_findings', '[]'::jsonb),
         content_hash = _hash, reader_id = _reader, detection_reason = _result ->> 'detection_reason',
         source_session_id = _source_id, duplicate_of = _twin.id, updated_at = now()
   WHERE id = _import_id;
  PERFORM set_config('openbuilds.import_pipe', '', true);
  RETURN jsonb_build_object('state', 'duplicate', 'twin_id', _twin.id, 'twin_created_at', _twin.created_at);
END
$$;

COMMENT ON FUNCTION public.import_complete(uuid, uuid, text, jsonb) IS
  'MC-02. Writes the one result of a finish, only while the caller holds the lease: parsed (a new import, or a later revision of a source session it already holds), duplicate (the same source with the same content), a failure, or back to waiting_for_chunks when a stored chunk was missing or did not match. A retry of a finished import reads the result instead. Invoker.';

REVOKE ALL ON FUNCTION public.import_begin(text, text, text, text, integer, integer, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.import_append(uuid, integer, text, text, integer, integer, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.import_seal(uuid, integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.import_complete(uuid, uuid, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.import_begin(text, text, text, text, integer, integer, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.import_append(uuid, integer, text, text, integer, integer, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.import_seal(uuid, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.import_complete(uuid, uuid, text, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.import_pipe_on() TO authenticated;

-- ---------------------------------------------------------------------------
-- 7. The burst limit, per builder and connected tool
-- ---------------------------------------------------------------------------
-- SECURITY DEFINER because edge_rate_limits is the service role's alone (20261114120000_auth_hardening.sql): a
-- builder who could write it could reset their own limit. The bucket is built here from the verified token (the
-- builder's id and the tool's client_id, hashed), and the limit from the action, so a caller chooses neither.
-- It does not call refuse_connector(): connected tools are who it counts. MC-01's catalogue test names it.
CREATE OR REPLACE FUNCTION public.import_rate_hit(_action text)
RETURNS boolean
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _uid    uuid := (SELECT auth.uid());
  _client text := coalesce((SELECT auth.jwt()) ->> 'client_id', '');
  _limit  integer;
  _window CONSTANT integer := 60;
  _bucket text;
  _start  timestamptz;
  _hits   integer;
BEGIN
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'not signed in' USING ERRCODE = 'insufficient_privilege';
  END IF;
  _limit := CASE _action WHEN 'begin' THEN 10 WHEN 'append' THEN 240 WHEN 'finish' THEN 30 ELSE NULL END;
  IF _limit IS NULL THEN
    RAISE EXCEPTION 'argument out of bounds' USING ERRCODE = 'BGARG';
  END IF;

  _bucket := 'mcp:' || _action || ':' || encode(sha256(convert_to(_uid::text || '|' || _client, 'UTF8')), 'hex');
  _start := to_timestamp(floor(extract(epoch FROM now()) / _window) * _window);
  INSERT INTO public.edge_rate_limits AS r (bucket, window_start, hits, expires_at)
  VALUES (_bucket, _start, 1, _start + make_interval(secs => _window))
  ON CONFLICT (bucket, window_start) DO UPDATE SET hits = r.hits + 1
  RETURNING hits INTO _hits;
  IF random() < 0.02 THEN
    DELETE FROM public.edge_rate_limits WHERE expires_at < now();
  END IF;
  RETURN _hits <= _limit;
END
$$;

COMMENT ON FUNCTION public.import_rate_hit(text) IS
  'MC-02. Counts one begin, append or finish for the calling builder and connected tool in a 60-second window; true while within the limit (10, 240, 30). The bucket is a hash of the verified token''s user and client_id; the caller names only the action.';

REVOKE ALL ON FUNCTION public.import_rate_hit(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.import_rate_hit(text) TO authenticated;
