-- =============================================================================
-- RE-02 — the breakdown: what a finished project holds, and where each detail went
-- =============================================================================
-- NOT APPLIED. Written for Miles; never applied from a session. Safe to run twice. Additive: the only policies, triggers
-- and constraints dropped are this file's own and source_reads_kind_check, to be made again. Apply after
-- 20270102120000_mc14_post_proposals.sql. It holds no BEGIN or COMMIT: the migration tool manages the transaction.
--
-- A builder's AI takes a finished project apart to write the build that makes it again. This is the private record of that
-- work, so it survives a long project, a new chat and a change of tool, and so the server can say what is still open.
--
--   1. Five tables: breakdowns, breakdown_units, breakdown_details, breakdown_questions, breakdown_passes. Read by their
--      builder in the browser. A connected tool reads them only through breakdown_state and list_breakdowns, because which
--      tool started one decides what it may see and whether the read is logged.
--   2. breakdown_gate: who may touch one. The tool that started it needs Compose drafts (drafts:write). Any other of the
--      builder's tools needs Read your Sources (sources:read) too, and its reads go in the read log. Nothing is written to
--      one whose build has been posted.
--   3. start_breakdown, list_breakdowns, breakdown_state, record_findings, lend_breakdown_passes, join_breakdown_draft: what
--      the connector calls.
--   4. delete_breakdown: the builder's, in the browser only.
--   5. expire_breakdowns: 90 days after one was last worked on. Nightly where pg_cron is installed, and the builder's own
--      whenever they start or list one.
--   6. The read log takes a sixth kind, breakdown, and says which one. log_source_read is MC-14's but for one line: those
--      reads don't use up the sixty an hour a tool has for Sources.
--
-- LIMITS, each mirrored in supabase/functions/_shared/breakdown/limits.ts: 5,000 units (MAX_BREAKDOWN_UNITS), 5,000 details
-- (MAX_BREAKDOWN_DETAILS), 200 questions (MAX_BREAKDOWN_QUESTIONS), 5 in progress (MAX_OPEN_BREAKDOWNS), 90 days
-- (BREAKDOWN_TTL_DAYS), 30 minutes a pass (PASS_LENT_MINUTES), 200 findings a call (MAX_FINDINGS_PER_CALL).
--
-- MC-01's loop (20261224120000_mc01_connector_writes.sql, part 4) puts refuse_connector() first in every SECURITY DEFINER
-- function that writes. The ones here that a connected tool may call name it in a comment, so the loop leaves them alone.
--
-- Errors raise with a five-letter code and numbers in DETAIL, never content:
--   BGBLK revoked · BGAUT not signed in · BGSWT Compose drafts is off · BGSCP Read your Sources is off, and another tool
--   started this one · BGARG malformed · BGNOF no such breakdown of the caller's · BGPUB its build is posted
--   BGOPN five in progress
--
-- Until this is applied, the tools say once that nothing can be saved here and the AI keeps the record itself.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. The tables
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.breakdowns (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  client_id    TEXT        NULL CHECK (client_id IS NULL OR char_length(client_id) <= 200),
  started_by   TEXT        NULL CHECK (started_by IS NULL OR char_length(started_by) <= 64),
  title        TEXT        NOT NULL CHECK (char_length(title) BETWEEN 1 AND 300),
  kind         TEXT        NOT NULL CHECK (kind IN ('software', 'automation', 'agent', 'document', 'spreadsheet', 'image',
                                                    'video_audio', 'dataset_model', 'physical', 'other')),
  state        TEXT        NOT NULL DEFAULT 'in_progress' CHECK (state IN ('in_progress', 'drafted')),
  build_id     UUID        NULL REFERENCES public.builds(id) ON DELETE SET NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  worked_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
COMMENT ON TABLE public.breakdowns IS
  'RE-02. One finished project being taken apart so a build can be written from it. Its builder''s alone: no answer to anyone else carries it, and no posted build does. Written only by the functions in this file.';
COMMENT ON COLUMN public.breakdowns.client_id IS 'The connected tool that started it. Any other needs Read your Sources, and its reads are logged.';
COMMENT ON COLUMN public.breakdowns.worked_at IS 'When something was last written to it. It goes 90 days later.';

CREATE TABLE IF NOT EXISTS public.breakdown_units (
  breakdown_id UUID        NOT NULL REFERENCES public.breakdowns(id) ON DELETE CASCADE,
  key          TEXT        NOT NULL CHECK (key ~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$'),
  user_id      UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  n            BIGINT      GENERATED ALWAYS AS IDENTITY,
  area         TEXT        NOT NULL CHECK (char_length(area) BETWEEN 1 AND 80),
  kind         TEXT        NOT NULL CHECK (kind IN ('file', 'screen', 'node', 'agent', 'section', 'session', 'commit', 'other')),
  name         TEXT        NOT NULL CHECK (char_length(name) BETWEEN 1 AND 300),
  sha256       TEXT        NULL CHECK (sha256 ~ '^[0-9a-f]{64}$'),
  state        TEXT        NOT NULL DEFAULT 'unread' CHECK (state IN ('unread', 'read', 'set_aside')),
  reason       TEXT        NULL CHECK (reason IN ('dependency', 'generated', 'binary', 'duplicate', 'unused', 'not_the_builders')),
  read_sha256  TEXT        NULL CHECK (read_sha256 ~ '^[0-9a-f]{64}$'),
  nothing_here BOOLEAN     NOT NULL DEFAULT false,
  PRIMARY KEY (breakdown_id, key),
  CONSTRAINT breakdown_units_reason CHECK ((state = 'set_aside') = (reason IS NOT NULL))
);
COMMENT ON TABLE public.breakdown_units IS 'RE-02. Everything there is to read in a project: each file, screen, node, agent, section, session or commit.';

CREATE TABLE IF NOT EXISTS public.breakdown_details (
  breakdown_id  UUID       NOT NULL REFERENCES public.breakdowns(id) ON DELETE CASCADE,
  key           TEXT       NOT NULL CHECK (key ~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$'),
  user_id       UUID       NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  n             BIGINT     GENERATED ALWAYS AS IDENTITY,
  subject       TEXT       NOT NULL CHECK (subject IN ('does', 'looks', 'data', 'rules', 'ai', 'connects', 'runs', 'content', 'went_wrong')),
  text          TEXT       NOT NULL CHECK (char_length(text) BETWEEN 1 AND 600),
  exact         TEXT[]     NOT NULL DEFAULT '{}' CHECK (cardinality(exact) <= 10 AND char_length(array_to_string(exact, '')) <= 5000),
  known         TEXT       NOT NULL CHECK (known IN ('seen', 'seen_running', 'told', 'worked_out')),
  from_units    TEXT[]     NOT NULL DEFAULT '{}' CHECK (cardinality(from_units) <= 50),
  against_units TEXT[]     NOT NULL DEFAULT '{}' CHECK (cardinality(against_units) <= 50),
  decided       TEXT       NULL CHECK (char_length(decided) BETWEEN 1 AND 300),
  home_how      TEXT       NULL CHECK (home_how IN ('said', 'carried', 'checked', 'set_up', 'variable', 'kept_back', 'not_needed')),
  home_in       TEXT       NULL CHECK (home_in ~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$'),
  home_why      TEXT       NULL CHECK (char_length(home_why) BETWEEN 1 AND 300),
  PRIMARY KEY (breakdown_id, key),
  CONSTRAINT breakdown_details_home CHECK (
    CASE WHEN home_how IS NULL THEN home_in IS NULL AND home_why IS NULL
         WHEN home_how IN ('kept_back', 'not_needed') THEN home_why IS NOT NULL
         ELSE home_in IS NOT NULL END)
);
COMMENT ON TABLE public.breakdown_details IS 'RE-02. One thing that has to be true of a copy, how it is known, and the step or piece of the build that holds it.';

CREATE TABLE IF NOT EXISTS public.breakdown_questions (
  breakdown_id UUID        NOT NULL REFERENCES public.breakdowns(id) ON DELETE CASCADE,
  key          TEXT        NOT NULL CHECK (key ~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$'),
  user_id      UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  n            BIGINT      GENERATED ALWAYS AS IDENTITY,
  text         TEXT        NOT NULL CHECK (char_length(text) BETWEEN 1 AND 600),
  guess        TEXT        NULL CHECK (char_length(guess) BETWEEN 1 AND 600),
  details      TEXT[]      NOT NULL DEFAULT '{}' CHECK (cardinality(details) <= 50),
  answer       TEXT        NULL CHECK (char_length(answer) BETWEEN 1 AND 2000),
  answered_by  TEXT        NULL CHECK (answered_by IN ('builder', 'builder_in_chat')),
  answered_at  TIMESTAMPTZ NULL,
  PRIMARY KEY (breakdown_id, key),
  CONSTRAINT breakdown_questions_answer CHECK ((answer IS NULL) = (answered_by IS NULL))
);
COMMENT ON TABLE public.breakdown_questions IS 'RE-02. What only the builder can answer, with the AI''s best guess.';
COMMENT ON COLUMN public.breakdown_questions.answered_by IS 'From the token, never the request: builder in the browser, builder_in_chat when a connected tool passes on what they said.';

CREATE TABLE IF NOT EXISTS public.breakdown_passes (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  breakdown_id UUID        NOT NULL REFERENCES public.breakdowns(id) ON DELETE CASCADE,
  user_id      UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  stage        TEXT        NOT NULL CHECK (stage IN ('list', 'read', 'again', 'differences', 'questions', 'plan', 'write')),
  subject      TEXT        NULL CHECK (subject IN ('does', 'looks', 'data', 'rules', 'ai', 'connects', 'runs', 'content', 'went_wrong')),
  area         TEXT        NULL CHECK (char_length(area) BETWEEN 1 AND 80),
  units        TEXT[]      NOT NULL DEFAULT '{}' CHECK (cardinality(units) <= 200),
  read_units   JSONB       NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(read_units) = 'object'),
  nothing      BOOLEAN     NOT NULL DEFAULT false,
  lent_to      TEXT        NULL CHECK (char_length(lent_to) <= 200),
  lent_until   TIMESTAMPTZ NOT NULL,
  done_at      TIMESTAMPTZ NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT breakdown_passes_read CHECK ((stage = 'read') = (subject IS NOT NULL AND area IS NOT NULL))
);
COMMENT ON TABLE public.breakdown_passes IS 'RE-02. A piece of the work lent to one AI for 30 minutes. A done reading pass says which units were read for its subject, as they then were.';
COMMENT ON COLUMN public.breakdown_passes.read_units IS '{ <unit key>: <its sha256 when read, or ""> }: what was read in this pass, not in another.';

CREATE INDEX IF NOT EXISTS idx_breakdowns_user_worked ON public.breakdowns (user_id, worked_at DESC);
CREATE INDEX IF NOT EXISTS idx_breakdowns_worked ON public.breakdowns (worked_at);
CREATE INDEX IF NOT EXISTS idx_breakdowns_build ON public.breakdowns (build_id) WHERE build_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_breakdown_units_user ON public.breakdown_units (user_id);
CREATE INDEX IF NOT EXISTS idx_breakdown_details_user ON public.breakdown_details (user_id);
CREATE INDEX IF NOT EXISTS idx_breakdown_questions_user ON public.breakdown_questions (user_id);
CREATE INDEX IF NOT EXISTS idx_breakdown_passes_user ON public.breakdown_passes (user_id);
CREATE INDEX IF NOT EXISTS idx_breakdown_passes_breakdown ON public.breakdown_passes (breakdown_id);

-- Row level security, the same on all five. A loop, so none can be forgotten.
DO $$
DECLARE
  _t text;
BEGIN
  FOREACH _t IN ARRAY ARRAY['breakdowns', 'breakdown_units', 'breakdown_details', 'breakdown_questions', 'breakdown_passes'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', _t);
    EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC, anon, authenticated', _t);
    EXECUTE format('GRANT SELECT ON public.%I TO authenticated', _t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', _t);
    EXECUTE format('DROP POLICY IF EXISTS "A breakdown is its builder''s" ON public.%I', _t);
    EXECUTE format('DROP POLICY IF EXISTS "RE-02 connected tools read a breakdown through its functions" ON public.%I', _t);
    EXECUTE format('DROP POLICY IF EXISTS "MC-01 connector tokens do not insert" ON public.%I', _t);
    EXECUTE format('DROP POLICY IF EXISTS "MC-01 connector tokens do not update" ON public.%I', _t);
    EXECUTE format('DROP POLICY IF EXISTS "MC-01 connector tokens do not delete" ON public.%I', _t);
    EXECUTE format('DROP POLICY IF EXISTS "MC-01 revoked connector tokens are refused" ON public.%I', _t);
    EXECUTE format('CREATE POLICY "A breakdown is its builder''s" ON public.%I FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()))', _t);
    EXECUTE format('CREATE POLICY "RE-02 connected tools read a breakdown through its functions" ON public.%I AS RESTRICTIVE FOR SELECT TO authenticated USING (NOT (SELECT public.is_connector()))', _t);
    EXECUTE format('CREATE POLICY "MC-01 connector tokens do not insert" ON public.%I AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (NOT (SELECT public.is_connector()))', _t);
    EXECUTE format('CREATE POLICY "MC-01 connector tokens do not update" ON public.%I AS RESTRICTIVE FOR UPDATE TO authenticated USING (NOT (SELECT public.is_connector())) WITH CHECK (NOT (SELECT public.is_connector()))', _t);
    EXECUTE format('CREATE POLICY "MC-01 connector tokens do not delete" ON public.%I AS RESTRICTIVE FOR DELETE TO authenticated USING (NOT (SELECT public.is_connector()))', _t);
    EXECUTE format('CREATE POLICY "MC-01 revoked connector tokens are refused" ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (NOT (SELECT public.connector_blocked())) WITH CHECK (NOT (SELECT public.connector_blocked()))', _t);
  END LOOP;
END
$$;

-- Underneath the server and the functions: a connected tool whose switch is off writes to no breakdown (MC-09's trigger).
DROP TRIGGER IF EXISTS re02_breakdowns_switch ON public.breakdowns;
CREATE TRIGGER re02_breakdowns_switch BEFORE INSERT OR UPDATE ON public.breakdowns
  FOR EACH ROW EXECUTE FUNCTION public.refuse_switched_off('drafts:write');

-- ---------------------------------------------------------------------------
-- 6. The read log's sixth kind (before the functions that write it)
-- ---------------------------------------------------------------------------
ALTER TABLE public.source_reads DROP CONSTRAINT IF EXISTS source_reads_kind_check;
ALTER TABLE public.source_reads ADD CONSTRAINT source_reads_kind_check
  CHECK (kind IN ('list_my_work', 'list_sources', 'get_source', 'list_notifications', 'get_notification_context', 'breakdown'));
ALTER TABLE public.source_reads ADD COLUMN IF NOT EXISTS breakdown_id UUID NULL REFERENCES public.breakdowns(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_source_reads_breakdown ON public.source_reads (breakdown_id) WHERE breakdown_id IS NOT NULL;
COMMENT ON COLUMN public.source_reads.kind IS
  'Which read: list_my_work, list_sources or get_source (MC-08); list_notifications or get_notification_context (MC-14); breakdown (RE-02), by a tool that didn''t start it.';
COMMENT ON COLUMN public.source_reads.breakdown_id IS 'RE-02. For a read of a breakdown: which. NULL once it is deleted.';

-- ---------------------------------------------------------------------------
-- 2. Who may touch one
-- ---------------------------------------------------------------------------
-- Not callable from outside: every function below calls it first. _write locks the row, so one breakdown's writers queue.
CREATE OR REPLACE FUNCTION public.breakdown_gate(_id uuid, _write boolean)
RETURNS public.breakdowns
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _uid    uuid := (SELECT auth.uid());
  _client text := nullif((SELECT auth.jwt()) ->> 'client_id', '');
  _row    public.breakdowns%ROWTYPE;
BEGIN
  -- Not refuse_connector(): connected tools are who breakdowns are for. A revoked one is refused here, first.
  IF public.connector_blocked() THEN RAISE EXCEPTION 'This connection was revoked.' USING ERRCODE = 'BGBLK'; END IF;
  IF _uid IS NULL THEN RAISE EXCEPTION 'not signed in' USING ERRCODE = 'BGAUT'; END IF;
  IF NOT public.connector_may('drafts:write') THEN
    RAISE EXCEPTION 'This switch is off for this tool.' USING ERRCODE = 'BGSWT', DETAIL = jsonb_build_object('scope', 'drafts:write')::text;
  END IF;
  IF _write THEN
    SELECT * INTO _row FROM public.breakdowns WHERE id = _id AND user_id = _uid FOR UPDATE;
  ELSE
    SELECT * INTO _row FROM public.breakdowns WHERE id = _id AND user_id = _uid;
  END IF;
  IF NOT FOUND THEN RAISE EXCEPTION 'no such breakdown' USING ERRCODE = 'BGNOF'; END IF;
  IF _client IS NOT NULL AND _row.client_id IS DISTINCT FROM _client AND NOT public.connector_may('sources:read') THEN
    RAISE EXCEPTION 'Read your Sources is off for this tool.' USING ERRCODE = 'BGSCP', DETAIL = jsonb_build_object('scope', 'sources:read')::text;
  END IF;
  IF _write AND EXISTS (SELECT 1 FROM public.builds b WHERE b.id = _row.build_id AND b.status <> 'draft') THEN
    RAISE EXCEPTION 'its build is posted' USING ERRCODE = 'BGPUB';
  END IF;
  RETURN _row;
END;
$$;
REVOKE ALL ON FUNCTION public.breakdown_gate(uuid, boolean) FROM PUBLIC, anon, authenticated;

-- One line in the read log, for a tool that didn't start it. Nothing for the one that did, or for the browser. A list of several
-- is one read, of none in particular.
CREATE OR REPLACE FUNCTION public.log_breakdown_read(_ids uuid[])
RETURNS void
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _uid    uuid := (SELECT auth.uid());
  _client text := nullif((SELECT auth.jwt()) ->> 'client_id', '');
BEGIN
  -- Not refuse_connector(): called only by the functions below, for a connected tool.
  IF _client IS NULL THEN RETURN; END IF;
  DELETE FROM public.source_reads WHERE user_id = _uid AND at < now() - interval '90 days';  -- READ_LOG_DAYS
  INSERT INTO public.source_reads (user_id, client_id, tool, kind, breakdown_id)
  SELECT _uid, left(_client, 200), public.connector_tool_name(_client), 'breakdown',
         CASE WHEN count(*) = 1 THEN (array_agg(b.id))[1] END
    FROM public.breakdowns b
   WHERE b.id = ANY (_ids) AND b.user_id = _uid AND b.client_id IS DISTINCT FROM _client
  HAVING count(*) > 0;
END;
$$;
REVOKE ALL ON FUNCTION public.log_breakdown_read(uuid[]) FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 5. Ninety days (before start_breakdown, which sweeps the caller's own)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.expire_breakdowns()
RETURNS integer
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _gone int;
BEGIN
  PERFORM public.refuse_connector();
  DELETE FROM public.breakdowns WHERE worked_at < now() - interval '90 days';  -- BREAKDOWN_TTL_DAYS
  GET DIAGNOSTICS _gone = ROW_COUNT;
  RETURN _gone;
END;
$$;
COMMENT ON FUNCTION public.expire_breakdowns() IS 'RE-02. Deletes every breakdown 90 days after it was last worked on. For the nightly job.';
REVOKE ALL ON FUNCTION public.expire_breakdowns() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.expire_breakdowns() TO service_role;

-- 03:40 UTC, twenty minutes after the import sweep. The schema is where pg_cron keeps its own job table.
DO $$
DECLARE
  _cron_schema name;
  _job constant text := 'expire-breakdowns';
BEGIN
  SELECT n.nspname INTO _cron_schema
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    JOIN pg_depend d ON d.objid = c.oid AND d.deptype = 'e'
    JOIN pg_extension e ON e.oid = d.refobjid AND e.extname = 'pg_cron'
   WHERE c.relname = 'job';
  IF _cron_schema IS NULL THEN
    RAISE WARNING 'RE-02: pg_cron is not installed, so "%" was not scheduled. A builder''s old breakdowns go when they next start or list one.', _job;
    RETURN;
  END IF;
  EXECUTE format('SELECT %I.unschedule(jobid) FROM %I.job WHERE jobname = %L', _cron_schema, _cron_schema, _job);
  EXECUTE format('SELECT %I.schedule(%L, %L, %L)', _cron_schema, _job, '40 3 * * *', 'SELECT public.expire_breakdowns();');
END
$$;

-- ---------------------------------------------------------------------------
-- 3. What the connector calls
-- ---------------------------------------------------------------------------
-- The same project started again by the same tool, before anything was listed, is the same breakdown: a retry makes no second.
CREATE OR REPLACE FUNCTION public.start_breakdown(_title text, _kind text)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _uid    uuid := (SELECT auth.uid());
  _client text := nullif((SELECT auth.jwt()) ->> 'client_id', '');
  _id     uuid;
  _open   int;
BEGIN
  -- Not refuse_connector(): this is how a connected tool starts one. A revoked tool is refused here, first.
  IF public.connector_blocked() THEN RAISE EXCEPTION 'This connection was revoked.' USING ERRCODE = 'BGBLK'; END IF;
  IF _uid IS NULL THEN RAISE EXCEPTION 'not signed in' USING ERRCODE = 'BGAUT'; END IF;
  IF NOT public.connector_may('drafts:write') THEN
    RAISE EXCEPTION 'This switch is off for this tool.' USING ERRCODE = 'BGSWT', DETAIL = jsonb_build_object('scope', 'drafts:write')::text;
  END IF;
  IF char_length(coalesce(btrim(_title), '')) NOT BETWEEN 1 AND 300 OR _kind IS NULL OR _kind NOT IN
     ('software', 'automation', 'agent', 'document', 'spreadsheet', 'image', 'video_audio', 'dataset_model', 'physical', 'other') THEN
    RAISE EXCEPTION 'malformed' USING ERRCODE = 'BGARG';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('breakdowns:' || _uid::text, 0));
  DELETE FROM public.breakdowns WHERE user_id = _uid AND worked_at < now() - interval '90 days';  -- BREAKDOWN_TTL_DAYS

  SELECT b.id INTO _id FROM public.breakdowns b
   WHERE b.user_id = _uid AND b.client_id IS NOT DISTINCT FROM _client AND b.state = 'in_progress'
     AND b.title = btrim(_title) AND b.kind = _kind
     AND NOT EXISTS (SELECT 1 FROM public.breakdown_units u WHERE u.breakdown_id = b.id)
   ORDER BY b.created_at DESC LIMIT 1;
  IF FOUND THEN RETURN jsonb_build_object('id', _id, 'reused', true); END IF;

  SELECT count(*) INTO _open FROM public.breakdowns WHERE user_id = _uid AND state = 'in_progress';
  IF _open >= 5 THEN  -- MAX_OPEN_BREAKDOWNS
    RAISE EXCEPTION 'five in progress' USING ERRCODE = 'BGOPN', DETAIL = jsonb_build_object('limit', 5)::text;
  END IF;
  INSERT INTO public.breakdowns (user_id, client_id, started_by, title, kind)
  VALUES (_uid, left(_client, 200), public.connector_tool_name(_client), btrim(_title), _kind)
  RETURNING id INTO _id;
  RETURN jsonb_build_object('id', _id, 'reused', false);
END;
$$;

-- The caller's breakdowns, last worked on first. A tool without Read your Sources gets its own, and how many others there are.
CREATE OR REPLACE FUNCTION public.list_breakdowns()
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _uid    uuid := (SELECT auth.uid());
  _client text := nullif((SELECT auth.jwt()) ->> 'client_id', '');
  _others boolean;
  _items  jsonb;
  _ids    uuid[];
  _hidden int;
BEGIN
  -- Not refuse_connector(): a connected tool lists what it can pick up. A revoked tool is refused here, first.
  IF public.connector_blocked() THEN RAISE EXCEPTION 'This connection was revoked.' USING ERRCODE = 'BGBLK'; END IF;
  IF _uid IS NULL THEN RAISE EXCEPTION 'not signed in' USING ERRCODE = 'BGAUT'; END IF;
  IF NOT public.connector_may('drafts:write') THEN
    RAISE EXCEPTION 'This switch is off for this tool.' USING ERRCODE = 'BGSWT', DETAIL = jsonb_build_object('scope', 'drafts:write')::text;
  END IF;
  DELETE FROM public.breakdowns WHERE user_id = _uid AND worked_at < now() - interval '90 days';  -- BREAKDOWN_TTL_DAYS
  _others := _client IS NULL OR public.connector_may('sources:read');
  SELECT coalesce(jsonb_agg(jsonb_build_object('id', b.id, 'title', b.title, 'kind', b.kind, 'state', b.state, 'build_id', b.build_id,
           'worked_at', b.worked_at, 'started_by', b.started_by, 'yours', b.client_id IS NOT DISTINCT FROM _client) ORDER BY b.worked_at DESC), '[]'::jsonb),
         coalesce(array_agg(b.id), '{}')
    INTO _items, _ids
    FROM public.breakdowns b
   WHERE b.user_id = _uid AND (_others OR b.client_id = _client)
     AND NOT EXISTS (SELECT 1 FROM public.builds p WHERE p.id = b.build_id AND p.status <> 'draft');
  SELECT count(*) INTO _hidden FROM public.breakdowns b WHERE b.user_id = _uid AND NOT _others AND b.client_id IS DISTINCT FROM _client;
  PERFORM public.log_breakdown_read(_ids);
  RETURN jsonb_build_object('items', _items, 'hidden', _hidden);
END;
$$;

-- One breakdown, whole, as one value: rows would be cut at PostgREST's 1,000. Without _text, what the server needs to choose
-- the next pass and nothing it was told.
CREATE OR REPLACE FUNCTION public.breakdown_state(_id uuid, _text boolean DEFAULT false)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _row public.breakdowns%ROWTYPE;
BEGIN
  -- Not refuse_connector(): breakdown_gate decides, and refuses a revoked tool first.
  _row := public.breakdown_gate(_id, false);
  PERFORM public.log_breakdown_read(ARRAY[_id]);
  RETURN jsonb_build_object(
    'id', _row.id, 'title', _row.title, 'kind', _row.kind, 'state', _row.state, 'build_id', _row.build_id,
    'worked_at', _row.worked_at, 'yours', _row.client_id IS NOT DISTINCT FROM nullif((SELECT auth.jwt()) ->> 'client_id', ''),
    'units', (SELECT coalesce(jsonb_agg(jsonb_build_object('key', u.key, 'area', u.area, 'kind', u.kind, 'name', u.name, 'sha256', u.sha256,
                'state', u.state, 'reason', u.reason, 'read_sha256', u.read_sha256, 'nothing_here', u.nothing_here) ORDER BY u.n), '[]'::jsonb)
                FROM public.breakdown_units u WHERE u.breakdown_id = _id),
    'details', (SELECT coalesce(jsonb_agg(jsonb_build_object('key', d.key, 'subject', d.subject, 'known', d.known,
                  'text', CASE WHEN _text THEN d.text ELSE '' END, 'exact', CASE WHEN _text THEN d.exact ELSE '{}'::text[] END,
                  'from', d.from_units, 'against', d.against_units, 'decided', d.decided,
                  'home', CASE WHEN d.home_how IS NOT NULL THEN jsonb_build_object('how', d.home_how, 'in', d.home_in, 'why', d.home_why) END) ORDER BY d.n), '[]'::jsonb)
                  FROM public.breakdown_details d WHERE d.breakdown_id = _id),
    'questions', (SELECT coalesce(jsonb_agg(jsonb_build_object('key', q.key, 'text', CASE WHEN _text THEN q.text ELSE '' END,
                    'guess', CASE WHEN _text THEN q.guess END, 'details', q.details, 'answer', q.answer, 'answered_by', q.answered_by) ORDER BY q.n), '[]'::jsonb)
                    FROM public.breakdown_questions q WHERE q.breakdown_id = _id),
    'passes', (SELECT coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'stage', p.stage, 'subject', p.subject, 'area', p.area, 'units', p.units,
                 'read_units', p.read_units, 'nothing', p.nothing, 'lent_until', p.lent_until, 'done', p.done_at IS NOT NULL) ORDER BY p.created_at, p.id), '[]'::jsonb)
                 FROM public.breakdown_passes p WHERE p.breakdown_id = _id AND (p.done_at IS NOT NULL OR p.lent_until > now())));
END;
$$;

-- Lends the first _limit of _candidates nobody has. The server works them out from what it last read; this decides, one caller at
-- a time, so four that ask at once get four different passes. Reading passes run beside each other. Every other kind is done by
-- one AI at a time; with _again, one this tool already holds is handed back, for a new chat that has lost it.
CREATE OR REPLACE FUNCTION public.lend_breakdown_passes(_id uuid, _candidates jsonb, _limit integer, _again boolean DEFAULT false)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _client text := nullif((SELECT auth.jwt()) ->> 'client_id', '');
  _row    public.breakdowns%ROWTYPE;
  _one    jsonb;
  _i      int := -1;
  _units  text[];
  _held   public.breakdown_passes%ROWTYPE;
  _pass   uuid;
  _until  timestamptz := now() + interval '30 minutes';  -- PASS_LENT_MINUTES
  _lent   jsonb := '[]'::jsonb;
BEGIN
  -- Not refuse_connector(): breakdown_gate decides, and refuses a revoked tool first.
  IF jsonb_typeof(_candidates) IS DISTINCT FROM 'array' OR jsonb_array_length(_candidates) > 200 OR coalesce(_limit, 0) NOT BETWEEN 1 AND 20 THEN
    RAISE EXCEPTION 'malformed' USING ERRCODE = 'BGARG';
  END IF;
  _row := public.breakdown_gate(_id, true);
  -- One that ran out a day ago won't be finished.
  DELETE FROM public.breakdown_passes WHERE breakdown_id = _id AND done_at IS NULL AND lent_until < now() - interval '1 day';

  FOR _one IN SELECT value FROM jsonb_array_elements(_candidates) LOOP
    _i := _i + 1;
    EXIT WHEN jsonb_array_length(_lent) >= _limit;
    SELECT coalesce(array_agg(u.value), '{}') INTO _units FROM jsonb_array_elements_text(coalesce(_one -> 'units', '[]'::jsonb)) u;
    IF _one ->> 'stage' = 'read' THEN
      SELECT * INTO _held FROM public.breakdown_passes p
       WHERE p.breakdown_id = _id AND p.stage = 'read' AND p.subject = _one ->> 'subject' AND p.units && _units
         AND (p.done_at IS NULL AND p.lent_until > now()
              -- Done since the caller's candidates were worked out, and nothing has changed since.
              OR p.done_at IS NOT NULL AND NOT EXISTS (
                SELECT 1 FROM public.breakdown_units u WHERE u.breakdown_id = _id AND u.key = ANY (_units)
                   AND (NOT p.read_units ? u.key OR p.read_units ->> u.key <> coalesce(u.sha256, ''))))
       LIMIT 1;
      CONTINUE WHEN FOUND;
    ELSE
      SELECT * INTO _held FROM public.breakdown_passes p
       WHERE p.breakdown_id = _id AND p.done_at IS NULL AND p.lent_until > now()
       ORDER BY (p.stage = _one ->> 'stage') DESC LIMIT 1;
      IF FOUND THEN
        CONTINUE WHEN NOT _again OR _held.stage <> _one ->> 'stage' OR _held.lent_to IS DISTINCT FROM _client;
        UPDATE public.breakdown_passes SET lent_until = _until, units = _units WHERE id = _held.id;
        _lent := _lent || jsonb_build_array(jsonb_build_object('id', _held.id, 'candidate', _i, 'lent_until', _until));
        CONTINUE;
      END IF;
    END IF;
    INSERT INTO public.breakdown_passes (breakdown_id, user_id, stage, subject, area, units, lent_to, lent_until)
    VALUES (_id, _row.user_id, _one ->> 'stage', _one ->> 'subject', _one ->> 'area', _units, left(_client, 200), _until)
    RETURNING id INTO _pass;
    _lent := _lent || jsonb_build_array(jsonb_build_object('id', _pass, 'candidate', _i, 'lent_until', _until));
  END LOOP;

  IF jsonb_array_length(_lent) > 0 THEN UPDATE public.breakdowns SET worked_at = now() WHERE id = _id; END IF;
  RETURN jsonb_build_object('lent', _lent, 'with_others',
    (SELECT count(*) FROM public.breakdown_passes p WHERE p.breakdown_id = _id AND p.done_at IS NULL AND p.lent_until > now()) - jsonb_array_length(_lent),
    'first_back', (SELECT min(p.lent_until) FROM public.breakdown_passes p WHERE p.breakdown_id = _id AND p.done_at IS NULL AND p.lent_until > now()));
EXCEPTION
  WHEN check_violation OR not_null_violation THEN RAISE EXCEPTION 'malformed' USING ERRCODE = 'BGARG';
END;
$$;

-- What an AI found, any of it, by key: units, details, questions, answers, homes, then the pass. A field left out stays as it
-- was, so the same call twice changes nothing. One bad finding is refused by itself and the rest are kept. Refusals are the
-- list it was in, its key and a word, never what it said.
CREATE OR REPLACE FUNCTION public.record_findings(_id uuid, _findings jsonb, _pass uuid DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _client  text := nullif((SELECT auth.jwt()) ->> 'client_id', '');
  _row     public.breakdowns%ROWTYPE;
  _p       public.breakdown_passes%ROWTYPE;
  _list    text;
  _one     jsonb;
  _key     text;
  _why     text;
  _unit    public.breakdown_units%ROWTYPE;
  _is_new  boolean;
  _names   text[];
  _refused jsonb := '[]'::jsonb;
  _kept    jsonb := '{}'::jsonb;
  _n_units int;
  _n_det   int;
  _n_q     int;
  _done    jsonb := _findings -> 'pass_done';
  _unread  text[] := '{}';
  _no_det  text[] := '{}';
  _pass_is jsonb;
BEGIN
  -- Not refuse_connector(): breakdown_gate decides, and refuses a revoked tool first.
  IF jsonb_typeof(_findings) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'malformed' USING ERRCODE = 'BGARG'; END IF;
  FOREACH _list IN ARRAY ARRAY['units', 'details', 'questions', 'answers', 'homes'] LOOP
    IF jsonb_typeof(coalesce(_findings -> _list, '[]'::jsonb)) <> 'array' THEN RAISE EXCEPTION 'malformed' USING ERRCODE = 'BGARG'; END IF;
  END LOOP;
  IF (SELECT sum(jsonb_array_length(coalesce(_findings -> l, '[]'::jsonb))) FROM unnest(ARRAY['units', 'details', 'questions', 'answers', 'homes']) l) > 200 THEN  -- MAX_FINDINGS_PER_CALL
    RAISE EXCEPTION 'too many' USING ERRCODE = 'BGARG', DETAIL = jsonb_build_object('limit', 200)::text;
  END IF;
  _row := public.breakdown_gate(_id, true);
  IF _pass IS NOT NULL THEN
    SELECT * INTO _p FROM public.breakdown_passes WHERE id = _pass AND breakdown_id = _id;
    IF NOT FOUND THEN RAISE EXCEPTION 'no such pass' USING ERRCODE = 'BGNOF', DETAIL = jsonb_build_object('what', 'pass')::text; END IF;
  END IF;

  SELECT count(*) INTO _n_units FROM public.breakdown_units WHERE breakdown_id = _id;
  SELECT count(*) INTO _n_det FROM public.breakdown_details WHERE breakdown_id = _id;
  SELECT count(*) INTO _n_q FROM public.breakdown_questions WHERE breakdown_id = _id;

  FOREACH _list IN ARRAY ARRAY['units', 'details', 'questions', 'answers', 'homes'] LOOP
    FOR _one IN SELECT value FROM jsonb_array_elements(coalesce(_findings -> _list, '[]'::jsonb)) LOOP
      _key := _one ->> CASE _list WHEN 'answers' THEN 'question' WHEN 'homes' THEN 'detail' ELSE 'key' END;
      _why := NULL;
      BEGIN
        IF _list = 'units' THEN
          SELECT * INTO _unit FROM public.breakdown_units WHERE breakdown_id = _id AND key = _key;
          _is_new := NOT FOUND;
          IF _is_new AND _n_units >= 5000 THEN _why := 'full';  -- MAX_BREAKDOWN_UNITS
          ELSIF _is_new AND NOT (_one ? 'area' AND _one ? 'kind' AND _one ? 'name') THEN _why := 'new_and_incomplete';
          ELSIF _one ->> 'state' = 'set_aside' AND coalesce(_one ->> 'reason', _unit.reason) IS NULL THEN _why := 'no_reason';
          ELSE
            IF _is_new THEN
              INSERT INTO public.breakdown_units (breakdown_id, key, user_id, area, kind, name)
              VALUES (_id, _key, _row.user_id, _one ->> 'area', _one ->> 'kind', _one ->> 'name') RETURNING * INTO _unit;
              _n_units := _n_units + 1;
            END IF;
            -- Listing a project again never undoes the reading: 'unread' is only how a unit starts.
            _unit.state := CASE WHEN _one ->> 'state' IN ('read', 'set_aside') THEN _one ->> 'state' ELSE _unit.state END;
            _unit.sha256 := CASE WHEN _one ? 'sha256' THEN _one ->> 'sha256' ELSE _unit.sha256 END;
            UPDATE public.breakdown_units SET
              area = coalesce(_one ->> 'area', area), kind = coalesce(_one ->> 'kind', kind), name = coalesce(_one ->> 'name', name),
              sha256 = _unit.sha256, state = _unit.state,
              reason = CASE WHEN _unit.state = 'set_aside' THEN coalesce(_one ->> 'reason', reason) END,
              read_sha256 = CASE WHEN _one ->> 'state' = 'read' THEN _unit.sha256 ELSE read_sha256 END,
              nothing_here = coalesce((_one ->> 'nothing_here')::boolean, nothing_here)
             WHERE breakdown_id = _id AND key = _key;
            IF _p.id IS NOT NULL AND _one ->> 'state' = 'read' AND _key = ANY (_p.units) THEN
              _p.read_units := _p.read_units || jsonb_build_object(_key, coalesce(_unit.sha256, ''));
            END IF;
          END IF;

        ELSIF _list = 'details' THEN
          _is_new := NOT EXISTS (SELECT 1 FROM public.breakdown_details WHERE breakdown_id = _id AND key = _key);
          SELECT coalesce(array_agg(DISTINCT x), '{}') INTO _names FROM (
            SELECT jsonb_array_elements_text(coalesce(_one -> 'from', '[]'::jsonb)) UNION ALL
            SELECT jsonb_array_elements_text(coalesce(_one -> 'against', '[]'::jsonb))) AS r(x);
          IF _is_new AND _n_det >= 5000 THEN _why := 'full';  -- MAX_BREAKDOWN_DETAILS
          ELSIF _is_new AND NOT (_one ? 'subject' AND _one ? 'text' AND _one ? 'known') THEN _why := 'new_and_incomplete';
          ELSIF _is_new AND _one ->> 'known' <> 'told' AND jsonb_array_length(coalesce(_one -> 'from', '[]'::jsonb)) = 0 THEN _why := 'from_nothing';
          ELSIF EXISTS (SELECT 1 FROM unnest(_names) x WHERE NOT EXISTS (SELECT 1 FROM public.breakdown_units u WHERE u.breakdown_id = _id AND u.key = x)) THEN _why := 'unknown_unit';
          ELSIF _is_new THEN
            INSERT INTO public.breakdown_details (breakdown_id, key, user_id, subject, text, exact, known, from_units, against_units, decided)
            VALUES (_id, _key, _row.user_id, _one ->> 'subject', _one ->> 'text',
                    ARRAY(SELECT jsonb_array_elements_text(coalesce(_one -> 'exact', '[]'::jsonb))), _one ->> 'known',
                    ARRAY(SELECT jsonb_array_elements_text(coalesce(_one -> 'from', '[]'::jsonb))),
                    ARRAY(SELECT jsonb_array_elements_text(coalesce(_one -> 'against', '[]'::jsonb))), _one ->> 'decided');
            _n_det := _n_det + 1;
          ELSE
            UPDATE public.breakdown_details SET
              subject = coalesce(_one ->> 'subject', subject), text = coalesce(_one ->> 'text', text), known = coalesce(_one ->> 'known', known),
              exact = CASE WHEN _one ? 'exact' THEN ARRAY(SELECT jsonb_array_elements_text(_one -> 'exact')) ELSE exact END,
              from_units = CASE WHEN _one ? 'from' THEN ARRAY(SELECT jsonb_array_elements_text(_one -> 'from')) ELSE from_units END,
              against_units = CASE WHEN _one ? 'against' THEN ARRAY(SELECT jsonb_array_elements_text(_one -> 'against')) ELSE against_units END,
              decided = CASE WHEN _one ? 'decided' THEN _one ->> 'decided' ELSE decided END
             WHERE breakdown_id = _id AND key = _key;
          END IF;

        ELSIF _list = 'questions' THEN
          _is_new := NOT EXISTS (SELECT 1 FROM public.breakdown_questions WHERE breakdown_id = _id AND key = _key);
          _names := ARRAY(SELECT jsonb_array_elements_text(coalesce(_one -> 'details', '[]'::jsonb)));
          IF _is_new AND _n_q >= 200 THEN _why := 'full';  -- MAX_BREAKDOWN_QUESTIONS
          ELSIF _is_new AND NOT _one ? 'text' THEN _why := 'new_and_incomplete';
          ELSIF EXISTS (SELECT 1 FROM unnest(_names) x WHERE NOT EXISTS (SELECT 1 FROM public.breakdown_details d WHERE d.breakdown_id = _id AND d.key = x)) THEN _why := 'unknown_detail';
          ELSIF _is_new THEN
            INSERT INTO public.breakdown_questions (breakdown_id, key, user_id, text, guess, details)
            VALUES (_id, _key, _row.user_id, _one ->> 'text', _one ->> 'guess', _names);
            _n_q := _n_q + 1;
          ELSE
            UPDATE public.breakdown_questions SET text = coalesce(_one ->> 'text', text), guess = coalesce(_one ->> 'guess', guess),
              details = CASE WHEN _one ? 'details' THEN _names ELSE details END
             WHERE breakdown_id = _id AND key = _key;
          END IF;

        ELSIF _list = 'answers' THEN
          -- What the builder wrote in the browser stands: a tool passing on a chat doesn't replace it.
          UPDATE public.breakdown_questions SET answer = _one ->> 'answer', answered_at = now(),
                 answered_by = CASE WHEN _client IS NULL THEN 'builder' ELSE 'builder_in_chat' END
           WHERE breakdown_id = _id AND key = _key AND (_client IS NULL OR answered_by IS DISTINCT FROM 'builder');
          IF NOT FOUND THEN
            _why := CASE WHEN EXISTS (SELECT 1 FROM public.breakdown_questions WHERE breakdown_id = _id AND key = _key) THEN 'answered_by_the_builder' ELSE 'unknown_question' END;
          END IF;

        ELSE
          UPDATE public.breakdown_details SET home_how = _one ->> 'how', home_in = _one ->> 'in', home_why = _one ->> 'why'
           WHERE breakdown_id = _id AND key = _key;
          IF NOT FOUND THEN _why := 'unknown_detail'; END IF;
        END IF;
      EXCEPTION
        WHEN check_violation OR not_null_violation OR invalid_text_representation OR invalid_parameter_value THEN _why := 'malformed';
      END;
      IF _why IS NULL THEN
        _kept := _kept || jsonb_build_object(_list, coalesce((_kept ->> _list)::int, 0) + 1);
      ELSE
        _refused := _refused || jsonb_build_array(jsonb_build_object('list', _list, 'key', left(coalesce(_key, ''), 80), 'why', _why));
      END IF;
    END LOOP;
  END LOOP;

  IF _p.id IS NOT NULL THEN
    IF _p.stage IN ('read', 'again') THEN
      SELECT coalesce(array_agg(u.key ORDER BY u.n), '{}') INTO _unread FROM public.breakdown_units u
       WHERE u.breakdown_id = _id AND u.key = ANY (_p.units) AND u.state <> 'set_aside'
         AND (NOT _p.read_units ? u.key OR _p.read_units ->> u.key <> coalesce(u.sha256, ''));
    END IF;
    IF _p.stage = 'read' THEN
      SELECT coalesce(array_agg(u.key ORDER BY u.n), '{}') INTO _no_det FROM public.breakdown_units u
       WHERE u.breakdown_id = _id AND u.key = ANY (_p.units) AND u.state <> 'set_aside'
         AND NOT EXISTS (SELECT 1 FROM public.breakdown_details d WHERE d.breakdown_id = _id AND d.subject = _p.subject AND u.key = ANY (d.from_units));
    END IF;
    _why := NULL;
    IF _done IS NOT NULL AND jsonb_typeof(_done) = 'object' AND _p.done_at IS NULL THEN
      IF cardinality(_unread) > 0 THEN _why := 'unread';
      ELSIF _p.stage = 'list' AND _n_units = 0 THEN _why := 'nothing_listed';
      ELSIF _p.stage = 'write' AND _row.build_id IS NULL THEN _why := 'no_draft';
      ELSIF _p.stage = 'read' AND cardinality(_no_det) = cardinality(_p.units) AND coalesce(_done ->> 'nothing', '') <> 'true' THEN _why := 'no_detail';
      ELSE
        _p.done_at := now();
        _p.nothing := coalesce(_done ->> 'nothing', '') = 'true';
      END IF;
    END IF;
    UPDATE public.breakdown_passes SET read_units = _p.read_units, nothing = _p.nothing, done_at = _p.done_at WHERE id = _p.id;
    _pass_is := jsonb_build_object('id', _p.id, 'stage', _p.stage, 'subject', _p.subject, 'area', _p.area, 'done', _p.done_at IS NOT NULL,
                                   'refused', _why, 'unread', to_jsonb(_unread), 'led_to_nothing', to_jsonb(_no_det));
  END IF;
  UPDATE public.breakdowns SET worked_at = now() WHERE id = _id;

  RETURN jsonb_build_object('recorded', _kept, 'refused', _refused, 'pass', _pass_is, 'yours', _row.client_id IS NOT DISTINCT FROM _client,
    'totals', (SELECT jsonb_build_object(
      'units', _n_units,
      'units_unread', (SELECT count(*) FROM public.breakdown_units u WHERE u.breakdown_id = _id AND u.state = 'unread'),
      'details', _n_det,
      'details_without_a_place', (SELECT count(*) FROM public.breakdown_details d WHERE d.breakdown_id = _id AND d.home_how IS NULL),
      'questions', _n_q,
      'questions_unanswered', (SELECT count(*) FROM public.breakdown_questions q WHERE q.breakdown_id = _id AND q.answer IS NULL))));
END;
$$;

-- A stored draft and the breakdown it was written from. _gaps is what was left open or kept back when it was stored, as plain
-- words and the key of the step they belong to: they replace the ones it wrote last time, and leave the document's own alone.
CREATE OR REPLACE FUNCTION public.join_breakdown_draft(_id uuid, _draft_id uuid, _gaps jsonb DEFAULT '[]'::jsonb)
RETURNS void
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _row public.breakdowns%ROWTYPE;
BEGIN
  -- Not refuse_connector(): breakdown_gate decides, and refuses a revoked tool first.
  IF jsonb_typeof(_gaps) IS DISTINCT FROM 'array' OR jsonb_array_length(_gaps) > 500 OR octet_length(_gaps::text) > 100000 THEN
    RAISE EXCEPTION 'malformed' USING ERRCODE = 'BGARG';
  END IF;
  _row := public.breakdown_gate(_id, true);
  IF NOT EXISTS (SELECT 1 FROM public.builds b JOIN public.composed_drafts c ON c.build_id = b.id
                  WHERE b.id = _draft_id AND b.creator_id = _row.user_id AND c.user_id = _row.user_id AND b.status = 'draft') THEN
    RAISE EXCEPTION 'no such draft' USING ERRCODE = 'BGNOF', DETAIL = jsonb_build_object('what', 'draft')::text;
  END IF;
  UPDATE public.composed_drafts c SET gaps =
      (SELECT coalesce(jsonb_agg(g.value), '[]'::jsonb) FROM jsonb_array_elements(c.gaps) g WHERE NOT g.value ? 'breakdown')
      || (SELECT coalesce(jsonb_agg(jsonb_build_object('text', left(g.value ->> 'text', 1000), 'breakdown', true, 'node_id',
            (SELECT n.id FROM public.build_nodes n WHERE n.build_id = _draft_id AND n.source_ref -> 'composed' ->> 'key' = g.value ->> 'where' LIMIT 1))), '[]'::jsonb)
            FROM jsonb_array_elements(_gaps) g WHERE coalesce(g.value ->> 'text', '') <> '')
   WHERE c.build_id = _draft_id;
  UPDATE public.breakdowns SET build_id = _draft_id, state = 'drafted', worked_at = now() WHERE id = _id;
END;
$$;

-- ---------------------------------------------------------------------------
-- 4. The builder deletes one. Browser only.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.delete_breakdown(_id uuid)
RETURNS boolean
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM public.refuse_connector();
  DELETE FROM public.breakdowns WHERE id = _id AND user_id = (SELECT auth.uid());
  RETURN FOUND;
END;
$$;

COMMENT ON FUNCTION public.start_breakdown(text, text) IS 'RE-02. Starts a breakdown for the caller. Needs Compose drafts. Five in progress at once.';
COMMENT ON FUNCTION public.list_breakdowns() IS 'RE-02. The caller''s breakdowns whose build isn''t posted. Another tool''s only with Read your Sources, and logged.';
COMMENT ON FUNCTION public.breakdown_state(uuid, boolean) IS 'RE-02. One of the caller''s breakdowns as one value; its texts only with _text. A read by a tool that didn''t start it is logged.';
COMMENT ON FUNCTION public.lend_breakdown_passes(uuid, jsonb, integer, boolean) IS 'RE-02. Lends the first free passes to the caller for 30 minutes.';
COMMENT ON FUNCTION public.record_findings(uuid, jsonb, uuid) IS 'RE-02. Records units, details, questions, answers and homes by key, and finishes a pass. The same call twice changes nothing.';
COMMENT ON FUNCTION public.join_breakdown_draft(uuid, uuid, jsonb) IS 'RE-02. Joins a breakdown to the composed draft written from it, and lists what was left open or kept back among its gaps.';
COMMENT ON FUNCTION public.delete_breakdown(uuid) IS 'RE-02. The builder deletes a breakdown, in the browser. A connected tool is refused.';

DO $$
DECLARE
  _f text;
BEGIN
  FOREACH _f IN ARRAY ARRAY['start_breakdown(text, text)', 'list_breakdowns()', 'breakdown_state(uuid, boolean)',
    'lend_breakdown_passes(uuid, jsonb, integer, boolean)', 'record_findings(uuid, jsonb, uuid)', 'join_breakdown_draft(uuid, uuid, jsonb)', 'delete_breakdown(uuid)'] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon', _f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated, service_role', _f);
  END LOOP;
END
$$;

-- ---------------------------------------------------------------------------
-- 6, again. Sixty an hour is for Sources
-- ---------------------------------------------------------------------------
-- MC-14's log_source_read, word for word but for the one line marked RE-02.
-- MC-08's function, with the two inbox kinds: allowed with Prepare posts and replies (proposals:write), counted in the
-- same sixty an hour, with no source ids and no group. Everything else is as MC-08 wrote it.
CREATE OR REPLACE FUNCTION public.log_source_read(_kind text, _source_ids uuid[] DEFAULT '{}', _group_id uuid DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _uid    uuid := (SELECT auth.uid());
  _client text := coalesce((SELECT auth.jwt()) ->> 'client_id', '');
  _limit  constant int := 60;          -- MAX_SOURCE_READS_PER_HOUR
  _keep   constant interval := '90 days';  -- READ_LOG_DAYS
  _inbox  boolean := _kind IN ('list_notifications', 'get_notification_context');
  _count  int;
  _oldest timestamptz;
  _ids    uuid[];
  _group  uuid;
  _id     uuid;
BEGIN
  -- Not refuse_connector(): connected tools are who this function is for. MC-01's loop leaves a body that names it
  -- alone. A revoked tool is refused here, first.
  IF public.connector_blocked() THEN
    RAISE EXCEPTION 'This connection was revoked.' USING ERRCODE = 'BGBLK';
  END IF;
  IF _uid IS NULL OR _client = '' THEN
    RAISE EXCEPTION 'only a connected tool logs a read' USING ERRCODE = 'BGAUT';
  END IF;
  IF _kind IS NULL OR _kind NOT IN ('list_my_work', 'list_sources', 'get_source', 'list_notifications', 'get_notification_context') THEN
    RAISE EXCEPTION 'argument out of bounds' USING ERRCODE = 'BGARG';
  END IF;
  IF cardinality(coalesce(_source_ids, '{}')) > 200 OR (_inbox AND (cardinality(coalesce(_source_ids, '{}')) > 0 OR _group_id IS NOT NULL)) THEN
    RAISE EXCEPTION 'argument out of bounds' USING ERRCODE = 'BGARG';
  END IF;
  IF _inbox THEN
    IF NOT public.connector_may('proposals:write') THEN
      RAISE EXCEPTION 'Prepare posts and replies is off for this tool.' USING ERRCODE = 'BGSCP';
    END IF;
  ELSIF NOT (public.connector_may('sources:read')
          OR (_kind = 'list_my_work' AND cardinality(coalesce(_source_ids, '{}')) = 0 AND _group_id IS NULL
              AND public.connector_may('drafts:write'))) THEN
    RAISE EXCEPTION 'Read your Sources is off for this tool.' USING ERRCODE = 'BGSCP';
  END IF;

  -- One tool's reads are counted one at a time, so parallel reads cannot all pass the count.
  PERFORM pg_advisory_xact_lock(hashtextextended('source_reads:' || _uid::text || ':' || _client, 0));

  DELETE FROM public.source_reads WHERE user_id = _uid AND at < now() - _keep;

  SELECT count(*), min(at) INTO _count, _oldest
    FROM public.source_reads
   WHERE user_id = _uid AND client_id = _client AND at > now() - interval '1 hour'
     AND kind <> 'breakdown';  -- RE-02: those don't use up a tool's reads of Sources
  IF _count >= _limit THEN
    RAISE EXCEPTION 'too many reads this hour' USING ERRCODE = 'BGCAP',
      DETAIL = jsonb_build_object('limit', _limit,
        'retry_after_seconds', greatest(1, ceil(extract(epoch FROM (_oldest + interval '1 hour' - now())))::int))::text;
  END IF;

  -- Only the caller's own sources and group are written down, whatever was passed.
  SELECT coalesce(array_agg(s.id ORDER BY s.id), '{}') INTO _ids
    FROM public.import_sources s
   WHERE s.id = ANY (coalesce(_source_ids, '{}')) AND s.user_id = _uid;
  SELECT g.id INTO _group FROM public.source_groups g WHERE g.id = _group_id AND g.user_id = _uid;

  INSERT INTO public.source_reads (user_id, client_id, tool, kind, source_ids, group_id)
  VALUES (_uid, left(_client, 200), public.connector_tool_name(_client), _kind, _ids, _group)
  RETURNING id INTO _id;

  RETURN jsonb_build_object('id', _id, 'reads_this_hour', _count + 1, 'limit', _limit);
END;
$$;

COMMENT ON FUNCTION public.log_source_read(text, uuid[], uuid) IS
  'MC-08, MC-14. Writes one row of the read log for the calling connected tool, after checking Read your Sources (or Compose drafts, for a list of drafts; or Prepare posts and replies, for the inbox) and counting its reads in the last hour (60). Removes the caller''s rows older than 90 days. Definer.';

REVOKE ALL ON FUNCTION public.log_source_read(text, uuid[], uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.log_source_read(text, uuid[], uuid) TO authenticated, service_role;
